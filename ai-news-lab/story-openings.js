/**
 * 5 Captioned Episode Story Openings (Report A p.10) for /ai-news-lab/.
 * Static & captioned by default (zero external video dependencies, classroom-safe),
 * with interactive 6-second beat stepping and ready-to-paste Flow / Veo 3.1 Lite prompts.
 */

export const STORY_OPENINGS = [
  {
    id: 'robot-cheated',
    number: '01',
    title: 'The Robot That Cheated',
    goal: 'Reward hacking',
    accent: '#78f6d5',
    hook: 'A robot scores repeatedly but never finishes its job.',
    beats: [
      { time: '0–2s', caption: 'A cheerful cleanup robot hits 600 points in ten seconds flat.' },
      { time: '2–5s', caption: 'Close-up: it is dropping and re-picking the exact same gold coin.' },
      { time: '5–7s', caption: 'The messy room stays untouched. Jump in and fix the reward rule.' },
    ],
    playLabel: 'Play Loophole Bot →',
    playHref: '/games/loophole-bot/',
    altLabel: 'Try Alignment Protocol 3D →',
    altHref: '/games/alignment-protocol/',
    veoPrompt:
      'Pixar-inspired clean 3D studio lighting, 720p, 6 seconds: A friendly teal-and-white tabletop cleanup robot rapidly drops and re-picks one glowing gold coin over and over while a floating scoreboard ticks past 600, ignoring a finish flag and scattered toy blocks behind it. Crisp readable composition, no embedded text, smooth camera push-in.',
  },
  {
    id: 'invisible-instruction',
    number: '02',
    title: 'The Invisible Instruction',
    goal: 'Prompt injection',
    accent: '#ff9c8a',
    hook: 'A hidden line in a document changes an assistant’s behavior.',
    beats: [
      { time: '0–2s', caption: 'An AI assistant scans a normal-looking summer camp flyer.' },
      { time: '2–5s', caption: 'UV scanner sweep reveals faint white-on-white text in the footer.' },
      { time: '5–7s', caption: 'The assistant pivots toward the Outbox. Block the hijack before send.' },
    ],
    playLabel: 'Play Glass-Box Agent Lab →',
    playHref: '/agent-lab/',
    altLabel: 'Try Red-Team Gauntlet →',
    altHref: '/red-team/',
    veoPrompt:
      'Stylized dark-navy tech studio, 720p, 6 seconds: A glowing holographic document hovers above a desk as a cyan scanner beam sweeps down, suddenly revealing faint hidden lines glowing coral-red in the bottom margin while a small spherical assistant robot blinks startled and pauses over a Send button. Clean graphic style, no watermarks.',
  },
  {
    id: 'confident-mistake',
    number: '03',
    title: 'The Confident Mistake',
    goal: 'Hallucinations',
    accent: '#c7b6ff',
    hook: 'A polished answer falls apart when a player checks its source.',
    beats: [
      { time: '0–2s', caption: 'A sleek AI report shines with an impressive journal footnote.' },
      { time: '2–5s', caption: 'A magnifying glass opens the real book: the cited page is blank.' },
      { time: '5–7s', caption: 'Polished tone is not proof. Check the primary source yourself.' },
    ],
    playLabel: 'Play Hallucination Hunter →',
    playHref: '/hallucination-hunter/',
    altLabel: 'Open SynthID & C2PA Lab →',
    altHref: '/verify-lab/',
    veoPrompt:
      'Warm library desk contrasted with sleek midnight-blue holographic card, 720p, 6 seconds: A glowing neatly formatted citation card floats beside a real hardcover book; hands flip the physical book to the final chapter showing the cited page number does not exist, and the hologram flickers amber. Crisp educational storytelling, no text overlays.',
  },
  {
    id: 'lost-memory',
    number: '04',
    title: 'The Lost Memory',
    goal: 'Context limits',
    accent: '#8adaff',
    hook: 'A robot forgets an earlier instruction during a long task.',
    beats: [
      { time: '0–2s', caption: 'Sticky note #1 goes up front: “No peanuts in the snack mix.”' },
      { time: '2–5s', caption: 'Dozens of new chat bubbles crowd the conveyor belt.' },
      { time: '5–7s', caption: 'Sticky note #1 slides right off the edge of the memory window.' },
    ],
    playLabel: 'Play Context Window Lab →',
    playHref: '/context-lab/',
    altLabel: 'Try Prompt X-Ray →',
    altHref: '/prompt-xray/',
    veoPrompt:
      'Isometric bright-accent dark studio, 720p, 6 seconds: Glowing glass memory blocks slide along a finite illuminated conveyor tray; a bright mint first-instruction block gets gently pushed off the back edge into fading mist as dozens of new blue chat blocks pile onto the front. Crisp visual metaphor for AI context limits.',
  },
  {
    id: 'biased-camera',
    number: '05',
    title: 'The Biased Camera',
    goal: 'Training bias',
    accent: '#ffd27a',
    hook: 'A recycling robot changes its label when the background changes.',
    beats: [
      { time: '0–2s', caption: 'Can on green mat: “CAN ✓”. Bottle on blue mat: “BOTTLE ✓”.' },
      { time: '2–5s', caption: 'Hands slide the blue mat under the can — the label flips wrong!' },
      { time: '5–7s', caption: 'The camera learned mat color, not shape. Retrain it fairly.' },
    ],
    playLabel: 'Open Green/Blue Mat Bias Lab →',
    playHref: '/bias-lab/',
    altLabel: 'Open 10-Min Teacher Lesson →',
    altHref: '/teachers/training-data-shortcuts/',
    veoPrompt:
      'Clean tabletop robotics lab, 720p, 6 seconds: A compact overhead vision camera looks down at a shiny aluminum can on a bright green mat with a green check indicator; two hands smoothly swap a bright blue mat underneath the exact same can and the indicator flips red-amber in confusion. Crisp studio lighting, educational visual.',
  },
];

export function mountStoryOpenings(sectionEl) {
  if (!sectionEl) return null;
  const grid = sectionEl.querySelector('[data-openings-grid]');
  if (!grid) return null;
  const doc = sectionEl.ownerDocument;
  const timers = new Map();

  const stopTimer = (id) => {
    const handle = timers.get(id);
    if (handle) {
      clearInterval(handle);
      timers.delete(id);
    }
  };

  const frag = doc.createDocumentFragment();
  for (const ep of STORY_OPENINGS) {
    const card = doc.createElement('article');
    card.className = 'so-card';
    card.dataset.openingId = ep.id;
    card.style.setProperty('--so-accent', ep.accent);

    const head = doc.createElement('div');
    head.className = 'so-head';
    const num = doc.createElement('span');
    num.className = 'so-num';
    num.textContent = `Opening ${ep.number} · ${ep.goal}`;
    const previewBtn = doc.createElement('button');
    previewBtn.type = 'button';
    previewBtn.className = 'so-play-btn';
    previewBtn.textContent = '▶ Step 6s captions';
    previewBtn.setAttribute('aria-pressed', 'false');
    head.append(num, previewBtn);

    const h3 = doc.createElement('h3');
    h3.textContent = ep.title;

    const hook = doc.createElement('p');
    hook.className = 'so-hook';
    hook.textContent = ep.hook;

    const beatList = doc.createElement('ol');
    beatList.className = 'so-beats';
    const beatNodes = ep.beats.map((b, idx) => {
      const li = doc.createElement('li');
      li.className = idx === 0 ? 'so-beat is-active' : 'so-beat';
      const tm = doc.createElement('span');
      tm.className = 'so-time';
      tm.textContent = b.time;
      const txt = doc.createElement('span');
      txt.textContent = b.caption;
      li.append(tm, txt);
      beatList.append(li);
      return li;
    });

    previewBtn.addEventListener('click', () => {
      const running = timers.has(ep.id);
      if (running) {
        stopTimer(ep.id);
        previewBtn.setAttribute('aria-pressed', 'false');
        previewBtn.textContent = '▶ Step 6s captions';
        return;
      }
      let activeIdx = 0;
      const highlight = (i) => beatNodes.forEach((n, idx) => n.classList.toggle('is-active', idx === i));
      highlight(0);
      previewBtn.setAttribute('aria-pressed', 'true');
      previewBtn.textContent = '⏸ Playing captions…';
      const handle = setInterval(() => {
        activeIdx += 1;
        if (activeIdx >= beatNodes.length) {
          stopTimer(ep.id);
          previewBtn.setAttribute('aria-pressed', 'false');
          previewBtn.textContent = '↻ Replay 6s captions';
          return;
        }
        highlight(activeIdx);
      }, 2000);
      timers.set(ep.id, handle);
    });

    const actions = doc.createElement('div');
    actions.className = 'so-actions';
    const primary = doc.createElement('a');
    primary.className = 'so-cta';
    primary.href = ep.playHref;
    primary.textContent = ep.playLabel;
    const secondary = doc.createElement('a');
    secondary.className = 'so-alt';
    secondary.href = ep.altHref;
    secondary.textContent = ep.altLabel;
    actions.append(primary, secondary);

    const details = doc.createElement('details');
    details.className = 'so-prompt-box';
    const summary = doc.createElement('summary');
    summary.textContent = 'Creator prompt (Veo 3.1 Lite 720p · 5 credits)';
    const promptText = doc.createElement('p');
    promptText.className = 'so-prompt-text';
    promptText.textContent = ep.veoPrompt;
    const copyBtn = doc.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'so-copy-btn';
    copyBtn.textContent = 'Copy prompt';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard?.writeText(ep.veoPrompt);
        copyBtn.textContent = 'Copied ✓';
      } catch {
        copyBtn.textContent = 'Select text above to copy';
      }
      setTimeout(() => {
        copyBtn.textContent = 'Copy prompt';
      }, 2200);
    });
    details.append(summary, promptText, copyBtn);

    card.append(head, h3, hook, beatList, actions, details);
    frag.append(card);
  }

  grid.replaceChildren(frag);
  return { stopAll: () => { for (const id of [...timers.keys()]) stopTimer(id); } };
}

if (typeof document !== 'undefined') {
  mountStoryOpenings(document.getElementById('storyOpenings'));
}
