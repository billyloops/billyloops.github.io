/**
 * Billy Loops Homepage — Live Latest Episode Spotlight for Billy & Kaia Video Podcast
 * Hydrates #podcast-feature from /assets/podcast_episodes.json with zero CLS and
 * chapter deep-links straight into /podcast/?ep=<N>&t=<sec>&mode=video.
 */

import { formatClock, safeHttps, extractYouTubeId } from './podcast-player.js?v=vid2';

export function buildHomePodcastPreview(catalog) {
  const episodes = Array.isArray(catalog?.episodes) ? catalog.episodes : [];
  const ep = episodes.find((e) => e && Array.isArray(e.chapters) && e.chapters.length);
  if (!ep) return null;

  const loopNum = Number(ep.loop_number) || 0;
  const hasVideo = Boolean(safeHttps(ep.video_url) || extractYouTubeId(ep.youtube_url || ep.youtube_id || ''));
  const hasShorts = Boolean(
    safeHttps(ep.shorts_video_url) || (Array.isArray(ep.shorts_clips) && ep.shorts_clips.length > 0),
  );
  const mode = hasVideo ? 'video' : 'audio';
  const epQuery = loopNum > 0 ? `ep=${loopNum}&mode=${mode}` : `mode=${mode}`;

  return {
    loopNumber: loopNum,
    date: String(ep.date || ''),
    title: String(ep.title || 'Billy Loops Daily AI Podcast'),
    tagline: String(ep.tagline || ''),
    durationLabel: formatClock(ep.duration_sec || 0),
    hasVideo,
    hasShorts,
    watchHref: `/podcast/?${epQuery}`,
    shortsHref: loopNum > 0 ? `/podcast/?ep=${loopNum}#podShortsSection` : '/podcast/#podShortsSection',
    chapters: ep.chapters.slice(0, 4).map((ch, idx) => {
      const startSec = Math.max(0, Math.floor(Number(ch?.start_sec) || 0));
      const params = new URLSearchParams();
      if (loopNum > 0) params.set('ep', String(loopNum));
      if (startSec > 0) params.set('t', String(startSec));
      params.set('mode', mode);
      return {
        title: String(ch?.title || `Chapter ${idx + 1}`),
        timeLabel: formatClock(startSec),
        href: `/podcast/?${params.toString()}`,
      };
    }),
  };
}

export async function initHomePodcastFeature() {
  const section = document.getElementById('podcast-feature');
  if (!section) return null;

  let catalog;
  try {
    const resp = await fetch('/assets/podcast_episodes.json', { cache: 'no-cache' });
    if (!resp.ok) return null;
    catalog = await resp.json();
  } catch {
    return null;
  }

  const preview = buildHomePodcastPreview(catalog);
  if (!preview) return null;

  const by = (id) => document.getElementById(id);
  const kicker = by('podHomeKicker');
  const title = by('podHomeTitle');
  const tagline = by('podHomeTagline');
  const dur = by('podHomeDuration');
  const playPill = by('podHomePlayPill');
  const posterLink = by('podHomePosterLink');
  const watchBtn = by('podHomeWatchBtn');
  const shortsBtn = by('podHomeShortsBtn');
  const chapWrap = by('podHomeChapters');

  if (kicker) {
    kicker.textContent = preview.loopNumber
      ? `Loop #${preview.loopNumber} · ${preview.date || 'Daily Video Podcast'}`
      : 'Daily Video Podcast · Billy & Kaia';
  }
  if (title) title.textContent = preview.title;
  if (tagline && preview.tagline) tagline.textContent = preview.tagline;
  if (dur && preview.durationLabel !== '0:00') dur.textContent = preview.durationLabel;
  if (playPill) playPill.textContent = preview.hasVideo ? '▶ Watch Studio Video' : '▶ Listen to Episode';
  if (posterLink) posterLink.href = preview.watchHref;
  if (watchBtn) {
    watchBtn.href = preview.watchHref;
    watchBtn.textContent = preview.hasVideo ? '📺 Watch Full Video →' : '🎧 Listen Now →';
  }
  if (shortsBtn) {
    shortsBtn.href = preview.shortsHref;
    shortsBtn.hidden = !preview.hasShorts;
  }

  if (chapWrap && preview.chapters.length) {
    chapWrap.replaceChildren();
    for (const ch of preview.chapters) {
      const a = document.createElement('a');
      a.className = 'pod-home-chap-chip';
      a.href = ch.href;
      const tm = document.createElement('span');
      tm.className = 'pod-home-chap-time font-mono-tech';
      tm.textContent = ch.timeLabel;
      const nm = document.createElement('span');
      nm.className = 'pod-home-chap-name';
      nm.textContent = ch.title;
      a.append(tm, nm);
      chapWrap.append(a);
    }
  }

  return preview;
}

if (typeof document !== 'undefined' && document.getElementById('podcast-feature')) {
  void initHomePodcastFeature();
}
