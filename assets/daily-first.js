// Keep the shared challenge markup intact for standalone games and no-script readers.
const progress = document.querySelector('.df-progress');
if (progress) {
  const dailyStats = document.querySelector('#dailyStats');
  const roundGuide = document.querySelector('.round-guide');
  if (dailyStats) progress.prepend(dailyStats);
  if (roundGuide) progress.append(roundGuide);
}
document.querySelector('#df-support')?.addEventListener('click', () => {
  document.querySelector('#prefs')?.close();
  document.querySelector('#openSupportBtn')?.click();
});
// This fallback works even when the game module fails to import.
const fallback = document.getElementById('df-fallback');
const list = document.getElementById('hallucinationList');
function checkReady() {
  if (!fallback) return;
  fallback.hidden = Boolean(document.querySelector('#hallucinationList button, #pickPhotoA:enabled'));
}
if (fallback && list) {
  setTimeout(checkReady, 5500);
  new MutationObserver(checkReady).observe(list, { childList: true });
}

// Phase 1 Mobile Organization: Accessible Carousels & Progressive Disclosures
if (document.body?.classList.contains('df-home')) {
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Group the 9 3D Originals inside #cinematic-arcade into a dedicated swipe track
  const arcade = document.getElementById('cinematic-arcade');
  if (arcade && !document.getElementById('df-3d-track')) {
    const features = [...arcade.querySelectorAll(':scope > .echo-feature')];
    if (features.length > 1) {
      const track = document.createElement('div');
      track.id = 'df-3d-track';
      track.className = 'df-3d-track';
      arcade.insertBefore(track, features[0]);
      features.forEach((card) => track.appendChild(card));
    }
  }

  // 2. Wire accessible horizontal scroll-snap carousel controls (mobile CSS activates flex row)
  function enhanceCarousel(track, label) {
    if (!track || track.dataset.dfCarouselReady) return;
    track.dataset.dfCarouselReady = '1';
    track.setAttribute('tabindex', '0');
    track.setAttribute('role', 'region');
    track.setAttribute('aria-roledescription', 'carousel');
    track.setAttribute('aria-label', label);

    const bar = document.createElement('div');
    bar.className = 'df-carousel-bar';

    const meta = document.createElement('span');
    meta.className = 'df-carousel-meta';
    const count = document.createElement('span');
    count.className = 'df-carousel-count';
    const hint = document.createElement('span');
    hint.textContent = 'Swipe';
    meta.append(count, hint);

    const btns = document.createElement('div');
    btns.className = 'df-carousel-btns';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'df-carousel-btn';
    prev.setAttribute('aria-label', `Previous ${label}`);
    prev.textContent = '←';
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'df-carousel-btn';
    next.setAttribute('aria-label', `Next ${label}`);
    next.textContent = '→';
    btns.append(prev, next);

    const status = document.createElement('p');
    status.className = 'df-sr-only';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    bar.append(meta, btns, status);
    track.parentNode.insertBefore(bar, track);

    // Keep the destination and its native link name intact. The position
    // belongs to the slide around it, including on the desktop grid.
    function prepareSlides() {
      for (const link of track.querySelectorAll(':scope > a[href]')) {
        const slide = document.createElement('div');
        slide.className = 'df-link-slide';
        link.before(slide);
        slide.append(link);
      }
      sync(false);
    }
    const getSlides = () => [...track.children].filter((el) => !el.hidden && el.offsetWidth > 0);

    let lastAnnounced = -1;
    let scrollTimer = null;
    let rafPending = false;

    function nearestIndex(slides) {
      if (!slides.length) return 0;
      const trackLeft = track.getBoundingClientRect().left;
      let best = 0;
      let bestDist = Infinity;
      slides.forEach((s, i) => {
        const dist = Math.abs(s.getBoundingClientRect().left - trackLeft);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
      return best;
    }

    function sync(announce) {
      const slides = getSlides();
      const total = slides.length;
      if (total <= 1) {
        bar.style.display = 'none';
        return;
      }
      bar.style.display = '';
      slides.forEach((s, i) => {
        s.setAttribute('role', 'group');
        s.setAttribute('aria-roledescription', 'slide');
        s.setAttribute('aria-label', `${i + 1} of ${total}`);
      });
      const idx = nearestIndex(slides);
      count.textContent = `${idx + 1} / ${total}`;
      if (announce && idx !== lastAnnounced) {
        lastAnnounced = idx;
        status.textContent = `${label}: item ${idx + 1} of ${total}`;
      }
    }

    function step(delta) {
      const slides = getSlides();
      if (!slides.length) return;
      const targetIdx = (nearestIndex(slides) + delta + slides.length) % slides.length;
      const target = slides[targetIdx];
      const dx = target.getBoundingClientRect().left - track.getBoundingClientRect().left;
      track.scrollBy({ left: dx, behavior: reducedMotion() ? 'auto' : 'smooth' });
      count.textContent = `${targetIdx + 1} / ${slides.length}`;
    }

    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));

    const onSettle = () => sync(true);
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', onSettle, { passive: true });
    }
    track.addEventListener(
      'scroll',
      () => {
        if (!rafPending) {
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            sync(false);
          });
        }
        if (!('onscrollend' in window)) {
          clearTimeout(scrollTimer);
          scrollTimer = setTimeout(onSettle, 140);
        }
      },
      { passive: true }
    );

    prepareSlides();
    new MutationObserver(prepareSlides).observe(track, { childList: true });
    // Hydrated content can be populated while the parent is collapsed.
    // Opening it changes the track's size without changing its children.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => sync(false)).observe(track);
  }

  enhanceCarousel(document.querySelector('#df-more .df-picks'), 'More ways to play');
  enhanceCarousel(document.querySelector('#featured-game .week-picks'), 'Weekly featured picks');
  enhanceCarousel(document.querySelector('#featured-game .games-grid'), 'Featured interactive games');
  enhanceCarousel(document.querySelector('#selector-dock .el-news-grid'), 'Today’s daily news');
  enhanceCarousel(document.getElementById('frontierGrid'), 'Frontier AI models');
  enhanceCarousel(document.getElementById('rsiGrid'), 'Singularity & RSI dials');
  enhanceCarousel(document.getElementById('df-3d-track'), '3D AI Originals');
  enhanceCarousel(document.querySelector('#cinematic-arcade .echo-missions'), 'Echo Tide missions');
  enhanceCarousel(document.getElementById('playbooksGrid'), 'Visual playbooks');
  enhanceCarousel(document.getElementById('gallery'), 'Quick interactive labs');

  // 3. Mobile Hub Jump Cards & progressive disclosures (desktop stays fully expanded)
  const disclosures = [];

  function addMobileDisclosure({ anchor, targets, title, subtitle, buttonLabel, expandedLabel, linkHref, linkLabel, id }) {
    const validTargets = targets.filter(Boolean);
    if (!anchor || !validTargets.length) return;

    const bar = document.createElement('div');
    bar.className = 'df-mobile-disclosure';

    if (title) {
      const copy = document.createElement('div');
      copy.className = 'df-disclosure-copy';
      const strong = document.createElement('span');
      strong.className = 'df-disclosure-title';
      strong.textContent = title;
      copy.appendChild(strong);
      if (subtitle) {
        const sub = document.createElement('span');
        sub.className = 'df-disclosure-sub';
        sub.textContent = subtitle;
        copy.appendChild(sub);
      }
      bar.appendChild(copy);
    }

    const actions = document.createElement('div');
    actions.className = 'df-disclosure-actions';

    if (linkHref && linkLabel) {
      const link = document.createElement('a');
      link.className = 'df-disclosure-link';
      link.href = linkHref;
      link.textContent = linkLabel;
      actions.appendChild(link);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'df-disclosure-btn';
    btn.setAttribute('aria-expanded', 'false');
    if (id) {
      validTargets[0].id = validTargets[0].id || id;
      btn.setAttribute('aria-controls', validTargets[0].id);
    }
    btn.textContent = buttonLabel;
    actions.appendChild(btn);

    bar.appendChild(actions);
    anchor.parentNode.insertBefore(bar, anchor);

    function setOpen(open) {
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? expandedLabel : buttonLabel;
      validTargets.forEach((el) => el.classList.toggle('df-mobile-collapsed', !open));
    }

    setOpen(false);
    btn.addEventListener('click', () => {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });

    disclosures.push({ targets: validTargets, setOpen });
  }

  // 3a. Featured Challenges + Rooftop Pizza 3D + Creator Studio (full catalog on /games/)
  const featuredGame = document.getElementById('featured-game');
  if (featuredGame) {
    addMobileDisclosure({
      anchor: featuredGame,
      targets: [
        featuredGame,
        document.getElementById('roof-feature'),
        document.getElementById('creator-studio'),
      ],
      title: '🎯 Featured Challenges & Creator Studio',
      subtitle: 'AI News Lab, Rooftop Pizza 3D, Loophole Bot & Fix the Prompt',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/games/',
      linkLabel: 'All games →',
      id: 'featured-game',
    });
  }

  // 3b. 21-link directory (replaced by #df-hubs on mobile)
  const topicLinks = document.querySelector('nav.topic-links');
  if (topicLinks) {
    addMobileDisclosure({
      anchor: topicLinks,
      targets: [topicLinks],
      title: '🧭 All 21 Quick Topics',
      subtitle: 'Direct links to games, labs & family studios',
      buttonLabel: 'Show links ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/showcase/',
      linkLabel: 'AI Universe →',
      id: 'df-topic-links',
    });
  }

  // 3c. Frontier Models Daily (now hosted natively on /briefing/#frontier-models)
  const frontierSection = document.getElementById('frontier-models');
  if (frontierSection) {
    addMobileDisclosure({
      anchor: frontierSection,
      targets: [frontierSection],
      title: '🤖 Frontier AI Models (6 Labs)',
      subtitle: 'OpenAI, Anthropic, Google, xAI, Meta & Open Weights',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/briefing/#frontier-models',
      linkLabel: 'Open tracker →',
      id: 'frontier-models',
    });
  }

  // 3d. Singularity & RSI Telemetry (now hosted natively on /briefing/#rsi-telemetry)
  const rsiSection = document.getElementById('rsi-telemetry');
  if (rsiSection) {
    addMobileDisclosure({
      anchor: rsiSection,
      targets: [rsiSection],
      title: '📊 Singularity & RSI Telemetry',
      subtitle: '5 empirical capability, cost & safety dials',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/briefing/#rsi-telemetry',
      linkLabel: 'Open dials →',
      id: 'rsi-telemetry',
    });
  }

  // 3e. Billy Loops 3D Arcade & Classic Games (full catalog on /games/ & /labs/)
  const labsSection = document.getElementById('labs');
  if (labsSection) {
    addMobileDisclosure({
      anchor: labsSection,
      targets: [labsSection],
      title: '🕹️ 3D Arcade & 12 Classic Missions',
      subtitle: '9 3D originals, Echo Tide missions & quick labs',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/games/',
      linkLabel: 'Open Arcade →',
      id: 'labs',
    });
  }

  // 3f. Visual Playbooks & 8 Standalone Labs (migrated to /parents/#playbooks & /labs/)
  const playbooksSection = document.getElementById('playbooks');
  if (playbooksSection) {
    addMobileDisclosure({
      anchor: playbooksSection,
      targets: [playbooksSection],
      title: '🛡️ 3-Min Playbooks & Safety Stack',
      subtitle: 'Fridge-to-Dinner, Bedtime Stories & Family Scam Shield',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/parents/#playbooks',
      linkLabel: 'Open Playbooks →',
      id: 'playbooks',
    });
  }

  // 3g. 24h AI Pulse inline digest (dedicated /pulse/ page exists)
  const pulseWrap = document.querySelector('.el-pulse-details');
  if (pulseWrap) {
    addMobileDisclosure({
      anchor: pulseWrap,
      targets: [pulseWrap],
      title: '⚡ 24h AI Pulse Digest',
      subtitle: 'Latest builder stories, demos & daily archive',
      buttonLabel: 'Preview ▾',
      expandedLabel: 'Hide ▴',
      linkHref: '/pulse/',
      linkLabel: 'Open Pulse →',
      id: 'df-pulse-wrap',
    });
  }

  // Auto-expand any collapsed disclosure when a user jumps to a #hash inside it
  function revealForHash(hash) {
    if (!hash || hash.length < 2) return;
    // The archive is created lazily by initPulse. Open the existing parent
    // before jumpArchive focuses the search box and restores scroll position.
    const target = document.getElementById(hash.slice(1)) || (hash === '#pulse-archive' && pulseWrap);
    if (!target) return;
    disclosures.forEach(({ targets, setOpen }) => {
      if (targets.some((el) => el === target || el.contains(target))) {
        setOpen(true);
      }
    });
  }
  window.addEventListener('hashchange', () => revealForHash(location.hash));
  document.addEventListener('click', (e) => {
    const a = e.target?.closest?.('a[href^="#"]');
    if (a) revealForHash(a.getAttribute('href'));
  });
  if (location.hash) revealForHash(location.hash);
}
