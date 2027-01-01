/**
 * Billy Loops — Interactive Chaptered Daily AI Podcast Player (Billy & Kaia)
 * Supports studio-mastered MP3 playback with frame-accurate chapter scrubbing,
 * plus an automatic Web Speech API preview mode when running a script-only pilot.
 */

export function formatClock(sec) {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function formatPodcastTimestamp(isoStamp, fallbackDate) {
  const raw = typeof isoStamp === 'string' && isoStamp.trim() ? isoStamp.trim() : '';
  if (raw) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      try {
        return {
          datetime: raw,
          label: new Intl.DateTimeFormat(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short',
          }).format(d),
        };
      } catch {
        return { datetime: raw, label: raw.replace('T', ' ').replace(/Z$/, ' UTC') };
      }
    }
  }
  const fb = typeof fallbackDate === 'string' && fallbackDate.trim() ? fallbackDate.trim() : '';
  return fb ? { datetime: fb, label: fb } : null;
}

export function findChapterIndexAt(chapters, sec) {
  if (!Array.isArray(chapters) || !chapters.length) return 0;
  const t = Math.max(0, Number(sec) || 0);
  for (let i = 0; i < chapters.length; i++) {
    const start = Number(chapters[i].start_sec) || 0;
    const end = Number(chapters[i].end_sec) || start + (Number(chapters[i].duration_sec) || 60);
    if (t >= start && t < end) return i;
  }
  return chapters.length - 1;
}

export function formatShowNotesSummary(episode) {
  const notes = episode?.show_notes;
  if (!notes || typeof notes !== 'object') return null;
  const affectedAccess = typeof notes.affected_access === 'string' ? notes.affected_access.trim() : '';
  const starterPrompt = typeof notes.starter_prompt === 'string' ? notes.starter_prompt.trim() : '';
  const answerCheck = typeof notes.answer_check === 'string' ? notes.answer_check.trim() : '';
  const benchmarkMethods = Array.isArray(notes.benchmark_methods)
    ? notes.benchmark_methods.filter((b) => b && typeof b.title === 'string' && b.title.trim())
    : [];
  const claimSources = Array.isArray(notes.claim_sources)
    ? notes.claim_sources.filter((s) => s && safeHttps(s.url))
    : [];
  if (!affectedAccess && !starterPrompt && !answerCheck && !benchmarkMethods.length && !claimSources.length) {
    return null;
  }
  return { affectedAccess, starterPrompt, answerCheck, benchmarkMethods, claimSources };
}

function safeHttps(url) {
  const clean = typeof url === 'string' ? url.trim() : '';
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(clean) ? clean : '';
}

export async function initPodcastPlayer() {
  const audioEl = document.getElementById('podcastAudio');
  const playBtn = document.getElementById('podPlayBtn');
  if (!audioEl || !playBtn) return null;

  const by = (id) => document.getElementById(id);
  const live = (msg) => {
    const el = by('podStatusLive');
    if (el) el.textContent = msg;
  };

  let catalog;
  try {
    const resp = await fetch('/assets/podcast_episodes.json', { cache: 'no-cache' });
    if (!resp.ok) throw new Error('Podcast catalog unavailable');
    catalog = await resp.json();
  } catch {
    live('Could not load the podcast pilot catalog right now.');
    return null;
  }

  const episodes = Array.isArray(catalog?.episodes) ? catalog.episodes.filter((e) => e && Array.isArray(e.chapters) && e.chapters.length) : [];
  if (!episodes.length) {
    live('No podcast episode available yet.');
    return null;
  }

  let activeEpIdx = 0;
  let episode = episodes[0];
  let chapters = episode.chapters;

  const speeds = [1, 1.25, 1.5, 1.75];
  let speedIdx = 0;
  let activeChapIdx = 0;
  let transcriptScope = 'active';
  let playing = false;
  let speechPreviewActive = false;
  let speechTurnCursor = 0;
  let mp3Ready = Boolean(episode.audio_ready && episode.audio_url);
  let audioAttached = false;
  let isScrubbing = false;
  let totalSecEst = Math.max(60, Number(episode.duration_sec) || 480);

  function hydrateEpisodeMeta() {
    totalSecEst = Math.max(60, Number(episode.duration_sec) || 480);
    mp3Ready = Boolean(episode.audio_ready && episode.audio_url);
    audioAttached = false;
    const modeLabel = catalog.mode === 'daily-r2' ? 'Daily AI Podcast' : 'Pilot Prototype';
    by('episodeTag').textContent = `Loop #${episode.loop_number || 1} · ${episode.date || ''} · ${modeLabel}`;
    by('episodeTitle').textContent = episode.title || 'Billy Loops Daily AI Podcast';
    by('episodeTagline').textContent = episode.tagline || '';
    if (episode.voices?.Billy && by('podBillyPill')) by('podBillyPill').textContent = `Billy · ${episode.voices.Billy}`;
    if (episode.voices?.Kaia && by('podKaiaPill')) by('podKaiaPill').textContent = `Kaia · ${episode.voices.Kaia}`;
    by('podcastDurationBadge').textContent = `${episode.duration_estimated ? '~' : ''}${formatClock(totalSecEst)}`;
    by('podcastWordsBadge').textContent = `${(episode.word_count || 0).toLocaleString()} words`;

    const stamp = formatPodcastTimestamp(episode.audio_updated_at || episode.updated_at, episode.date);
    if (stamp && by('podcastUpdatedRow') && by('podcastUpdatedAt')) {
      by('podcastUpdatedPrefix').textContent = episode.audio_ready ? 'Audio updated' : 'Script updated';
      by('podcastUpdatedAt').setAttribute('datetime', stamp.datetime);
      by('podcastUpdatedAt').title = stamp.datetime;
      by('podcastUpdatedAt').textContent = stamp.label;
      by('podcastUpdatedRow').hidden = false;
    }

    if (by('pilotNotice')) by('pilotNotice').hidden = mp3Ready;
    if (by('podcastStatusBadge')) by('podcastStatusBadge').textContent = mp3Ready ? 'Ready' : 'Script Preview';

    const vidSec = by('podVideoSection');
    const vidEl = by('podVideoPlayer');
    const vidDl = by('podVideoDownloadBtn');
    const shortsDl = by('podShortsDownloadBtn');
    const safeVid = safeHttps(episode.video_url);
    const safeShorts = safeHttps(episode.shorts_video_url);
    if (vidSec && vidEl) {
      if (safeVid) {
        const ver = episode.video_updated_at ? `?v=${encodeURIComponent(episode.video_updated_at)}` : '';
        vidEl.src = safeVid + ver;
        if (vidDl) { vidDl.href = safeVid; vidDl.hidden = false; }
        if (shortsDl) {
          if (safeShorts) { shortsDl.href = safeShorts; shortsDl.hidden = false; }
          else shortsDl.hidden = true;
        }
        vidSec.hidden = false;
      } else {
        vidSec.hidden = true;
      }
    }
  }

  hydrateEpisodeMeta();

  const scrubber = by('podScrubber');
  const curTimeEl = by('podCurrentTime');
  const totTimeEl = by('podTotalTime');
  const playIcon = by('podPlayIcon');
  const statusBadge = by('podcastStatusBadge');
  const speedBtn = by('podSpeedBtn');
  const activeSpeakerEl = by('podActiveSpeaker');
  const activeChapEl = by('podActiveChapter');
  const trackEl = by('podChapterTrack');
  const listEl = by('podChapterList');
  const transcriptEl = by('podTranscriptBody');

  function getTotalDuration() {
    if (mp3Ready && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      return audioEl.duration;
    }
    return totalSecEst;
  }

  function setPlayUi(isPlaying, label) {
    playIcon.textContent = isPlaying ? '❚❚' : '▶';
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause daily podcast' : 'Play daily podcast');
    if (statusBadge && label) statusBadge.textContent = label;
  }

  function updateScrubberUi(curSec, total = getTotalDuration()) {
    const safeTotal = Math.max(1, total);
    const clamped = Math.max(0, Math.min(safeTotal, curSec));
    scrubber.min = '0';
    scrubber.max = String(Math.round(safeTotal));
    scrubber.value = String(Math.round(clamped));
    scrubber.setAttribute('aria-valuetext', `${formatClock(clamped)} of ${formatClock(safeTotal)}`);
    curTimeEl.textContent = formatClock(clamped);
    totTimeEl.textContent = `${!mp3Ready && episode.duration_estimated ? '~' : ''}${formatClock(safeTotal)}`;
  }

  function setActiveSpeaker(name) {
    if (!activeSpeakerEl) return;
    const isKaia = name === 'Kaia';
    activeSpeakerEl.className = `pod-speaker-badge ${isKaia ? 'kaia' : 'billy'}`;
    activeSpeakerEl.textContent = isKaia ? 'Kaia · Co-Host' : name === 'Billy' ? 'Billy · Host' : 'Billy & Kaia';
  }

  function renderTrack() {
    trackEl.replaceChildren();
    const total = Math.max(1, chapters.reduce((acc, c) => acc + Math.max(15, Number(c.duration_sec) || 60), 0));
    chapters.forEach((ch, idx) => {
      const seg = document.createElement('button');
      seg.type = 'button';
      seg.className = `pod-track-seg accent-${ch.accent || 'cyan'}`;
      seg.style.width = `${(Math.max(15, Number(ch.duration_sec) || 60) / total) * 100}%`;
      seg.title = `${ch.title} (${formatClock(ch.start_sec)})`;
      seg.setAttribute('aria-label', `Jump to ${ch.title} at ${formatClock(ch.start_sec)}`);
      seg.setAttribute('aria-pressed', String(idx === activeChapIdx));
      seg.addEventListener('click', () => jumpToChapter(idx, playing));
      trackEl.append(seg);
    });
  }

  function renderChapterList() {
    listEl.replaceChildren();
    chapters.forEach((ch, idx) => {
      const card = document.createElement('article');
      card.className = `pod-chapter-item${idx === activeChapIdx ? ' is-active' : ''}`;
      card.setAttribute('role', 'listitem');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pod-chapter-btn';
      btn.addEventListener('click', () => jumpToChapter(idx, true));

      const left = document.createElement('span');
      const title = document.createElement('span');
      title.className = 'pod-chap-title';
      title.textContent = ch.title || `Chapter ${idx + 1}`;
      const summary = document.createElement('span');
      summary.className = 'pod-chap-summary';
      summary.textContent = ch.summary || '';
      left.append(title, summary);

      const clock = document.createElement('span');
      clock.className = 'pod-chap-clock font-mono-tech';
      clock.textContent = `${formatClock(ch.start_sec)} · ${formatClock(ch.duration_sec)}`;

      btn.append(left, clock);
      card.append(btn);

      if (Array.isArray(ch.sources) && ch.sources.length) {
        const srcRow = document.createElement('div');
        srcRow.className = 'pod-sources';
        for (const s of ch.sources) {
          const href = safeHttps(s?.url);
          if (!href) continue;
          const a = document.createElement('a');
          a.className = 'pod-source-chip';
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const stype = s.source_type ? ` (${s.source_type})` : '';
          a.textContent = `${s.source_name || 'Source'}${stype}: ${String(s.label || '').slice(0, 48)} ↗`;
          srcRow.append(a);
        }
        if (srcRow.childElementCount) card.append(srcRow);
      }

      listEl.append(card);
    });

    const notes = formatShowNotesSummary(episode);
    if (notes) {
      const box = document.createElement('article');
      box.className = 'pod-chapter-item pod-show-notes';
      box.setAttribute('role', 'listitem');
      const title = document.createElement('span');
      title.className = 'pod-chap-title';
      title.textContent = 'Episode Notes · Plans, Prompt & Benchmark Methods';
      box.append(title);
      if (notes.affectedAccess) {
        const p = document.createElement('p');
        p.className = 'pod-chap-summary';
        p.textContent = `Plans & platforms: ${notes.affectedAccess}`;
        box.append(p);
      }
      if (notes.starterPrompt) {
        const p = document.createElement('p');
        p.className = 'pod-chap-summary';
        p.textContent = `Starter prompt: ${notes.starterPrompt}`;
        box.append(p);
      }
      if (notes.answerCheck) {
        const p = document.createElement('p');
        p.className = 'pod-chap-summary';
        p.textContent = `Answer check: ${notes.answerCheck}`;
        box.append(p);
      }
      if (notes.benchmarkMethods.length) {
        const p = document.createElement('p');
        p.className = 'pod-chap-summary';
        p.textContent = `Benchmark methods: ${notes.benchmarkMethods.map((b) => `${b.title} (${b.source_label || 'Benchmark'})`).join(' · ')}`;
        box.append(p);
      }
      listEl.append(box);
    }
  }

  function renderTranscript(highlightTurnKey = '') {
    transcriptEl.replaceChildren();
    const list = transcriptScope === 'all' ? chapters.map((c, i) => [c, i]) : [[chapters[activeChapIdx], activeChapIdx]];
    for (const [ch, cIdx] of list) {
      if (!ch) continue;
      if (transcriptScope === 'all') {
        const h = document.createElement('p');
        h.className = 'pod-chap-divider';
        h.textContent = `${ch.title} (${formatClock(ch.start_sec)})`;
        transcriptEl.append(h);
      }
      (ch.turns || []).forEach((turn, tIdx) => {
        const isKaia = turn.speaker === 'Kaia';
        const key = `${cIdx}:${tIdx}`;
        const box = document.createElement('div');
        box.className = `pod-turn${isKaia ? ' is-kaia' : ''}${key === highlightTurnKey ? ' is-speaking' : ''}`;
        box.dataset.turnKey = key;

        const head = document.createElement('div');
        head.className = 'pod-turn-head';
        const sp = document.createElement('span');
        sp.className = `pod-turn-speaker ${isKaia ? 'kaia' : 'billy'}`;
        sp.textContent = isKaia ? 'Kaia · Co-Host' : 'Billy · Host';
        const st = document.createElement('span');
        st.className = 'pod-turn-style';
        st.textContent = turn.style || '';
        head.append(sp, st);

        const p = document.createElement('p');
        p.className = 'pod-turn-text';
        p.textContent = turn.text || '';

        box.append(head, p);
        transcriptEl.append(box);
      });
    }
  }

  function syncActiveChapter(idx) {
    const clamped = Math.max(0, Math.min(chapters.length - 1, idx));
    const changed = clamped !== activeChapIdx;
    activeChapIdx = clamped;
    activeChapEl.textContent = chapters[activeChapIdx]?.title || '';
    if (changed || !trackEl.childElementCount) {
      renderTrack();
      renderChapterList();
      renderTranscript();
    }
  }

  function stopSpeechPreview() {
    speechPreviewActive = false;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  }

  function speakChapterFrom(cIdx, tIdx = 0) {
    if (!('speechSynthesis' in window)) {
      live('Browser speech preview unavailable; read the full Billy & Kaia script below.');
      setPlayUi(false, 'Script Ready');
      playing = false;
      return;
    }
    stopSpeechPreview();
    syncActiveChapter(cIdx);
    const ch = chapters[activeChapIdx];
    const turns = ch?.turns || [];
    if (tIdx >= turns.length) {
      if (activeChapIdx + 1 < chapters.length) {
        speakChapterFrom(activeChapIdx + 1, 0);
      } else {
        playing = false;
        setPlayUi(false, 'Done');
        live('Finished previewing all 4 podcast chapters.');
      }
      return;
    }

    speechPreviewActive = true;
    speechTurnCursor = tIdx;
    const turn = turns[tIdx];
    setActiveSpeaker(turn.speaker);
    renderTranscript(`${activeChapIdx}:${tIdx}`);

    const chStart = Number(ch.start_sec) || 0;
    const chDur = Math.max(15, Number(ch.duration_sec) || 60);
    updateScrubberUi(chStart + (tIdx / Math.max(1, turns.length)) * chDur);

    const utter = new SpeechSynthesisUtterance(turn.text);
    utter.rate = speeds[speedIdx];
    utter.pitch = turn.speaker === 'Kaia' ? 1.12 : 0.94;
    utter.onend = () => {
      if (!playing || !speechPreviewActive) return;
      speakChapterFrom(activeChapIdx, tIdx + 1);
    };
    utter.onerror = () => {
      if (!playing) return;
      playing = false;
      speechPreviewActive = false;
      setPlayUi(false, 'Script Ready');
    };
    window.speechSynthesis.speak(utter);
  }

  function ensureMp3Attached() {
    if (!mp3Ready || audioAttached) return;
    audioAttached = true;
    const rawUrl = String(episode.audio_url || '');
    const prefix = rawUrl.startsWith('https://') || rawUrl.startsWith('/') ? '' : '/';
    const ver = episode.audio_updated_at || episode.updated_at || '';
    audioEl.src = prefix + rawUrl + (ver ? `?v=${encodeURIComponent(ver)}` : '');
    audioEl.playbackRate = speeds[speedIdx];
  }

  function startPlayback() {
    playing = true;
    if (mp3Ready) {
      ensureMp3Attached();
      audioEl.playbackRate = speeds[speedIdx];
      setPlayUi(true, 'Playing');
      audioEl.play().catch(() => {
        mp3Ready = false;
        if (by('pilotNotice')) by('pilotNotice').hidden = false;
        setPlayUi(true, 'Browser Preview');
        speakChapterFrom(activeChapIdx, 0);
      });
    } else {
      setPlayUi(true, 'Browser Preview');
      speakChapterFrom(activeChapIdx, speechTurnCursor);
    }
  }

  function pausePlayback() {
    playing = false;
    stopSpeechPreview();
    try {
      if (!audioEl.paused) audioEl.pause();
    } catch {}
    setPlayUi(false, mp3Ready ? 'Paused' : 'Preview Paused');
  }

  function jumpToChapter(idx, autoPlay = false) {
    const target = Math.max(0, Math.min(chapters.length - 1, idx));
    speechTurnCursor = 0;
    syncActiveChapter(target);
    const startSec = Number(chapters[target]?.start_sec) || 0;
    updateScrubberUi(startSec);
    if (mp3Ready) {
      ensureMp3Attached();
      try {
        audioEl.currentTime = startSec;
      } catch {}
      if (autoPlay) startPlayback();
    } else if (autoPlay) {
      playing = true;
      setPlayUi(true, 'Browser Preview');
      speakChapterFrom(target, 0);
    }
  }

  playBtn.addEventListener('click', () => {
    if (playing) pausePlayback();
    else startPlayback();
  });

  by('podSkipBackBtn')?.addEventListener('click', () => {
    if (mp3Ready && audioAttached) {
      audioEl.currentTime = Math.max(0, (audioEl.currentTime || 0) - 15);
    } else {
      jumpToChapter(Math.max(0, activeChapIdx - 1), playing);
    }
  });

  by('podSkipFwdBtn')?.addEventListener('click', () => {
    if (mp3Ready && audioAttached) {
      audioEl.currentTime = Math.min(getTotalDuration(), (audioEl.currentTime || 0) + 15);
    } else {
      jumpToChapter(Math.min(chapters.length - 1, activeChapIdx + 1), playing);
    }
  });

  speedBtn?.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    const rate = speeds[speedIdx];
    speedBtn.textContent = `${rate}×`;
    speedBtn.setAttribute('aria-label', `Playback speed ${rate}x`);
    audioEl.playbackRate = rate;
    if (playing && speechPreviewActive) {
      speakChapterFrom(activeChapIdx, speechTurnCursor);
    }
  });

  scrubber.addEventListener('pointerdown', () => { isScrubbing = true; });
  scrubber.addEventListener('input', () => {
    const val = Number(scrubber.value) || 0;
    updateScrubberUi(val);
    syncActiveChapter(findChapterIndexAt(chapters, val));
  });
  scrubber.addEventListener('change', () => {
    const val = Number(scrubber.value) || 0;
    isScrubbing = false;
    if (mp3Ready) {
      ensureMp3Attached();
      try {
        audioEl.currentTime = val;
      } catch {}
    } else if (playing) {
      speakChapterFrom(findChapterIndexAt(chapters, val), 0);
    }
  });

  audioEl.addEventListener('timeupdate', () => {
    if (isScrubbing) return;
    const cur = audioEl.currentTime || 0;
    updateScrubberUi(cur);
    syncActiveChapter(findChapterIndexAt(chapters, cur));
  });
  audioEl.addEventListener('loadedmetadata', () => updateScrubberUi(audioEl.currentTime || 0));
  audioEl.addEventListener('ended', () => {
    playing = false;
    setPlayUi(false, 'Done');
    live('Finished today’s Billy & Kaia podcast!');
  });

  document.querySelectorAll('.pod-tf-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      transcriptScope = btn.dataset.scope === 'all' ? 'all' : 'active';
      document.querySelectorAll('.pod-tf-btn').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('el-btn-cyan', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderTranscript();
    });
  });

  window.addEventListener('pagehide', pausePlayback);

  // Hydrate optional 6-voice Kaia audition grid only when catalog explicitly advertises a manifest URL
  void (async () => {
    const sec = by('kaiaAuditionSection');
    const grid = by('kaiaAuditionGrid');
    const manifestUrl = typeof catalog?.audition_manifest_url === 'string' && catalog.audition_manifest_url.trim()
      ? catalog.audition_manifest_url.trim()
      : (sec?.dataset?.manifestUrl || '');
    if (!sec || !grid || !manifestUrl) return;
    try {
      const r = await fetch(manifestUrl, { cache: 'no-cache' });
      if (!r.ok) return;
      const manifest = await r.json();
      const samples = Array.isArray(manifest?.samples) ? manifest.samples : [];
      if (!samples.length) return;

      const sampleAudio = new Audio();
      sampleAudio.preload = 'none';
      let playingVoice = '';
      const tiles = new Map();

      function syncSampleButtons() {
        for (const [voice, ui] of tiles.entries()) {
          const on = voice === playingVoice && !sampleAudio.paused;
          ui.tile.classList.toggle('is-playing', on);
          ui.btn.setAttribute('aria-pressed', String(on));
          ui.btn.textContent = on ? `❚❚ Pause ${voice}` : `▶ Play ${voice} (${ui.dur})`;
        }
      }

      sampleAudio.addEventListener('ended', () => {
        playingVoice = '';
        syncSampleButtons();
      });
      sampleAudio.addEventListener('pause', syncSampleButtons);

      grid.replaceChildren();
      for (const item of samples) {
        const tile = document.createElement('article');
        tile.className = 'pod-voice-tile';
        tile.setAttribute('role', 'listitem');

        const head = document.createElement('div');
        head.className = 'pod-voice-head';
        const nm = document.createElement('span');
        nm.className = 'pod-voice-name';
        nm.textContent = item.voice || '';
        const tr = document.createElement('span');
        tr.className = 'pod-voice-trait';
        tr.textContent = item.trait || '';
        head.append(nm, tr);

        const note = document.createElement('p');
        note.className = 'pod-voice-note';
        note.textContent = item.note || '';

        const dur = `${Math.round(Number(item.duration_sec) || 10)}s`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'el-btn pod-voice-btn';
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = `▶ Play ${item.voice} (${dur})`;
        btn.addEventListener('click', () => {
          if (playingVoice === item.voice && !sampleAudio.paused) {
            sampleAudio.pause();
            playingVoice = '';
            syncSampleButtons();
            return;
          }
          pausePlayback();
          const rawUrl = String(item.audio_url || '');
          const prefix = rawUrl.startsWith('https://') || rawUrl.startsWith('/') ? '' : '/';
          const ver = manifest.updated_at ? `?v=${encodeURIComponent(manifest.updated_at)}` : '';
          sampleAudio.src = prefix + rawUrl + ver;
          playingVoice = item.voice;
          syncSampleButtons();
          sampleAudio.play().catch(() => {
            playingVoice = '';
            syncSampleButtons();
          });
        });

        tile.append(head, note, btn);
        grid.append(tile);
        tiles.set(item.voice, { tile, btn, dur });
      }

      if (manifest.updated_at && by('auditionUpdatedAt')) {
        const ts = formatPodcastTimestamp(manifest.updated_at, '');
        if (ts) by('auditionUpdatedAt').textContent = `Updated ${ts.label}`;
      }
      sec.hidden = false;
      window.addEventListener('pagehide', () => {
        try { sampleAudio.pause(); } catch {}
      });
    } catch {}
  })();

  function renderArchive() {
    const sec = by('podArchiveSection');
    const wrap = by('podArchiveList');
    if (!sec || !wrap || episodes.length < 2) return;
    wrap.replaceChildren();
    episodes.forEach((ep, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pod-archive-btn';
      btn.setAttribute('role', 'listitem');
      if (idx === activeEpIdx) btn.setAttribute('aria-current', 'true');
      btn.addEventListener('click', () => {
        if (idx === activeEpIdx) return;
        pausePlayback();
        activeEpIdx = idx;
        episode = episodes[idx];
        chapters = episode.chapters;
        activeChapIdx = 0;
        speechTurnCursor = 0;
        audioEl.removeAttribute('src');
        hydrateEpisodeMeta();
        renderTrack();
        renderChapterList();
        renderTranscript();
        updateScrubberUi(0);
        renderArchive();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const left = document.createElement('span');
      const t = document.createElement('span');
      t.className = 'pod-archive-title';
      t.textContent = ep.title || `Loop #${ep.loop_number}`;
      const m = document.createElement('span');
      m.className = 'pod-archive-meta';
      m.textContent = `${ep.date || ''} · ${formatClock(ep.duration_sec || 0)} · ${(ep.word_count || 0).toLocaleString()} words`;
      left.append(t, m);

      const badge = document.createElement('span');
      badge.className = 'pod-chap-clock font-mono-tech';
      badge.textContent = idx === activeEpIdx ? 'Playing' : 'Load →';
      btn.append(left, badge);
      wrap.append(btn);
    });
    sec.hidden = false;
  }

  renderArchive();
  syncActiveChapter(0);
  updateScrubberUi(0);
  return { episode, jumpToChapter };
}

if (typeof document !== 'undefined' && document.getElementById('podcastAudio')) {
  void initPodcastPlayer();
}
