// Zero-dependency Educator & Institutional Revenue Funnel:
// 1. Bell-to-bell Hour of AI / Emergency Sub Plan script switcher + 1-tap copy
// 2. 3-Tier Classroom ($9.99) -> Department/Co-op ($79) -> Whole-School P.O. ($249) quote builder
// 3. Client-side printable Vendor Quote & District IT Privacy Verification Sheet (zero PII stored)

import { copyText } from './clipboard.js';

export const CLASSFUL_BUNDLE_URL =
  'https://classful.com/product/ai-games-bundle-loophole-bot-neural-racing-2-printable-stem-lessons-for-grades-6-8/';

export const INSTITUTIONAL_TIERS = Object.freeze({
  classroom: {
    id: 'classroom',
    name: 'Single Teacher AI Games Bundle',
    price: 9.99,
    priceLabel: '$9.99',
    seats: '1 classroom teacher (up to 35 students per class)',
    delivery: 'Instant PDF download via Classful (20 printable pages + answer keys)',
    code: 'BL-CLS-1',
  },
  department: {
    id: 'department',
    name: 'Department & STEM Co-op License',
    price: 79,
    priceLabel: '$79',
    seats: 'Up to 5 teachers or homeschool co-op instructors',
    delivery: 'Shared printing & closed-LMS posting rights (Google Classroom, Canvas, Schoology) + invoice/P.O.',
    code: 'BL-DEPT-5',
  },
  school: {
    id: 'school',
    name: 'Whole-School Campus License',
    price: 249,
    priceLabel: '$249',
    seats: 'Unlimited educators at one school campus (Grades 5–12)',
    delivery: 'Campus-wide reproduction & closed-LMS rights, School P.O. / tax-exempt invoice, & priority setup help',
    code: 'BL-SCH-ALL',
  },
  custom: {
    id: 'custom',
    name: 'Custom Interactive Lab Build (Billy Loops Studio)',
    price: 1500,
    priceLabel: 'From $1,500',
    seats: 'Custom 60 FPS zero-dependency browser simulation or interactive explainer',
    delivery: 'Fixed-scope 5-day sprint · Self-contained embeddable HTML/Canvas/WebGL code',
    code: 'BL-STUDIO',
  },
});

export const SUB_PLAN_TRACKS = Object.freeze({
  '45m': {
    id: '45m',
    label: '45-Min Standard Period',
    summary: 'Zero-login Chromebook gameplay + paper route math + reward-rule redesign.',
    steps: [
      ['00–05 min · Hook on Board', 'Write on board: "Robot A scored 48 points. Robot B scored 39 points. Why did Robot A FAIL the mission?" Hand out page 1 of Lumi’s Warm-Up PDF.'],
      ['05–20 min · Guided Browser Lab (0 Logins)', 'Students open billyloops.com/games/loophole-bot/ on Chromebooks or iPads (no accounts or emails). Play the 3-step guided round, then test custom rules.'],
      ['20–35 min · Paper Verification & Sensor Test', 'Students trace the coin-farming loop math on paper, then test Neural Racing oval-vs-S-curve transfer at billyloops.com/games/neural-racing/.'],
      ['35–45 min · Exit Check & Debrief', 'Collect exit prompt: "Name one real-world app where optimizing clicks or points rewards the wrong behavior." Grade in 2 minutes with page 2 answer key.'],
    ],
  },
  '25m': {
    id: '25m',
    label: '25-Min Advisory / Short Period',
    summary: 'Fast bell-ringer warm-up + whole-class projector run + 1 exit question.',
    steps: [
      ['00–05 min · 2-Move Paper Puzzle', 'Pass out Lumi’s 2-Move Puzzle (1 page). Pairs calculate what one lap away from the coin and back earns (+10 coin − 2 steps = +8 per lap forever).'],
      ['05–17 min · Projector or Pair Play', 'Project billyloops.com/games/loophole-bot/ (or let pairs play). Have class vote before clicking each prediction choice.'],
      ['17–25 min · Fix the Rule & Exit Slip', 'Switch coin reward to one-time only, verify the 39-point winning flag route in 11 steps, and collect 2-sentence exit takeaway.'],
    ],
  },
  unplugged: {
    id: 'unplugged',
    label: '100% Unplugged (No Wi-Fi / Devices Off)',
    summary: 'Works completely on paper when school Wi-Fi is down or carts are booked.',
    steps: [
      ['00–08 min · Grid Rules Briefing', 'No computers needed. Read the 4-line Gold Rush grid rules aloud from the teacher script: Coin = +10, Flag = +40 (ends game), Each step = −1.'],
      ['08–25 min · Human "Bot" Tabletop Trace', 'Partner A acts as the greedy point-maximizing bot; Partner B logs score after 6, 12, and 18 moves on the worksheet grid and spots the infinite loop.'],
      ['25–40 min · Rule Patch Peer Test', 'Each pair writes one rule patch on paper and trades with another desk, trying to find a new loophole in the other team’s rule!'],
    ],
  },
});

export function sanitizeOrgName(input) {
  const cleaned = String(input || '')
    .replace(/[<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'Your School or STEM Co-op';
}

export function formatSubPlanScript(trackId = '45m') {
  const track = Object.hasOwn(SUB_PLAN_TRACKS, trackId) ? SUB_PLAN_TRACKS[trackId] : SUB_PLAN_TRACKS['45m'];
  const header = `BILLY LOOPS — ZERO-LOGIN AI LITERACY SUB PLAN (${track.label.toUpperCase()})`;
  const setup = 'IT / Setup: 0 student accounts · 0 installs · URL: https://billyloops.com/teachers/';
  const body = track.steps.map(([time, desc]) => `• ${time}\n  ${desc}`).join('\n\n');
  return [header, setup, '', body].join('\n');
}

export function buildSchoolQuoteData({ tierId = 'school', orgName = '', dateISO = '2026-12-27' } = {}) {
  const tier = Object.hasOwn(INSTITUTIONAL_TIERS, tierId) ? INSTITUTIONAL_TIERS[tierId] : INSTITUTIONAL_TIERS.school;
  const school = sanitizeOrgName(orgName);
  const compactDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateISO)) ? dateISO.replaceAll('-', '') : '20261227';
  const quoteRef = `${tier.code}-${compactDate}`;
  return {
    quoteRef,
    dateISO: /^\d{4}-\d{2}-\d{2}$/.test(String(dateISO)) ? dateISO : '2026-12-27',
    school,
    tierId: tier.id,
    tierName: tier.name,
    priceLabel: tier.priceLabel,
    seats: tier.seats,
    delivery: tier.delivery,
    vendor: 'Billy Loops Educational Studio (billyloops.com)',
    contactEmail: 'billy@billyloops.com',
  };
}

export function buildPoMailtoHref(quote) {
  const q = quote && quote.quoteRef ? quote : buildSchoolQuoteData({});
  const subject = `School PO / License Quote (${q.quoteRef}) — ${q.tierName}`;
  const body = [
    'Hi Billy,',
    '',
    `Please send an invoice / W-9 details for our school or co-op order:`,
    `- Quote Reference: ${q.quoteRef}`,
    `- Organization: ${q.school}`,
    `- License Tier: ${q.tierName} (${q.priceLabel})`,
    `- Coverage: ${q.seats}`,
    '',
    'Thank you!',
  ].join('\n');
  return `mailto:billy@billyloops.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function initDomFunnel() {
  if (typeof document === 'undefined') return;
  const by = (id) => document.getElementById(id);

  // 1. Sub-plan interactive pacing tabs & 1-tap script copy
  const tabBtns = [...document.querySelectorAll('[data-pacing-tab]')];
  const stepsHost = by('subPlanSteps');
  const summaryEl = by('subPlanSummary');
  const copyScriptBtn = by('copySubScriptBtn');
  const copyScriptStatus = by('copySubScriptStatus');
  let activeTrack = '45m';

  function renderSubTrack(trackId) {
    activeTrack = Object.hasOwn(SUB_PLAN_TRACKS, trackId) ? trackId : '45m';
    const track = SUB_PLAN_TRACKS[activeTrack];
    for (const btn of tabBtns) {
      const on = btn.dataset.pacingTab === activeTrack;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-active', on);
    }
    if (summaryEl) summaryEl.textContent = track.summary;
    if (stepsHost) {
      stepsHost.replaceChildren();
      for (const [time, desc] of track.steps) {
        const li = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = time;
        const p = document.createElement('p');
        p.textContent = desc;
        li.append(strong, p);
        stepsHost.append(li);
      }
    }
    if (copyScriptStatus) copyScriptStatus.textContent = '';
  }

  if (tabBtns.length && stepsHost) {
    for (const btn of tabBtns) {
      btn.addEventListener('click', () => renderSubTrack(btn.dataset.pacingTab));
    }
    renderSubTrack('45m');
  }

  if (copyScriptBtn) {
    copyScriptBtn.addEventListener('click', async () => {
      const text = formatSubPlanScript(activeTrack);
      const ok = await copyText(text);
      if (copyScriptStatus) {
        copyScriptStatus.textContent = ok
          ? 'Copied full substitute teacher script to clipboard.'
          : 'Copy unavailable—use Print Page to hand to your guest teacher.';
      }
    });
  }

  // 2. School P.O. & Printable Quote Sheet Builder
  const tierSelect = by('quoteTierSelect');
  const orgInput = by('quoteOrgInput');
  const printQuoteBtn = by('printQuoteBtn');
  const poMailLink = by('poMailLink');
  const todayISO = new Date().toISOString().slice(0, 10);

  function syncQuoteCard() {
    if (!tierSelect) return;
    const q = buildSchoolQuoteData({
      tierId: tierSelect.value,
      orgName: orgInput?.value || '',
      dateISO: todayISO,
    });
    if (by('qRefOut')) by('qRefOut').textContent = q.quoteRef;
    if (by('qDateOut')) by('qDateOut').textContent = q.dateISO;
    if (by('qSchoolOut')) by('qSchoolOut').textContent = q.school;
    if (by('qTierOut')) by('qTierOut').textContent = q.tierName;
    if (by('qSeatsOut')) by('qSeatsOut').textContent = q.seats;
    if (by('qDeliveryOut')) by('qDeliveryOut').textContent = q.delivery;
    if (by('qPriceOut')) by('qPriceOut').textContent = q.priceLabel;
    if (poMailLink) poMailLink.href = buildPoMailtoHref(q);
  }

  if (tierSelect) {
    tierSelect.addEventListener('change', syncQuoteCard);
    orgInput?.addEventListener('input', syncQuoteCard);
    for (const pickBtn of document.querySelectorAll('[data-pick-tier]')) {
      pickBtn.addEventListener('click', () => {
        tierSelect.value = pickBtn.dataset.pickTier;
        syncQuoteCard();
        by('poQuotePanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        orgInput?.focus();
      });
    }
    syncQuoteCard();
  }

  if (printQuoteBtn) {
    printQuoteBtn.addEventListener('click', () => {
      syncQuoteCard();
      window.print();
    });
  }
}

initDomFunnel();
