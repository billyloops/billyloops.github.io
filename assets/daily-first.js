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
  function enhanceCarousel(track, label, slideSelector) {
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

    const getSlides = () =>
      (slideSelector ? [...track.querySelectorAll(slideSelector)] : [...track.children]).filter(
        (el) => !el.hidden && el.offsetWidth > 0
      );

    let lastAnnounced = -1;
    let scrollTimer = null;
    let rafPending = false;

    function nearestIndex(slides) {
      if (!slides.length) return 0;
      const trackLeft = track.scrollLeft;
      let best = 0;
      let bestDist = Infinity;
      slides.forEach((s, i) => {
        const dist = Math.abs(s.offsetLeft - track.offsetLeft - trackLeft);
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
      const dx = target.offsetLeft - track.offsetLeft - track.scrollLeft;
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

    new MutationObserver(() => sync(false)).observe(track, { childList: true });
    sync(false);
  }

  enhanceCarousel(document.querySelector('#df-more .df-picks'), 'More ways to play');
  enhanceCarousel(document.querySelector('#featured-game .week-picks'), 'Weekly featured picks');
  enhanceCarousel(document.querySelector('#featured-game .games-grid'), 'Featured interactive games');
  enhanceCarousel(document.getElementById('frontierGrid'), 'Frontier AI models');
  enhanceCarousel(document.getElementById('rsiGrid'), 'Singularity & RSI dials');
  enhanceCarousel(document.getElementById('df-3d-track'), '3D AI Originals');
  enhanceCarousel(document.querySelector('#cinematic-arcade .echo-missions'), 'Echo Tide missions');
  enhanceCarousel(document.getElementById('playbooksGrid'), 'Visual playbooks');
  enhanceCarousel(document.getElementById('gallery'), 'Quick interactive labs');

  // 3. Mobile progressive disclosures for already-covered secondary blocks (desktop stays fully open)
  const disclosures = [];

  function addMobileDisclosure({ anchor, targets, buttonLabel, expandedLabel, linkHref, linkLabel, id }) {
    const validTargets = targets.filter(Boolean);
    if (!anchor || !validTargets.length) return;

    const bar = document.createElement('div');
    bar.className = 'df-mobile-disclosure';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'df-disclosure-btn';
    btn.setAttribute('aria-expanded', 'false');
    if (id) {
      validTargets[0].id = validTargets[0].id || id;
      btn.setAttribute('aria-controls', validTargets[0].id);
    }
    btn.textContent = buttonLabel;
    bar.appendChild(btn);

    if (linkHref && linkLabel) {
      const link = document.createElement('a');
      link.className = 'df-disclosure-link';
      link.href = linkHref;
      link.textContent = linkLabel;
      bar.appendChild(link);
    }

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

  // 3a. 21-link directory (replaced by #df-hubs on mobile)
  const topicLinks = document.querySelector('nav.topic-links');
  if (topicLinks) {
    addMobileDisclosure({
      anchor: topicLinks,
      targets: [topicLinks],
      buttonLabel: 'Browse all 21 quick links ▾',
      expandedLabel: 'Hide 21 quick links ▴',
      linkHref: '/showcase/',
      linkLabel: 'AI Universe →',
      id: 'df-topic-links',
    });
  }

  // 3b. Classic AI Games & Quick Labs inside #labs (covered on /games/ and /labs/)
  const libHead = document.querySelector('#labs .echo-library-head');
  if (libHead) {
    const labTail = [];
    let node = libHead;
    while (node) {
      if (node.id !== 'handScene') labTail.push(node);
      node = node.nextElementSibling;
    }
    addMobileDisclosure({
      anchor: libHead,
      targets: labTail,
      buttonLabel: 'Classic Games & Quick Labs (12) ▾',
      expandedLabel: 'Hide Classic Games & Labs ▴',
      linkHref: '/games/',
      linkLabel: 'All games →',
      id: 'df-classic-labs',
    });
  }

  // 3c. 8 repeated standalone Lab promo banners inside #playbooks (all 8 live on /showcase/ & /games/)
  const labBannerIds = [
    'glassbox-agent-lab',
    'prompt-xray-rag-lab',
    'multimodal-vision-audio-lab',
    'ai-safety-red-team-gauntlet',
    'gpu-quantization-compute-lab',
    'ai-prompt-telephone-party',
    'lora-rank-studio-lab',
    'ai-universe-showcase-hub',
  ];
  const labBanners = labBannerIds.map((id) => document.getElementById(id)).filter(Boolean);
  if (labBanners.length) {
    addMobileDisclosure({
      anchor: labBanners[0],
      targets: labBanners,
      buttonLabel: `Show ${labBanners.length} More Interactive Labs ▾`,
      expandedLabel: `Hide ${labBanners.length} Interactive Labs ▴`,
      linkHref: '/showcase/',
      linkLabel: 'Open AI Universe →',
      id: 'df-playbook-labs',
    });
  }

  // 3d. Inline 24h AI Pulse digest (dedicated /pulse/ page exists)
  const pulseSection = document.getElementById('pulse');
  if (pulseSection) {
    addMobileDisclosure({
      anchor: pulseSection,
      targets: [pulseSection],
      buttonLabel: 'Expand 24h AI Pulse Digest ▾',
      expandedLabel: 'Hide 24h AI Pulse Digest ▴',
      linkHref: '/briefing/',
      linkLabel: 'Open Briefing →',
      id: 'pulse',
    });
  }

  // Auto-expand any collapsed disclosure when a user jumps to a #hash inside it
  function revealForHash(hash) {
    if (!hash || hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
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
