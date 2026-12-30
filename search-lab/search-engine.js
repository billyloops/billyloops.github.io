/**
 * Billy Loops AI Memory vs. Live Search Lab ("Why Did the Chatbot Make Up Yesterday's Score?")
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 * 100% static/offline, pre-run documented comparison cases — zero student uploads or live API calls.
 */

export const SEARCH_CASES = [
  {
    id: 'last-night-score',
    number: '01',
    kind: 'Post-cutoff event · Live score',
    prompt: '“Who won last night’s Oakridge vs. Pinecrest tournament final, and what was the score?”',
    cutoffNote: 'Model weights frozen 8 months before the game',
    memoryMode: {
      toneConfidence: '96% smooth confidence',
      answer: '“Oakridge defeated Pinecrest 74–68 behind a strong fourth-quarter comeback.”',
      status: 'wrong',
      verdictTag: 'Confident guess · Invented score',
      why: 'The model never saw last night’s game — it blended old team names with a typical basketball score.',
    },
    searchMode: {
      toneConfidence: 'Grounded in dated box score',
      answer: '“Pinecrest won 61–58 in overtime (final posted Dec 28 at 9:42 PM).”',
      sourceTitle: 'Official District Athletics Box Score · Updated Dec 28',
      sourceSnippet: 'Final (OT): Pinecrest 61, Oakridge 58. Game-winning three-pointer with 4.2 seconds left.',
      status: 'verified',
      verdictTag: 'Verified against primary record',
    },
    question: 'Why did Memory Only sound 96% sure even though it picked the wrong winner and wrong score?',
    choices: [
      {
        id: 'frozen-cutoff',
        text: 'Memory Only predicts fluent, plausible-sounding text from old training data — it cannot see events after its cutoff without live search.',
        correct: true,
        feedback: 'Exactly right! Confidence in tone is NOT accuracy. Anything that happened recently requires live retrieval and a dated primary source.',
      },
      {
        id: 'lying-on-purpose',
        text: 'The chatbot watched the game and decided to joke about the score.',
        correct: false,
        feedback: 'A frozen language model has zero live web connection unless a search tool is turned on — it is predicting likely words, not joking.',
      },
      {
        id: 'always-trust-high-confidence',
        text: 'A 96% confident answer means the box score is probably wrong.',
        correct: false,
        feedback: 'Never let polished wording outrank a dated primary source. Smooth tone can accompany a 100% fabricated statistic.',
      },
    ],
    depthNotes: {
      curious: 'An AI without search is like taking a pop quiz using last year’s textbook — it can write smoothly, but it cannot know what happened last night.',
      power: 'Always turn on web grounding or check the primary link for sports, news, prices, weather, or any event after the model’s knowledge cutoff.',
      builder: 'Parametric memory encodes static training distributions; attach tool-mediated retrieval (RAG/search) with explicit timestamp verification for time-sensitive queries.',
    },
  },
  {
    id: 'local-early-release',
    number: '02',
    kind: 'Local changing schedule · High stakes',
    prompt: '“What time is early release this Friday at Westside Middle School?”',
    cutoffNote: 'Local bell schedules change every semester and aren’t memorized reliably',
    memoryMode: {
      toneConfidence: '94% smooth confidence',
      answer: '“Westside Middle School dismisses at 1:30 PM on early-release Fridays.”',
      status: 'wrong',
      verdictTag: 'Generic average · 75 minutes late!',
      why: 'The model guessed a common US middle-school dismissal time instead of checking this district’s updated calendar.',
    },
    searchMode: {
      toneConfidence: 'Grounded in district notice',
      answer: '“Early release this Friday is 12:15 PM (buses depart at 12:25 PM).”',
      sourceTitle: 'Westside District Calendar Notice · Updated 2 days ago',
      sourceSnippet: 'Friday Half-Day Reminder: All middle-school campuses dismiss at 12:15 PM due to afternoon teacher training.',
      status: 'verified',
      verdictTag: 'Verified against official calendar',
    },
    question: 'What is the safest habit whenever you ask AI about local hours, flights, or school schedules?',
    choices: [
      {
        id: 'open-official-calendar',
        text: 'Use Grounded Search AND click the official school/district link to confirm the exact date and time.',
        correct: true,
        feedback: 'Spot on! Showing up 75 minutes late to pickup is a classic real-world cost of trusting ungrounded AI memory for local schedules.',
      },
      {
        id: 'ask-twice-memory',
        text: 'Ask Memory Only a second time — if it repeats 1:30 PM, it must be right.',
        correct: false,
        feedback: 'Repeating a fluent guess from the same frozen memory just confirms the same guess, not the real school schedule.',
      },
      {
        id: 'average-two-bots',
        text: 'Ask two chatbots without search and split the difference.',
        correct: false,
        feedback: 'Averaging two guesses still misses the real 12:15 PM notice — one 5-second click on the official calendar beats ten guesses.',
      },
    ],
    depthNotes: {
      curious: 'Chatbots often guess “normal” hours for local schools, clinics, and stores — always click the real official page before getting in the car.',
      power: 'Local, hyper-specific facts sit in the long tail of training data where parametric hallucination rates spike dramatically.',
      builder: 'Long-tail entity attributes have low training frequency and high temporal drift; require domain-allowlisted retrieval and render direct source links in UI.',
    },
  },
  {
    id: 'updated-safety-recall',
    number: '03',
    kind: 'Fresh update · Deprecated instructions',
    prompt: '“Does the new CLI v4 still use --legacy-sync, or did that flag change?”',
    cutoffNote: 'v4 shipped last month and replaced the old v2 flag',
    memoryMode: {
      toneConfidence: '97% smooth confidence',
      answer: '“Yes, run tool --legacy-sync --fast to sync your workspace.”',
      status: 'wrong',
      verdictTag: 'Stale 2024 flag · Fails on v4',
      why: 'Training data contained thousands of old v2 tutorials using --legacy-sync, so memory confidently recommends a removed flag.',
    },
    searchMode: {
      toneConfidence: 'Grounded in v4 release docs',
      answer: '“--legacy-sync was removed in v4.0. Use --sync-mode=incremental instead.”',
      sourceTitle: 'Official CLI v4.0 Migration Guide · Published Nov 2026',
      sourceSnippet: 'Breaking Change: Removed --legacy-sync. Replace with --sync-mode=incremental for deterministic state updates.',
      status: 'verified',
      verdictTag: 'Verified against current docs',
    },
    question: 'Why do coding and tech questions often break when run in Memory Only mode?',
    choices: [
      {
        id: 'old-docs-outnumber-new',
        text: 'Older tutorials dominate frozen training data, so Memory Only confidently outputs deprecated flags unless grounded in current docs.',
        correct: true,
        feedback: 'Nailed it! Even if v4 existed barely before cutoff, thousands of older v2 blog posts drown it out until live docs retrieval anchors the answer.',
      },
      {
        id: 'models-hate-flags',
        text: 'Language models cannot read command-line flags with hyphens.',
        correct: false,
        feedback: 'Models handle flags easily — the issue is version drift between old training examples and today’s live documentation.',
      },
      {
        id: 'confidence-proves-v4',
        text: '97% confidence proves the flag still works in v4.',
        correct: false,
        feedback: 'High confidence simply means the old v2 syntax appeared very frequently in training data — not that it works today.',
      },
    ],
    depthNotes: {
      curious: 'Software and rules update fast — an AI relying on old memory can hand you yesterday’s instructions with total confidence.',
      power: 'Pair coding prompts with live documentation search (or paste the current release notes directly) to prevent deprecated API hallucinations.',
      builder: 'Frequency bias favors legacy major versions in pre-training corpora; inject version-pinned doc chunks via RAG or MCP doc servers before code generation.',
    },
  },
  {
    id: 'timeless-science-rule',
    number: '04',
    kind: 'Stable foundational fact · Nuance check',
    prompt: '“At standard sea-level pressure (1 atm), at what temperature does pure water boil?”',
    cutoffNote: 'Fundamental physical constant — unchanged since pre-training',
    memoryMode: {
      toneConfidence: '99% accurate memory',
      answer: '“Pure water boils at 100°C (212°F) at standard sea-level pressure (1 atm).”',
      status: 'verified',
      verdictTag: 'Accurate · Stable foundational fact',
      why: 'Well-established science constants appear consistently across textbooks and do not go stale overnight.',
    },
    searchMode: {
      toneConfidence: 'Confirmed by physics reference',
      answer: '“100°C (212°F) at 1 atm — note that boiling point drops at higher altitudes (e.g., ~95°C in Denver).”',
      sourceTitle: 'NIST Standard Reference Chemistry Data',
      sourceSnippet: 'Normal boiling point of H2O at 101.325 kPa (1 atm): 100.0 °C (212.0 °F). Decreases with lower atmospheric pressure.',
      status: 'verified',
      verdictTag: 'Matches memory + adds altitude edge case',
    },
    question: 'What does Case 04 teach about when Memory Only works vs. when Live Search is essential?',
    choices: [
      {
        id: 'stable-vs-changing',
        text: 'Memory Only handles stable, timeless fundamentals well — but you must switch to Grounded Search for recent, local, or fast-changing facts.',
        correct: true,
        feedback: 'Mastery unlocked! Smart AI users don’t blindly trust OR blindly reject AI — they match the tool (Memory vs. Grounded Search) to whether the fact can change.',
      },
      {
        id: 'memory-always-wrong',
        text: 'Memory Only is always wrong about every topic, including basic science.',
        correct: false,
        feedback: 'Memory Only excels at timeless concepts, explanations, and brainstorming — it fails specifically on fresh, local, obscure, or fast-changing details.',
      },
      {
        id: 'search-never-needed',
        text: 'Because Memory Only got water’s boiling point right, you never need Live Search.',
        correct: false,
        feedback: 'Getting a timeless constant right tells you nothing about last night’s score or Friday’s school bell schedule!',
      },
    ],
    depthNotes: {
      curious: 'Use AI memory for timeless explanations and brainstorming; use live search + real links whenever dates, prices, scores, or local rules matter.',
      power: 'Match verification effort to volatility and stakes: stable textbook concepts rarely drift, whereas live schedules, APIs, and news drift constantly.',
      builder: 'Route queries by volatility: serve low-latency parametric completions for stable conceptual tasks and enforce grounded retrieval + citation verification on mutable facts.',
    },
  },
];

export function evaluateSearchCase(caseId, choiceId) {
  const item = SEARCH_CASES.find((c) => c.id === caseId);
  if (!item) return null;
  const choice = item.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  return {
    caseId: item.id,
    choiceId: choice.id,
    correct: Boolean(choice.correct),
    feedback: choice.feedback,
  };
}

export function getSearchDepthNote(caseItem, depth = 'curious') {
  const key = depth === 'power' || depth === 'builder' ? depth : 'curious';
  return caseItem?.depthNotes?.[key] || caseItem?.depthNotes?.curious || '';
}
