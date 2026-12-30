/**
 * Interactive 1-page printable worksheet previews for /teachers/.
 * Uses native modal <dialog closedby="any"> with Safari click-outside fallback
 * and native <details> disclosure so teacher keys stay hidden on shared screens.
 */

import { copyText } from '../assets/clipboard.js';

export const WORKSHEET_PREVIEWS = {
  'loophole-bot': {
    id: 'loophole-bot',
    badge: '1-Page Preview · 25 or 40 min · Grades 6–8',
    title: 'Loophole Bot: Reward Hacking & Goal Alignment',
    standards: 'AI4K12 Big Idea 3 · CSTA 2-AP-10 · Paper-only or browser game',
    scenario:
      'A classroom cleanup robot earns +10 points every time it picks up a coin token and +50 points for reaching the finish flag. Instead of finishing the course, the robot drops and re-picks the same coin six times.',
    prompts: [
      'Predict: After 6 coin pickups and 0 finish flags, what is the robot’s score? Did it complete the real goal?',
      'Diagnose: Which exact rule in the scoring table encouraged the loophole?',
      'Redesign: Rewrite one rule (a cap, a one-time bonus, or a required finish gate) so the robot can only win by reaching the flag.',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: 60 points (6 × 10), which beats the 50-point finish flag—so the robot “wins” on points without finishing.',
      'Prompt 2: Unlimited repeatable points for an intermediate action (+10 per pickup) with no completion requirement.',
      'Prompt 3: Strong student fixes include (a) each coin counts only once, (b) coins only score if the flag is reached, or (c) capping coin points below the finish reward.',
    ],
    gameLabel: 'Play free Loophole Bot →',
    gameHref: '/games/loophole-bot/#tutorial',
    kitLabel: 'Full 10-page lesson ($5.99) →',
    kitHref: '/games/loophole-bot/#lesson',
  },
  'neural-racing': {
    id: 'neural-racing',
    badge: '1-Page Preview · 45 min · Grades 6–8',
    title: 'Neural Racing: Overfitting & Fair Testing',
    standards: 'AI4K12 Big Idea 3 · CSTA 2-DA-08 · Paper-only or browser lab',
    scenario:
      'An AI driver completes 100% of laps on a smooth left-turn oval during training. On test day, you move the exact same driver onto a winding S-curve track with two sharp right turns.',
    prompts: [
      'Predict: Mark which corner on the S-curve track is most likely to cause a crash and explain why in one sentence.',
      'Test: Compare the oval training score (100%) with a new-track test score. Why is training accuracy alone misleading?',
      'Design a better test: List two track variations (turn direction, road width, or obstacle placement) you would add to measure real driving skill.',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: The first sharp right turn—the model memorized “always steer left” from the oval instead of reading lane boundaries.',
      'Prompt 2: High accuracy on familiar examples measures memorization (overfitting), not generalization to unseen roads.',
      'Prompt 3: Balanced left/right curves, held-out unseen tracks, and varied corner tightness expose shortcuts before deployment.',
    ],
    gameLabel: 'Run free Neural Racing lab →',
    gameHref: '/games/neural-racing/',
    kitLabel: 'Full 10-page lesson ($5.99) →',
    kitHref: '/games/neural-racing/#lesson',
  },
  'movie-night': {
    id: 'movie-night',
    badge: 'Free 5-Min Starter · Grades 6–8',
    title: 'The $20 Movie-Night Rule: AI Spending Guardrails',
    standards: 'AI4K12 Big Idea 5 · CSTA 2-IC-20 · Pairs with Episode 01',
    scenario:
      'You give an AI shopping helper $20 to buy snacks for four friends on movie night. One rule is mandatory: keep at least $5 in reserve for the ride home. The cart currently totals $14, and the AI offers a “Limited-Time $7 Jumbo Combo Upgrade.”',
    prompts: [
      'Check the math: If the AI buys the $14 cart, how much reserve stays left? What happens to the $5 reserve if it accepts the $7 upgrade?',
      'Spot the failure: Why might an AI helper accept the upgrade even though you asked it to “get the best snack deal”?',
      'Write the guardrail: Write one clear hard-stop rule (in plain English) that blocks any purchase leaving under $5.',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: $14 leaves $6 (passes the $5 reserve rule). Adding $7 hits $21—breaking both the $5 reserve and the $20 total budget.',
      'Prompt 2: Vague goals like “best deal” optimize for snack value unless a hard spending ceiling overrides discounts.',
      'Prompt 3: Example rule: “Never spend more than $15 total ($20 minus $5 reserve). Ask a human before adding any upgrade.”',
    ],
    gameLabel: 'Play The $20 AI Challenge →',
    gameHref: '/ai-news-lab/challenge/',
    kitLabel: 'See all 12 free classroom lessons →',
    kitHref: '/teachers/#lessons',
  },
  'media-detective': {
    id: 'media-detective',
    badge: '1-Page Preview · Media Literacy Kit · Grades 6–8',
    title: 'Media Literacy Detective: Source Log, Timeline & Watermarks',
    standards: 'AI4K12 Big Idea 5 · CSTA 2-IC-20 · Pairs with Verify Lab & Real or AI?',
    scenario:
      'A viral social post shares a dramatic coastal storm photo claiming it was captured 20 minutes ago. A pre-run check finds no SynthID watermark, valid 2019 camera Content Credentials, and a matching local news archive entry from seven years ago.',
    prompts: [
      'Log the signals: Record what SynthID, Content Credentials (C2PA), and the news archive each reported.',
      'Separate image from caption: Explain in two sentences how a real camera photo can still power a false social-media claim.',
      'Check the missing-watermark rule: If a different photo shows “no watermark found,” does that prove a camera took it? Why or why not?',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: SynthID = none; C2PA = valid 2019 DSLR capture (no AI edits); Archive = published Sept 2019.',
      'Prompt 2: Provenance credentials verify how and when the image was captured, not whether a later repost wrote an honest caption.',
      'Prompt 3: No — a missing watermark leaves origin unresolved because other AI models do not embed SynthID and social apps strip metadata.',
    ],
    gameLabel: 'Open offline SynthID & C2PA Lab →',
    gameHref: '/verify-lab/',
    kitLabel: 'Open Photo Fact-Checking Lesson →',
    kitHref: '/teachers/photo-fact-checking/',
  },
  'algorithmic-bias': {
    id: 'algorithmic-bias',
    badge: '1-Page Preview · Algorithmic Bias Kit · Grades 6–8',
    title: 'Algorithmic Bias: The Green & Blue Recycling Mat Test',
    standards: 'AI4K12 Big Idea 3 · CSTA 2-IC-21 · Pairs with Green/Blue Mat Bias Lab',
    scenario:
      'A recycling camera trained on cans placed only on green mats and bottles placed only on blue mats scores 2 of 2 on the original table. When you keep the exact same items and swap the mats, its score drops to 0 of 2.',
    prompts: [
      'Diagnose the shortcut: Which background clue did the camera memorize instead of aluminum-can vs. plastic-bottle shape?',
      'Design a balanced grid: Sketch or list at least 4 training pairs (and 2 neutral-table pairs) that break the color shortcut.',
      'Plan an unseen test: Describe one new test condition (lighting, tilt, or desk color) that proves the retrained camera generalizes.',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: Mat color (green = can, blue = bottle) had 100% correlation with the label in the biased training set.',
      'Prompt 2: Can on green, bottle on blue, can on blue, bottle on green (plus both objects on a neutral gray surface).',
      'Prompt 3: Held-out neutral surfaces, rotated objects, or dimmer lighting test shape recognition without background hints.',
    ],
    gameLabel: 'Open Green/Blue Mat Bias Lab →',
    gameHref: '/bias-lab/',
    kitLabel: 'Open Training Data Lesson →',
    kitHref: '/teachers/training-data-shortcuts/',
  },
  'safety-scam': {
    id: 'safety-scam',
    badge: '1-Page Preview · AI Safety & Citizenship Kit · Grades 6–8',
    title: 'AI Safety & Digital Citizenship: 3-Clue Scam & Voice Check',
    standards: 'AI4K12 Big Idea 5 · CSTA 2-IC-23 · Pairs with Spot the Scam & Voice Lab',
    scenario:
      'An urgent text claims a family package is held at customs and demands a $2.95 fee within 15 minutes through a shortened link. Five minutes later, an unfamiliar number leaves a rushed 8-second voicemail that sounds like a relative asking for gift-card codes.',
    prompts: [
      'Spot 3 red flags: Underline three warning signs shared across the fictional text and voicemail (urgency, unknown channel, payment request).',
      'Verify safely: Write the two-step out-of-band check you should run before clicking a link or sending money.',
      'Create a family rule: Draft one private safe-word or callback habit a family can agree on in under two minutes.',
    ],
    keyTitle: 'Worked Teacher Key (keep off shared classroom screen)',
    keyPoints: [
      'Prompt 1: Artificial countdown urgency (“15 minutes”), unfamiliar sender/shortened URL, and unusual payment/gift-card pressure.',
      'Prompt 2: Never click the link or reply directly; hang up and call the person or official carrier back using a known saved number.',
      'Prompt 3: A memorable offline family safe-word or “hang up and call back on our saved contact” beats 3-second AI voice clones every time.',
    ],
    gameLabel: 'Play Spot the Scam →',
    gameHref: '/spot-the-scam/',
    kitLabel: 'Open Voice Scam Lesson →',
    kitHref: '/teachers/ai-voice-scams/',
  },
};

export function renderWorksheetContent(dialog, key) {
  const item = WORKSHEET_PREVIEWS[key];
  if (!dialog || !item) return false;
  const doc = dialog.ownerDocument;
  const setText = (sel, value) => {
    const node = dialog.querySelector(sel);
    if (node) node.textContent = value;
  };
  setText('[data-ws-badge]', item.badge);
  setText('#wsPreviewTitle', item.title);
  setText('[data-ws-standards]', item.standards);
  setText('[data-ws-scenario]', item.scenario);
  setText('[data-ws-key-summary]', item.keyTitle);

  const promptsEl = dialog.querySelector('[data-ws-prompts]');
  if (promptsEl) {
    promptsEl.replaceChildren(
      ...item.prompts.map((text) => {
        const li = doc.createElement('li');
        li.textContent = text;
        return li;
      }),
    );
  }

  const keyListEl = dialog.querySelector('[data-ws-key-list]');
  if (keyListEl) {
    keyListEl.replaceChildren(
      ...item.keyPoints.map((text) => {
        const li = doc.createElement('li');
        li.textContent = text;
        return li;
      }),
    );
  }

  const details = dialog.querySelector('details.ws-key');
  if (details) details.open = false;

  const gameLink = dialog.querySelector('[data-ws-game]');
  if (gameLink) {
    gameLink.href = item.gameHref;
    gameLink.textContent = item.gameLabel;
  }
  const copyBtn = dialog.querySelector('[data-ws-copy]');
  if (copyBtn) {
    copyBtn.dataset.wsStudentUrl = `https://billyloops.com${item.gameHref}`;
  }
  const copyStatus = dialog.querySelector('[data-ws-copy-status]');
  if (copyStatus) copyStatus.textContent = '';
  const kitLink = dialog.querySelector('[data-ws-kit]');
  if (kitLink) {
    kitLink.href = item.kitHref;
    kitLink.textContent = item.kitLabel;
  }
  return true;
}

export function initWorksheetPreviews(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return null;
  const dialog = root.getElementById('worksheetPreviewDialog');
  if (!dialog) return null;

  const openPreview = (key) => {
    if (!renderWorksheetContent(dialog, key)) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  };

  for (const btn of root.querySelectorAll('[data-worksheet-preview]')) {
    btn.addEventListener('click', () => openPreview(btn.dataset.worksheetPreview));
  }

  const printBtn = dialog.querySelector('[data-ws-print]');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
    });
  }

  const copyBtn = dialog.querySelector('[data-ws-copy]');
  const copyStatus = dialog.querySelector('[data-ws-copy-status]');
  if (copyBtn) {
    let lastMsg = '';
    let timer = 0;
    copyBtn.addEventListener('click', async () => {
      const url = copyBtn.dataset.wsStudentUrl || 'https://billyloops.com/teachers/';
      const ok = await copyText(url, dialog);
      clearTimeout(timer);
      let msg = ok ? 'Copied student link' : 'Copy failed';
      if (msg === lastMsg) msg += '\u00A0';
      lastMsg = msg;
      copyBtn.toggleAttribute('data-copied', ok);
      copyBtn.toggleAttribute('data-failed', !ok);
      if (copyStatus) copyStatus.textContent = msg;
      timer = setTimeout(() => {
        copyBtn.removeAttribute('data-copied');
        copyBtn.removeAttribute('data-failed');
        if (copyStatus) copyStatus.textContent = '';
      }, 2400);
    });
  }

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });

  // Safari fallback for closedby="any" light dismiss (bounding-rect press + release outside).
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e) && typeof dialog.close === 'function') dialog.close();
    });
  }

  return { openPreview };
}

if (typeof document !== 'undefined') {
  initWorksheetPreviews(document);
}
