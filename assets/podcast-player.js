/**
 * Billy Loops — Interactive Chaptered Daily AI Podcast Hub (Billy & Kaia)
 * Supports unified Studio Video (16:9 R2 MP4 + privacy-enhanced YouTube embed) &
 * Studio MP3 Audio playback with bidirectional chapter syncing, 9:16 Shorts showcase,
 * shareable episode/timestamp deep links (?ep=423&t=74&mode=video),
 * Prompt X-Ray lab handoff, and live PodcastSeries/PodcastEpisode/VideoObject JSON-LD.
 */

import { copyText } from './clipboard.js';
import { requestPlayback, releasePlayback } from './playback.js';

const CANONICAL_PODCAST_URL = 'https://billyloops.com/podcast/';
const DEFAULT_VIDEO_POSTER = '/assets/studio/billy-kaia-keyframe.jpg';
const DEFAULT_SHORTS_POSTER = '/assets/podcast-cover.jpg?v=2';
const DEFAULT_COVER_ABS = 'https://billyloops.com/assets/podcast-cover.jpg?v=2';
const DEFAULT_POSTER_ABS = 'https://billyloops.com/assets/studio/billy-kaia-keyframe.jpg';

export function formatClock(sec) {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function formatIsoDuration(sec) {
  const total = Math.max(0, Math.round(Number(sec) || 0));
  if (!total) return 'PT0S';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`;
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

export function safeHttps(url) {
  const clean = typeof url === 'string' ? url.trim() : '';
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(clean) ? clean : '';
}

export function extractYouTubeId(input) {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v') || '';
      if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live'].includes(parts[0])) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : '';
      }
    }
  } catch {
    return '';
  }
  return '';
}

export function parseTimeParam(raw) {
  const str = typeof raw === 'string' ? raw.trim().toLowerCase() : String(raw ?? '').trim().toLowerCase();
  if (!str) return null;
  if (/^\d+$/.test(str)) return Math.max(0, Number(str));
  const colon = str.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
  if (colon) {
    const h = Number(colon[1] || 0);
    const m = Number(colon[2] || 0);
    const s = Number(colon[3] || 0);
    return h * 3600 + m * 60 + s;
  }
  const hms = str.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    return Number(hms[1] || 0) * 3600 + Number(hms[2] || 0) * 60 + Number(hms[3] || 0);
  }
  return null;
}

export function parsePodcastDeepLink(search, episodes) {
  const list = Array.isArray(episodes) ? episodes : [];
  const params = new URLSearchParams(typeof search === 'string' ? search : '');
  const epParam = (params.get('ep') || params.get('episode') || '').trim();
  const modeParam = (params.get('mode') || '').trim().toLowerCase();
  const chapterParam = (params.get('chapter') || '').trim().toLowerCase();
  const tParsed = parseTimeParam(params.get('t') || '');

  let episodeIndex = 0;
  let matchedEpisode = false;
  if (epParam && list.length) {
    const numMatch = epParam.match(/^(?:loop[-_#]?)?(\d+)$/i);
    const wantNum = numMatch ? Number(numMatch[1]) : null;
    const found = list.findIndex((e) => {
      if (!e) return false;
      if (wantNum !== null && Number(e.loop_number) === wantNum) return true;
      if (String(e.episode_id || '').toLowerCase() === epParam.toLowerCase()) return true;
      if (String(e.edition_id || e.date || '').toLowerCase() === epParam.toLowerCase()) return true;
      return false;
    });
    if (found >= 0) {
      episodeIndex = found;
      matchedEpisode = true;
    }
  }

  const ep = list[episodeIndex] || null;
  const chapters = Array.isArray(ep?.chapters) ? ep.chapters : [];
  let startSec = tParsed !== null ? tParsed : 0;
  let chapterIndex = 0;

  if (chapterParam && chapters.length) {
    const byId = chapters.findIndex(
      (c, i) =>
        String(c?.id || '').toLowerCase() === chapterParam ||
        String(i + 1) === chapterParam,
    );
    if (byId >= 0) {
      chapterIndex = byId;
      if (tParsed === null) startSec = Math.max(0, Math.floor(Number(chapters[byId].start_sec) || 0));
    }
  } else if (tParsed !== null && chapters.length) {
    chapterIndex = findChapterIndexAt(chapters, tParsed);
  }

  const mode = modeParam === 'video' || modeParam === 'audio' ? modeParam : '';
  return {
    episodeIndex,
    matchedEpisode,
    startSec: Math.max(0, Math.floor(startSec)),
    hasTimeParam: tParsed !== null || Boolean(chapterParam),
    chapterIndex,
    mode,
  };
}

export function buildPodcastShareUrl(baseUrl, { loopNumber, episodeId, seconds = 0, mode = '' } = {}) {
  const fallback = CANONICAL_PODCAST_URL;
  let url;
  try {
    url = new URL(baseUrl || fallback);
    url.search = '';
    url.hash = '';
  } catch {
    url = new URL(fallback);
  }
  if (Number.isFinite(Number(loopNumber)) && Number(loopNumber) > 0) {
    url.searchParams.set('ep', String(Math.floor(Number(loopNumber))));
  } else if (episodeId) {
    url.searchParams.set('ep', String(episodeId));
  }
  const sec = Math.max(0, Math.floor(Number(seconds) || 0));
  if (sec > 0) url.searchParams.set('t', String(sec));
  if (mode === 'video' || mode === 'audio') url.searchParams.set('mode', mode);
  return url.toString();
}

export function buildPromptXrayHref(starterPrompt) {
  const clean = typeof starterPrompt === 'string' ? starterPrompt.trim() : '';
  if (!clean) return '/prompt-xray/';
  const capped = clean.slice(0, 600);
  return `/prompt-xray/?prompt=${encodeURIComponent(capped)}`;
}

export function normalizeShortsClips(episode) {
  if (!episode || typeof episode !== 'object') return [];
  const clips = [];
  const seenUrls = new Set();

  if (Array.isArray(episode.shorts_clips)) {
    episode.shorts_clips.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const videoUrl = safeHttps(raw.video_url);
      const ytId = extractYouTubeId(raw.youtube_url || raw.youtube_id || '');
      const youtubeUrl = ytId ? `https://www.youtube.com/shorts/${ytId}` : safeHttps(raw.youtube_url);
      if (!videoUrl && !youtubeUrl) return;
      const dedupeKey = videoUrl || youtubeUrl;
      if (seenUrls.has(dedupeKey)) return;
      seenUrls.add(dedupeKey);
      const thumb = safeHttps(raw.thumbnail_url) || (typeof raw.thumbnail_url === 'string' && raw.thumbnail_url.startsWith('/') ? raw.thumbnail_url : '');
      clips.push({
        id: String(raw.id || `short-${idx + 1}`),
        kicker: String(raw.kicker || `Short ${String.fromCharCode(65 + idx)} · 9:16`),
        title: String(raw.title || episode.title || `Highlight Clip ${idx + 1}`),
        hook: String(raw.hook || raw.thumbnail_text || ''),
        durationSec: Math.max(0, Math.round(Number(raw.duration_sec) || 0)),
        startSec: Math.max(0, Math.floor(Number(raw.start_sec) || 0)),
        videoUrl,
        youtubeUrl,
        youtubeId: ytId,
        thumbnailUrl: thumb,
      });
    });
  }

  const primaryShort = safeHttps(episode.shorts_video_url);
  if (primaryShort && !seenUrls.has(primaryShort)) {
    seenUrls.add(primaryShort);
    const ch0 = Array.isArray(episode.chapters) ? episode.chapters[0] : null;
    clips.unshift({
      id: 'daily-highlight',
      kicker: 'Daily 9:16 Highlight Reel',
      title: ch0?.title || episode.title || 'Today’s 60-Second Video Recap',
      hook: ch0?.summary || episode.tagline || 'Vertical broadcast teaser ready to watch or download for Shorts & Reels.',
      durationSec: 55,
      startSec: Math.max(0, Math.floor(Number(ch0?.start_sec) || 0)),
      videoUrl: primaryShort,
      youtubeUrl: '',
      youtubeId: '',
      thumbnailUrl: '',
    });
  }

  return clips;
}

export function buildPodcastJsonLd(episode, catalog, pageMeta = {}) {
  const pageUrl = safeHttps(pageMeta.url) || CANONICAL_PODCAST_URL;
  const pageDesc =
    (typeof pageMeta.description === 'string' && pageMeta.description.trim()) ||
    'Watch or listen to Billy and Kaia unpack today’s AI news in plain English. Jump by chapter, watch 9:16 Shorts clips, check sources, or X-Ray the daily prompt.';

  const series = {
    '@context': 'https://schema.org',
    '@type': 'PodcastSeries',
    name: catalog?.show_title || 'Billy Loops Daily AI Podcast',
    url: pageUrl,
    description: pageDesc,
    webFeed: 'https://billyloops.com/podcast.xml',
    inLanguage: 'en',
    isAccessibleForFree: true,
    image: DEFAULT_COVER_ABS,
    author: {
      '@type': 'Organization',
      name: 'Billy Loops',
      url: 'https://billyloops.com/',
    },
  };

  if (!episode || typeof episode !== 'object') return series;

  const epUrl = buildPodcastShareUrl(pageUrl, {
    loopNumber: episode.loop_number,
    episodeId: episode.episode_id,
  });
  const durIso = formatIsoDuration(episode.duration_sec || 0);
  const pubDate = episode.audio_updated_at || episode.updated_at || episode.date || '';

  const epSchema = {
    '@type': 'PodcastEpisode',
    name: episode.title || `Loop #${episode.loop_number || 1}`,
    description: episode.tagline || pageDesc,
    url: epUrl,
    ...(Number.isFinite(Number(episode.loop_number)) ? { episodeNumber: Number(episode.loop_number) } : {}),
    ...(pubDate ? { datePublished: pubDate } : {}),
    ...(episode.duration_sec ? { timeRequired: durIso } : {}),
    isAccessibleForFree: true,
  };

  const audioUrl = safeHttps(episode.audio_url);
  if (audioUrl) {
    epSchema.associatedMedia = {
      '@type': 'AudioObject',
      contentUrl: audioUrl,
      encodingFormat: 'audio/mpeg',
      ...(episode.duration_sec ? { duration: durIso } : {}),
    };
  }

  const videoUrl = safeHttps(episode.video_url);
  const ytId = extractYouTubeId(episode.youtube_url || episode.youtube_id || '');
  if (videoUrl || ytId) {
    const thumbAbs = safeHttps(episode.video_thumbnail_url) || DEFAULT_POSTER_ABS;
    epSchema.video = {
      '@type': 'VideoObject',
      name: `${episode.title || 'Billy Loops Daily AI Podcast'} (Studio Video)`,
      description: episode.tagline || pageDesc,
      thumbnailUrl: [thumbAbs],
      uploadDate: episode.video_updated_at || pubDate || '2027-01-01',
      ...(episode.duration_sec ? { duration: durIso } : {}),
      ...(videoUrl ? { contentUrl: videoUrl } : {}),
      ...(ytId ? { embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}` } : {}),
      isAccessibleForFree: true,
    };
  }

  if (Array.isArray(episode.chapters) && episode.chapters.length) {
    epSchema.hasPart = episode.chapters.map((ch, idx) => ({
      '@type': 'Clip',
      name: ch.title || `Chapter ${idx + 1}`,
      startOffset: Math.max(0, Math.floor(Number(ch.start_sec) || 0)),
      endOffset: Math.max(0, Math.floor(Number(ch.end_sec) || (Number(ch.start_sec) || 0) + (Number(ch.duration_sec) || 60))),
      url: buildPodcastShareUrl(pageUrl, {
        loopNumber: episode.loop_number,
        seconds: ch.start_sec || 0,
        mode: videoUrl || ytId ? 'video' : 'audio',
      }),
    }));
  }

  series.episode = epSchema;
  return series;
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
    live('Could not load the podcast catalog right now.');
    return null;
  }

  const episodes = Array.isArray(catalog?.episodes)
    ? catalog.episodes.filter((e) => e && Array.isArray(e.chapters) && e.chapters.length)
    : [];
  if (!episodes.length) {
    live('No podcast episode available yet.');
    return null;
  }

  const deepLink = parsePodcastDeepLink(typeof window !== 'undefined' ? window.location.search : '', episodes);
  let activeEpIdx = deepLink.episodeIndex;
  let episode = episodes[activeEpIdx];
  let chapters = episode.chapters;

  const speeds = [1, 1.25, 1.5, 1.75];
  let speedIdx = 0;
  let activeChapIdx = deepLink.chapterIndex;
  let transcriptScope = 'active';
  let playing = false;
  let speechPreviewActive = false;
  let speechTurnCursor = 0;
  let mp3Ready = Boolean(episode.audio_ready && episode.audio_url);
  let audioAttached = false;
  let videoAttached = false;
  let activeMode = 'audio';
  let youtubeActive = false;
  let isScrubbing = false;
  let currentSec = deepLink.startSec || 0;
  let totalSecEst = Math.max(60, Number(episode.duration_sec) || 480);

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
  const tabVideo = by('podTabVideo');
  const tabAudio = by('podTabAudio');
  const videoPanel = by('podVideoSection');
  const audioPanel = by('podAudioPanel');
  const vidEl = by('podVideoPlayer');
  const nativeVidWrap = by('podNativeVideoWrap');
  const ytWrap = by('podYoutubeWrap');
  const ytSlot = by('podYoutubeSlot');
  const ytToggleBtn = by('podYoutubeToggleBtn');
  const shareTargetEl = by('podShareTarget');

  // Accessible copy feedback (Modern Web Guidance copy-button: opacity-only bubble + VoiceOver repeat fix)
  const copyTimers = new WeakMap();
  let lastCopyAnnouncement = '';

  function reportCopy(button, ok, okLabel = 'Copied') {
    const tip = button?.nextElementSibling;
    if (!button || !tip) return;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let message = ok ? okLabel : 'Copy failed';
    if (message === lastCopyAnnouncement) message += '\u00A0';
    lastCopyAnnouncement = message;
    tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => {
      tip.textContent = message;
    });
    copyTimers.set(
      button,
      setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        tip.textContent = '';
      }, 2200),
    );
  }

  async function handleCopyCommand(button, target, command) {
    if (!button) return;
    let text = '';
    let label = 'Copied';
    if (command === '--copy-podcast-link') {
      text = buildPodcastShareUrl(window.location.href, {
        loopNumber: episode.loop_number,
        episodeId: episode.episode_id,
        seconds: Math.floor(currentSec),
        mode: activeMode,
      });
      if (shareTargetEl) shareTargetEl.textContent = text;
      label = currentSec > 0 ? `Link @ ${formatClock(currentSec)} copied` : 'Episode link copied';
    } else if (button.dataset.copyUrl) {
      text = button.dataset.copyUrl;
      label = button.dataset.copyLabel || 'Link copied';
    } else if (target) {
      text = target.matches('input, textarea') ? target.value : (target.innerText || target.textContent || '').trim();
      label = button.dataset.copyLabel || 'Copied';
    }
    if (!text) return;
    const ok = await copyText(text);
    reportCopy(button, ok, label);
    live(ok ? label : 'Could not copy to clipboard.');
  }

  if (typeof document !== 'undefined') {
    if ('CommandEvent' in window) {
      document.addEventListener(
        'command',
        (event) => {
          if (typeof event.command === 'string' && event.command.startsWith('--copy')) {
            void handleCopyCommand(event.source, event.target, event.command);
          }
        },
        true,
      );
    } else {
      document.addEventListener('click', (event) => {
        if (event.defaultPrevented) return;
        const button = event.target?.closest?.('button[command^="--copy"]');
        if (!button) return;
        const targetId = button.getAttribute('commandfor');
        const target = targetId ? document.getElementById(targetId) : null;
        void handleCopyCommand(button, target, button.getAttribute('command'));
      });
    }
  }

  function hasVideoForEpisode(ep = episode) {
    return Boolean(safeHttps(ep?.video_url) || extractYouTubeId(ep?.youtube_url || ep?.youtube_id || ''));
  }

  function getActiveMediaDuration() {
    if (activeMode === 'video' && vidEl && Number.isFinite(vidEl.duration) && vidEl.duration > 0) {
      return vidEl.duration;
    }
    if (mp3Ready && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      return audioEl.duration;
    }
    return totalSecEst;
  }

  function syncShareTarget() {
    const shareUrl = buildPodcastShareUrl(window.location.href, {
      loopNumber: episode.loop_number,
      episodeId: episode.episode_id,
      seconds: Math.floor(currentSec),
      mode: activeMode,
    });
    if (shareTargetEl) shareTargetEl.textContent = shareUrl;
    const lbl = by('podShareBtnLabel');
    if (lbl) lbl.textContent = currentSec > 0 ? `Share @ ${formatClock(currentSec)}` : 'Share Episode';
  }

  function updateJsonLd() {
    const el = by('podcastJsonLd');
    if (!el) return;
    const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
    const schema = buildPodcastJsonLd(episode, catalog, { url: CANONICAL_PODCAST_URL, description: desc });
    el.textContent = JSON.stringify(schema, null, 2);
  }

  function setPlayUi(isPlaying, label) {
    playIcon.textContent = isPlaying ? '❚❚' : '▶';
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause daily podcast' : 'Play daily podcast');
    if (statusBadge && label) statusBadge.textContent = label;
  }

  function updateScrubberUi(curSec, total = getActiveMediaDuration()) {
    const safeTotal = Math.max(1, total);
    const clamped = Math.max(0, Math.min(safeTotal, curSec));
    currentSec = clamped;
    scrubber.min = '0';
    scrubber.max = String(Math.round(safeTotal));
    scrubber.value = String(Math.round(clamped));
    scrubber.setAttribute('aria-valuetext', `${formatClock(clamped)} of ${formatClock(safeTotal)}`);
    curTimeEl.textContent = formatClock(clamped);
    totTimeEl.textContent = `${!mp3Ready && episode.duration_estimated ? '~' : ''}${formatClock(safeTotal)}`;
    syncShareTarget();
  }

  function setActiveSpeaker(name) {
    if (!activeSpeakerEl) return;
    const isKaia = name === 'Kaia';
    activeSpeakerEl.className = `pod-speaker-badge ${isKaia ? 'kaia' : 'billy'}`;
    activeSpeakerEl.textContent = isKaia ? 'Kaia · Co-Host' : name === 'Billy' ? 'Billy · Host' : 'Billy & Kaia';
  }

  function clearYouTubeEmbed() {
    youtubeActive = false;
    if (ytSlot) ytSlot.replaceChildren();
    if (ytWrap) ytWrap.hidden = true;
    if (nativeVidWrap) nativeVidWrap.hidden = !safeHttps(episode.video_url);
    if (ytToggleBtn) {
      ytToggleBtn.setAttribute('aria-pressed', 'false');
      ytToggleBtn.textContent = '▶ Watch on YouTube';
    }
  }

  function mountYouTubeEmbed(startSec = 0) {
    const ytId = extractYouTubeId(episode.youtube_url || episode.youtube_id || '');
    if (!ytId || !ytSlot || !ytWrap) return false;
    pauseAudioOnly();
    pauseVideoOnly();
    const iframe = document.createElement('iframe');
    const sec = Math.max(0, Math.floor(Number(startSec) || 0));
    iframe.src = `https://www.youtube-nocookie.com/embed/${ytId}?rel=0${sec > 0 ? `&start=${sec}` : ''}`;
    iframe.title = `${episode.title || 'Billy Loops Daily AI Podcast'} on YouTube`;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    ytSlot.replaceChildren(iframe);
    ytWrap.hidden = false;
    if (nativeVidWrap) nativeVidWrap.hidden = true;
    youtubeActive = true;
    if (ytToggleBtn) {
      ytToggleBtn.setAttribute('aria-pressed', 'true');
      ytToggleBtn.textContent = safeHttps(episode.video_url) ? '📺 Studio MP4 Player' : '▶ Reload YouTube';
    }
    return true;
  }

  function ensureVideoAttached() {
    const safeVid = safeHttps(episode.video_url);
    if (!vidEl || !safeVid || videoAttached) return Boolean(safeVid);
    videoAttached = true;
    const ver = episode.video_updated_at ? `?v=${encodeURIComponent(episode.video_updated_at)}` : '';
    vidEl.src = safeVid + ver;
    vidEl.playbackRate = speeds[speedIdx];
    return true;
  }

  function pauseVideoOnly() {
    try {
      if (vidEl && !vidEl.paused) vidEl.pause();
    } catch {}
  }

  function pauseAudioOnly() {
    playing = false;
    stopSpeechPreview();
    try {
      if (!audioEl.paused) audioEl.pause();
    } catch {}
    releasePlayback('podcast');
  }

  function pauseAllMedia() {
    pauseAudioOnly();
    pauseVideoOnly();
    setPlayUi(false, mp3Ready ? 'Paused' : 'Preview Paused');
  }

  function setMode(mode, { focusTab = false } = {}) {
    const canVideo = hasVideoForEpisode(episode);
    const next = mode === 'video' && canVideo ? 'video' : 'audio';
    const prev = activeMode;
    activeMode = next;

    if (prev !== next) {
      if (next === 'video') pauseAudioOnly();
      else pauseVideoOnly();
    }

    if (tabVideo && tabAudio) {
      tabVideo.hidden = !canVideo;
      tabVideo.setAttribute('aria-selected', String(next === 'video'));
      tabVideo.tabIndex = next === 'video' ? 0 : -1;
      tabVideo.toggleAttribute('focusgroupstart', next === 'video');
      tabAudio.setAttribute('aria-selected', String(next === 'audio'));
      tabAudio.tabIndex = next === 'audio' ? 0 : -1;
      tabAudio.toggleAttribute('focusgroupstart', next === 'audio');
      if (focusTab) (next === 'video' ? tabVideo : tabAudio).focus();
    }

    if (videoPanel) {
      if (next === 'video') {
        videoPanel.hidden = false;
        if (safeHttps(episode.video_url)) {
          ensureVideoAttached();
        } else if (extractYouTubeId(episode.youtube_url || episode.youtube_id || '') && !youtubeActive) {
          mountYouTubeEmbed(currentSec);
        }
      } else {
        videoPanel.hidden = 'until-found';
      }
    }
    if (audioPanel) {
      audioPanel.hidden = next === 'audio' ? false : 'until-found';
    }

    const hint = by('podModeHint');
    if (hint) {
      hint.textContent =
        next === 'video'
          ? '4 Video Chapters · Tap any bar or chapter to seek video'
          : '4 Chapters · Click any segment to jump';
    }
    syncShareTarget();
  }

  function renderShortsShowcase() {
    const sec = by('podShortsSection');
    const grid = by('podShortsGrid');
    const badge = by('podShortsCountBadge');
    if (!sec || !grid) return;

    const clips = normalizeShortsClips(episode);
    if (!clips.length) {
      sec.hidden = true;
      grid.replaceChildren();
      return;
    }

    if (badge) badge.textContent = `${clips.length} ${clips.length === 1 ? 'Clip' : 'Clips'}`;
    grid.replaceChildren();

    clips.forEach((clip, idx) => {
      const card = document.createElement('article');
      card.className = 'pod-short-card';
      card.setAttribute('role', 'listitem');

      const layout = document.createElement('div');
      layout.className = 'pod-short-layout';

      const mediaBox = document.createElement('div');
      mediaBox.className = 'pod-short-media';
      if (clip.videoUrl) {
        const v = document.createElement('video');
        v.controls = true;
        v.playsInline = true;
        v.preload = 'none';
        v.setAttribute('loading', 'lazy');
        v.width = 360;
        v.height = 640;
        v.poster = clip.thumbnailUrl || DEFAULT_SHORTS_POSTER;
        const ver = episode.video_updated_at ? `?v=${encodeURIComponent(episode.video_updated_at)}` : '';
        v.src = clip.videoUrl + ver;
        v.setAttribute('aria-label', `${clip.title} vertical 9:16 video clip`);
        v.addEventListener('play', () => {
          pauseAudioOnly();
          pauseVideoOnly();
          requestPlayback('podcast');
          grid.querySelectorAll('video').forEach((other) => {
            if (other !== v && !other.paused) other.pause();
          });
        });
        v.addEventListener('pause', () => releasePlayback('podcast'));
        v.addEventListener('ended', () => releasePlayback('podcast'));
        mediaBox.append(v);
      } else if (clip.thumbnailUrl) {
        const img = document.createElement('img');
        img.src = clip.thumbnailUrl;
        img.alt = clip.title;
        img.width = 360;
        img.height = 640;
        img.loading = 'lazy';
        img.decoding = 'async';
        mediaBox.append(img);
      }
      layout.append(mediaBox);

      const body = document.createElement('div');
      body.className = 'pod-short-body';

      const head = document.createElement('div');
      head.className = 'pod-short-head';
      const kicker = document.createElement('span');
      kicker.className = 'pod-short-kicker';
      kicker.textContent = clip.kicker;
      head.append(kicker);
      if (clip.durationSec > 0) {
        const dur = document.createElement('span');
        dur.className = 'pod-chap-clock font-mono-tech';
        dur.textContent = formatClock(clip.durationSec);
        head.append(dur);
      }
      body.append(head);

      const h3 = document.createElement('h3');
      h3.className = 'pod-short-title';
      h3.textContent = clip.title;
      body.append(h3);

      if (clip.hook) {
        const p = document.createElement('p');
        p.className = 'pod-short-hook';
        p.textContent = clip.hook;
        body.append(p);
      }

      const foot = document.createElement('footer');
      foot.className = 'pod-short-footer';

      if (clip.youtubeUrl) {
        const ytLink = document.createElement('a');
        ytLink.className = 'el-btn el-btn-cyan';
        ytLink.href = clip.youtubeUrl;
        ytLink.target = '_blank';
        ytLink.rel = 'noopener noreferrer';
        ytLink.textContent = '▶ YouTube Short ↗';
        foot.append(ytLink);
      }
      if (clip.videoUrl) {
        const dl = document.createElement('a');
        dl.className = 'el-btn';
        dl.href = clip.videoUrl;
        dl.download = '';
        dl.textContent = '⬇ 9:16 MP4';
        foot.append(dl);
      }

      const copyWrap = document.createElement('span');
      copyWrap.className = 'pod-copy-wrap';
      const clipShareUrl = buildPodcastShareUrl(window.location.href, {
        loopNumber: episode.loop_number,
        episodeId: episode.episode_id,
        seconds: clip.startSec,
        mode: 'video',
      });
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'el-btn pod-copy-btn';
      copyBtn.setAttribute('command', '--copy-clip-link');
      copyBtn.dataset.copyUrl = clipShareUrl;
      copyBtn.dataset.copyLabel = `Clip ${idx + 1} link copied`;
      copyBtn.textContent = '🔗 Share';
      const tip = document.createElement('span');
      tip.className = 'pod-copy-tip';
      tip.setAttribute('role', 'status');
      copyWrap.append(copyBtn, tip);
      foot.append(copyWrap);

      body.append(foot);
      layout.append(body);
      card.append(layout);
      grid.append(card);
    });

    sec.hidden = false;
  }

  function hydrateEpisodeMeta() {
    totalSecEst = Math.max(60, Number(episode.duration_sec) || 480);
    mp3Ready = Boolean(episode.audio_ready && episode.audio_url);
    audioAttached = false;
    videoAttached = false;
    clearYouTubeEmbed();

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

    const vidDl = by('podVideoDownloadBtn');
    const shortsDl = by('podShortsDownloadBtn');
    const safeVid = safeHttps(episode.video_url);
    const safeShorts = safeHttps(episode.shorts_video_url);
    const ytId = extractYouTubeId(episode.youtube_url || episode.youtube_id || '');

    if (vidEl) {
      vidEl.removeAttribute('src');
      vidEl.poster = safeHttps(episode.video_thumbnail_url) || DEFAULT_VIDEO_POSTER;
    }
    if (nativeVidWrap) nativeVidWrap.hidden = !safeVid;
    if (ytToggleBtn) ytToggleBtn.hidden = !ytId;
    if (vidDl) {
      if (safeVid) {
        vidDl.href = safeVid;
        vidDl.hidden = false;
      } else {
        vidDl.hidden = true;
      }
    }
    if (shortsDl) {
      if (safeShorts) {
        shortsDl.href = safeShorts;
        shortsDl.hidden = false;
      } else {
        shortsDl.hidden = true;
      }
    }

    renderShortsShowcase();
    updateJsonLd();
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
      seg.addEventListener('click', () => jumpToChapter(idx, playing || (activeMode === 'video' && vidEl && !vidEl.paused)));
      trackEl.append(seg);
    });
  }

  function renderChapterList() {
    listEl.replaceChildren();
    chapters.forEach((ch, idx) => {
      const card = document.createElement('article');
      card.className = `pod-chapter-item${idx === activeChapIdx ? ' is-active' : ''}`;
      card.setAttribute('role', 'listitem');

      const row = document.createElement('div');
      row.className = 'pod-chapter-row';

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

      const copyWrap = document.createElement('span');
      copyWrap.className = 'pod-copy-wrap';
      const chapLink = buildPodcastShareUrl(window.location.href, {
        loopNumber: episode.loop_number,
        episodeId: episode.episode_id,
        seconds: ch.start_sec || 0,
        mode: activeMode,
      });
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'el-btn pod-copy-btn';
      copyBtn.setAttribute('command', '--copy-chapter-link');
      copyBtn.dataset.copyUrl = chapLink;
      copyBtn.dataset.copyLabel = `Copied @ ${formatClock(ch.start_sec)}`;
      copyBtn.setAttribute('aria-label', `Copy link to ${ch.title || `Chapter ${idx + 1}`} at ${formatClock(ch.start_sec)}`);
      copyBtn.textContent = '🔗';
      const tip = document.createElement('span');
      tip.className = 'pod-copy-tip';
      tip.setAttribute('role', 'status');
      copyWrap.append(copyBtn, tip);

      row.append(btn, copyWrap);
      card.append(row);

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
      title.textContent = 'Episode Notes · Plans, Prompt & Interactive Lab Bridge';
      box.append(title);

      if (notes.affectedAccess) {
        const p = document.createElement('p');
        p.className = 'pod-chap-summary';
        p.textContent = `Plans & platforms: ${notes.affectedAccess}`;
        box.append(p);
      }

      if (notes.starterPrompt) {
        const promptId = 'podStarterPromptText';
        const callout = document.createElement('div');
        callout.id = promptId;
        callout.className = 'pod-prompt-callout';
        callout.textContent = notes.starterPrompt;
        box.append(callout);

        const actionBar = document.createElement('div');
        actionBar.className = 'pod-lab-actions';

        const copyWrap = document.createElement('span');
        copyWrap.className = 'pod-copy-wrap';
        const copyPromptBtn = document.createElement('button');
        copyPromptBtn.type = 'button';
        copyPromptBtn.className = 'el-btn pod-copy-btn';
        copyPromptBtn.setAttribute('command', '--copy-starter-prompt');
        copyPromptBtn.setAttribute('commandfor', promptId);
        copyPromptBtn.dataset.copyLabel = 'Prompt copied';
        copyPromptBtn.textContent = '📋 Copy Starter Prompt';
        const tip = document.createElement('span');
        tip.className = 'pod-copy-tip';
        tip.setAttribute('role', 'status');
        copyWrap.append(copyPromptBtn, tip);

        const xrayLink = document.createElement('a');
        xrayLink.className = 'el-btn el-btn-cyan';
        xrayLink.href = buildPromptXrayHref(notes.starterPrompt);
        xrayLink.textContent = '🔬 X-Ray This Prompt →';

        const playLink = document.createElement('a');
        playLink.className = 'el-btn';
        playLink.href = '/play-the-news/';
        playLink.textContent = '🎮 Play the News';

        actionBar.append(copyWrap, xrayLink, playLink);
        box.append(actionBar);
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

  function seekActiveMedia(targetSec, autoPlay = false) {
    const safeSec = Math.max(0, Number(targetSec) || 0);
    updateScrubberUi(safeSec);
    syncActiveChapter(findChapterIndexAt(chapters, safeSec));

    if (activeMode === 'video' && hasVideoForEpisode(episode)) {
      pauseAudioOnly();
      if (youtubeActive || (!safeHttps(episode.video_url) && extractYouTubeId(episode.youtube_url || episode.youtube_id || ''))) {
        mountYouTubeEmbed(safeSec);
        return;
      }
      if (ensureVideoAttached() && vidEl) {
        const applySeek = () => {
          try {
            vidEl.currentTime = safeSec;
          } catch {}
          if (autoPlay) {
            requestPlayback('podcast');
            vidEl.play().catch(() => {});
          }
        };
        if (vidEl.readyState >= 1) applySeek();
        else {
          vidEl.addEventListener('loadedmetadata', applySeek, { once: true });
          vidEl.load();
          if (autoPlay) vidEl.play().catch(() => {});
        }
      }
      return;
    }

    if (mp3Ready) {
      ensureMp3Attached();
      const applyAudioSeek = () => {
        try {
          audioEl.currentTime = safeSec;
        } catch {}
        if (autoPlay) startPlayback();
      };
      if (audioEl.readyState >= 1) applyAudioSeek();
      else {
        audioEl.addEventListener('loadedmetadata', applyAudioSeek, { once: true });
        if (autoPlay) startPlayback();
      }
    } else if (autoPlay) {
      playing = true;
      setPlayUi(true, 'Browser Preview');
      speakChapterFrom(findChapterIndexAt(chapters, safeSec), 0);
    }
  }

  function startPlayback() {
    pauseVideoOnly();
    playing = true;
    requestPlayback('podcast');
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

  function jumpToChapter(idx, autoPlay = false) {
    const target = Math.max(0, Math.min(chapters.length - 1, idx));
    speechTurnCursor = 0;
    const startSec = Number(chapters[target]?.start_sec) || 0;
    syncActiveChapter(target);
    seekActiveMedia(startSec, autoPlay);
  }

  // Mode Tabs (Video / Audio) + keyboard roving fallback + find-in-page beforematch
  const modeTabs = [tabVideo, tabAudio].filter(Boolean);
  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', (e) => {
      const visibleTabs = modeTabs.filter((t) => !t.hidden);
      if (visibleTabs.length < 2) return;
      const idx = visibleTabs.indexOf(tab);
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % visibleTabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + visibleTabs.length) % visibleTabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = visibleTabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        setMode(visibleTabs[next].dataset.mode, { focusTab: true });
      }
    });
  });

  videoPanel?.addEventListener('beforematch', () => setMode('video'));
  audioPanel?.addEventListener('beforematch', () => setMode('audio'));

  ytToggleBtn?.addEventListener('click', () => {
    if (youtubeActive && safeHttps(episode.video_url)) {
      clearYouTubeEmbed();
      ensureVideoAttached();
    } else {
      mountYouTubeEmbed(currentSec);
    }
  });

  playBtn.addEventListener('click', () => {
    if (playing) pauseAllMedia();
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
      audioEl.currentTime = Math.min(getActiveMediaDuration(), (audioEl.currentTime || 0) + 15);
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
    if (vidEl) vidEl.playbackRate = rate;
    if (playing && speechPreviewActive) {
      speakChapterFrom(activeChapIdx, speechTurnCursor);
    }
  });

  scrubber.addEventListener('pointerdown', () => {
    isScrubbing = true;
  });
  scrubber.addEventListener('input', () => {
    const val = Number(scrubber.value) || 0;
    updateScrubberUi(val);
    syncActiveChapter(findChapterIndexAt(chapters, val));
  });
  scrubber.addEventListener('change', () => {
    const val = Number(scrubber.value) || 0;
    isScrubbing = false;
    seekActiveMedia(val, playing || (activeMode === 'video' && vidEl && !vidEl.paused));
  });

  audioEl.addEventListener('timeupdate', () => {
    if (isScrubbing || activeMode !== 'audio') return;
    const cur = audioEl.currentTime || 0;
    updateScrubberUi(cur);
    syncActiveChapter(findChapterIndexAt(chapters, cur));
  });
  audioEl.addEventListener('loadedmetadata', () => {
    if (activeMode === 'audio') updateScrubberUi(audioEl.currentTime || currentSec);
  });
  audioEl.addEventListener('ended', () => {
    playing = false;
    releasePlayback('podcast');
    setPlayUi(false, 'Done');
    live('Finished today’s Billy & Kaia podcast!');
  });

  if (vidEl) {
    vidEl.addEventListener('play', () => {
      pauseAudioOnly();
      requestPlayback('podcast');
      if (statusBadge) statusBadge.textContent = 'Watching Video';
    });
    vidEl.addEventListener('pause', () => {
      releasePlayback('podcast');
      if (statusBadge && activeMode === 'video') statusBadge.textContent = 'Video Paused';
    });
    vidEl.addEventListener('timeupdate', () => {
      if (isScrubbing || activeMode !== 'video') return;
      const cur = vidEl.currentTime || 0;
      updateScrubberUi(cur);
      syncActiveChapter(findChapterIndexAt(chapters, cur));
    });
    vidEl.addEventListener('loadedmetadata', () => {
      if (activeMode === 'video') updateScrubberUi(vidEl.currentTime || currentSec);
    });
    vidEl.addEventListener('ended', () => {
      releasePlayback('podcast');
      if (statusBadge) statusBadge.textContent = 'Video Done';
      live('Finished watching today’s Billy & Kaia studio video!');
    });
  }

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

  window.addEventListener('pagehide', pauseAllMedia);

  // Hydrate optional 6-voice Kaia audition grid only when catalog explicitly advertises a manifest URL
  void (async () => {
    const sec = by('kaiaAuditionSection');
    const grid = by('kaiaAuditionGrid');
    const manifestUrl =
      typeof catalog?.audition_manifest_url === 'string' && catalog.audition_manifest_url.trim()
        ? catalog.audition_manifest_url.trim()
        : sec?.dataset?.manifestUrl || '';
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
          pauseAllMedia();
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
        try {
          sampleAudio.pause();
        } catch {}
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
        pauseAllMedia();
        activeEpIdx = idx;
        episode = episodes[idx];
        chapters = episode.chapters;
        activeChapIdx = 0;
        speechTurnCursor = 0;
        currentSec = 0;
        audioEl.removeAttribute('src');
        hydrateEpisodeMeta();
        setMode(hasVideoForEpisode(episode) ? activeMode : 'audio');
        renderTrack();
        renderChapterList();
        renderTranscript();
        updateScrubberUi(0);
        renderArchive();
        try {
          const nextUrl = buildPodcastShareUrl(window.location.href, {
            loopNumber: episode.loop_number,
            episodeId: episode.episode_id,
          });
          window.history?.replaceState?.(null, '', nextUrl);
        } catch {}
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const left = document.createElement('span');
      const t = document.createElement('span');
      t.className = 'pod-archive-title';
      t.textContent = ep.title || `Loop #${ep.loop_number}`;
      const m = document.createElement('span');
      m.className = 'pod-archive-meta';
      m.textContent = `${ep.date || ''} · ${formatClock(ep.duration_sec || 0)} · ${(ep.word_count || 0).toLocaleString()} words`;
      if (hasVideoForEpisode(ep)) {
        const tag = document.createElement('span');
        tag.className = 'pod-archive-vid-tag';
        tag.textContent = 'Video';
        m.append(tag);
      }
      left.append(t, m);

      const badge = document.createElement('span');
      badge.className = 'pod-chap-clock font-mono-tech';
      badge.textContent = idx === activeEpIdx ? 'Loaded' : 'Load →';
      btn.append(left, badge);
      wrap.append(btn);
    });
    sec.hidden = false;
  }

  hydrateEpisodeMeta();
  const initialMode = deepLink.mode
    ? deepLink.mode
    : hasVideoForEpisode(episode)
      ? 'video'
      : 'audio';
  setMode(initialMode);
  renderArchive();
  syncActiveChapter(activeChapIdx);
  updateScrubberUi(deepLink.startSec || 0);

  if (deepLink.hasTimeParam && deepLink.startSec > 0) {
    seekActiveMedia(deepLink.startSec, false);
    live(`Loaded Loop #${episode.loop_number || 1} at ${formatClock(deepLink.startSec)}.`);
  }

  return { episode, jumpToChapter, setMode };
}

if (typeof document !== 'undefined' && document.getElementById('podcastAudio')) {
  void initPodcastPlayer();
}
