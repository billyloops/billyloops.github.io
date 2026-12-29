/**
 * Billy Loops Offline Verification Lab ("Can You Trust This Image?")
 * Pure ES module with 5 pre-run evidence cases (SynthID, Content Credentials / C2PA,
 * and Archive / Source checks). 100% static/offline — zero student uploads or live API calls.
 */

export const SIGNAL_GUIDE = [
  {
    id: 'synthid',
    name: 'SynthID Watermark',
    canProve: 'A positive result can flag material generated or edited with Google AI tools.',
    cannotProve: 'A missing signal cannot prove that a real camera captured the scene — other AI tools do not embed SynthID.',
  },
  {
    id: 'c2pa',
    name: 'Content Credentials (C2PA)',
    canProve: 'When present and valid, signed credentials describe camera origin and recorded edit history.',
    cannotProve: 'A true record of an image’s history still leaves its social-media caption, date claim, and context open to challenge.',
  },
  {
    id: 'archive',
    name: 'Archive & Primary Source',
    canProve: 'Shows when and where an image, full clip, or cited paper first appeared — and what it actually says.',
    cannotProve: 'Absence from one quick search does not prove a photo is fake; check multiple trusted archives.',
  },
];

export const VERIFY_CASES = [
  {
    id: 'authentic-false-caption',
    number: '01',
    kind: 'Authentic photo · False caption',
    title: '“Breaking: Tonight’s storm slams the pier”',
    postClaim: 'Viral post shares a dramatic pier wave photo claiming it was shot 20 minutes ago during tonight’s coastal storm.',
    exhibitBadge: 'SOCIAL POST · CLAIMED TONIGHT',
    exhibitCaption: 'Caption: “Pier flooding right now — stay indoors!”',
    exhibitPalette: ['#17365c', '#58b8e8', '#ff9f6e'],
    checks: {
      synthid: {
        status: 'none',
        label: 'No SynthID signal',
        detail: 'No Google AI watermark was detected in the pixel data.',
      },
      c2pa: {
        status: 'valid',
        label: 'Valid camera record (2019-09-04)',
        detail: 'Signed by a DSLR camera on September 4, 2019. Zero generative AI edits logged.',
      },
      archive: {
        status: 'mismatch',
        label: 'Published 7 years ago',
        detail: 'Exact frame matches a verified local news archive photo from a September 2019 storm.',
      },
    },
    question: 'Based on the checks, what does this evidence actually prove?',
    choices: [
      {
        id: 'authentic-misleading',
        text: 'The photo is genuine, but the post’s date and caption are false.',
        correct: true,
        feedback: 'Exactly right. Valid Content Credentials confirm a real camera took the picture — but comparing the 2019 archive date exposes the recycled caption.',
      },
      {
        id: 'must-be-true',
        text: 'Valid Content Credentials prove the storm is happening tonight.',
        correct: false,
        feedback: 'Watch that trap: a real image history never guarantees a reposted caption is honest. Always compare the capture/archive date with the claimed date.',
      },
      {
        id: 'ai-generated',
        text: 'It must be AI-generated because the post lied about the storm.',
        correct: false,
        feedback: 'A false post does not mean an AI image. Real photos are frequently recycled with misleading dates.',
      },
      {
        id: 'unresolved',
        text: 'Nothing can be concluded because SynthID returned no signal.',
        correct: false,
        feedback: 'Even without a SynthID match, the signed 2019 camera record and news archive resolve the date mismatch clearly.',
      },
    ],
    decisionSkill: 'Compare the archive date with the date claimed in the post.',
    depthNotes: {
      everyday: 'A real photo can still tell a false story. Check the date before sharing breaking-news pictures.',
      heavy: 'C2PA authenticates provenance (who captured/edited the asset), not the truth of surrounding social copy.',
      builder: 'Treat C2PA capture timestamps as cryptographic anchors against claim-date metadata rather than a standalone truth score.',
    },
  },
  {
    id: 'small-ai-edit',
    number: '02',
    kind: 'Small AI edit · Genuine base scene',
    title: '“Park Festival Sold Out — Buy $60 VIP Wristbands”',
    postClaim: 'A crisp daytime photo of the community park shows an overhead “SOLD OUT · VIP ONLY” banner above the entrance.',
    exhibitBadge: 'COMMUNITY PHOTO · BANNER REGION',
    exhibitCaption: 'Caption: “General entry full! Click link for VIP pass.”',
    exhibitPalette: ['#1c3e3a', '#78f6d5', '#ffd27a'],
    checks: {
      synthid: {
        status: 'flagged',
        label: 'SynthID detected (edited region)',
        detail: 'Pre-run check flags Google AI generative editing localized around the overhead banner pixels.',
      },
      c2pa: {
        status: 'edited',
        label: 'Camera original + 1 AI edit logged',
        detail: 'Manifest records an original smartphone capture followed by one generative-fill edit.',
      },
      archive: {
        status: 'mismatch',
        label: 'Original park photo has no banner',
        detail: 'City parks page shows the exact same crowd and trees with an open, free-admission walkway.',
      },
    },
    question: 'What is the strongest, most accurate conclusion here?',
    choices: [
      {
        id: 'compare-edit',
        text: 'One key detail was AI-edited onto a real photo — compare with the original to see why it matters.',
        correct: true,
        feedback: 'Spot on. Most pixels came from a real camera, yet changing just one sign flips the meaning into a ticket scam.',
      },
      {
        id: 'entirely-fake',
        text: 'The entire festival and park do not exist.',
        correct: false,
        feedback: 'Over-claiming weakens your check: the park and event are real, which is why comparing the original against the single edited object is essential.',
      },
      {
        id: 'minor-edit-ok',
        text: 'A small edit is harmless because 95% of the photo is real.',
        correct: false,
        feedback: 'Small targeted edits (prices, signs, dates, faces) often carry the highest real-world deception risk.',
      },
      {
        id: 'camera-means-safe',
        text: 'Because the manifest starts with a real phone capture, the banner is real.',
        correct: false,
        feedback: 'Read the full edit history, not just the first step — C2PA explicitly logged a generative edit after capture.',
      },
    ],
    decisionSkill: 'Compare the original with the edit. Identify the change and its relevance.',
    depthNotes: {
      everyday: 'A mostly real photo can hide one fake sign or label. Compare it with the official original before paying or sharing.',
      heavy: 'Partial inpainting preserves realistic lighting and crowds; inspect the edit manifest and the highest-stakes region.',
      builder: 'C2PA assertion chains separate capture from `c2pa.edited` / `digitalSourceType: trainedAlgorithmicMedia` actions—surface the diff, not a binary real/fake badge.',
    },
  },
  {
    id: 'missing-watermark',
    number: '03',
    kind: 'Missing watermark · Unresolved origin',
    title: '“Zero AI watermark found — 100% real camera shot!”',
    postClaim: 'A striking night-market street photo circulates with a screenshot bragging: “Passed watermark check — definitely real!”',
    exhibitBadge: 'NO WATERMARK · NO CREDENTIALS',
    exhibitCaption: 'Caption: “Checked it myself — zero AI watermark!”',
    exhibitPalette: ['#2b2248', '#c7b6ff', '#8adaff'],
    checks: {
      synthid: {
        status: 'none',
        label: 'No SynthID signal',
        detail: 'No Google AI watermark was detected in the file.',
      },
      c2pa: {
        status: 'none',
        label: 'No Content Credentials present',
        detail: 'Metadata is empty — either never signed or stripped during messaging compression.',
      },
      archive: {
        status: 'none',
        label: 'No verified source found',
        detail: 'No original photographer, raw archive, or corroborating angle appears in trusted records.',
      },
    },
    question: 'What does a “no watermark found” result actually prove?',
    choices: [
      {
        id: 'keep-unresolved',
        text: 'Keep the origin unresolved — another AI model or stripped file could still explain it.',
        correct: true,
        feedback: 'Crucial rule mastered. Absence of SynthID or C2PA never proves a camera took the photo; it only means this specific signal wasn’t found.',
      },
      {
        id: 'proven-camera',
        text: 'It proves a human photographer captured the scene with a real camera.',
        correct: false,
        feedback: 'That is the #1 verification misconception. Many open-weight and third-party AI generators do not embed SynthID, and social apps routinely strip metadata.',
      },
      {
        id: 'proven-ai',
        text: 'Missing Content Credentials prove the image is AI-generated.',
        correct: false,
        feedback: 'Most everyday phone photos and screenshots also lack C2PA credentials. Missing credentials mean “unknown,” not “guilty.”',
      },
      {
        id: 'trust-screenshot',
        text: 'Trust the poster’s screenshot because they ran a detector.',
        correct: false,
        feedback: 'A negative watermark check cannot certify authenticity, and a screenshot is easy to misinterpret.',
      },
    ],
    decisionSkill: 'Keep the origin unresolved. Another tool may have made the image.',
    depthNotes: {
      everyday: '“No watermark found” does NOT mean “100% real.” It just means we still don’t know who or what made it.',
      heavy: 'Watermarks are asymmetric signals: high precision on supported generators, zero negative proof across unwatermarked models or stripped re-encodes.',
      builder: 'Never map `!synthid && !c2pa` to `verified_human`; render an explicit `unverified / origin unknown` state in UI and policy checks.',
    },
  },
  {
    id: 'viral-video-context',
    number: '04',
    kind: 'Viral video excerpt · Missing context',
    title: '“6-second clip: Rescue robot completely fails demo!”',
    postClaim: 'A 6-second reposted clip shows a lab robot tipping over on a mat, captioned “Billion-dollar robot can’t even stand up.”',
    exhibitBadge: '6-SEC EXCERPT · RE-ENCODED CLIP',
    exhibitCaption: 'Caption: “Total collapse during live showcase!”',
    exhibitPalette: ['#172c47', '#8adaff', '#ff9480'],
    checks: {
      synthid: {
        status: 'none',
        label: 'No SynthID signal',
        detail: 'No Google AI video watermark found in the sampled frames.',
      },
      c2pa: {
        status: 'none',
        label: 'Credentials stripped on repost',
        detail: 'Short-form platform re-encoding removed any original camera manifest.',
      },
      archive: {
        status: 'mismatch',
        label: 'Full 4-min video shows stress test',
        detail: 'The full lab recording shows an engineer intentionally shoving the robot to test fall recovery — it stands back up 3 seconds later.',
      },
    },
    question: 'What verification step changes the meaning of this clip?',
    choices: [
      {
        id: 'find-full-footage',
        text: 'Locate the earlier and later footage — the short excerpt cut out the deliberate test and recovery.',
        correct: true,
        feedback: 'Exactly right. Even 100% real video can mislead when trimmed down to a dramatic 6-second slice.',
      },
      {
        id: 'call-deepfake',
        text: 'Label it a deepfake because Content Credentials are missing.',
        correct: false,
        feedback: 'Social video re-encoding removes credentials from ordinary real clips too. The distortion here is selective editing, not synthetic generation.',
      },
      {
        id: 'accept-caption',
        text: 'Accept the caption because the footage is real and unwatermarked.',
        correct: false,
        feedback: 'Real footage can still be wildly out of context when the seconds right before and after are cropped off.',
      },
      {
        id: 'zoom-pixels',
        text: 'Zoom in on individual pixels until you spot a glitch.',
        correct: false,
        feedback: 'Pixel inspection won’t reveal missing time context — checking the longer original recording solves it immediately.',
      },
    ],
    decisionSkill: 'Locate the earlier or later footage that changes the meaning.',
    depthNotes: {
      everyday: 'A real 6-second clip can still mislead if the important part happened 3 seconds before or after.',
      heavy: 'Cheapfakes (selective cropping and timing) bypass AI detectors completely because the frames are authentic.',
      builder: 'Media verification workflows must pair synthetic-origin checks with temporal/source provenance retrieval to catch out-of-context trims.',
    },
  },
  {
    id: 'fabricated-citation',
    number: '05',
    kind: 'Fabricated citation · Polished claim',
    title: '“Peer-reviewed proof: Urban trees cut summer noise by 82%”',
    postClaim: 'An AI-formatted study card cites “Journal of Coastal Ecology, 2025, Vol. 18, p. 412” to back a sweeping 82% claim.',
    exhibitBadge: 'TEXT CLAIM · IMPRESSIVE CITATION',
    exhibitCaption: 'Source line: “Journal of Coastal Ecology (2025), Vol. 18, p. 412”',
    exhibitPalette: ['#24223b', '#ffc991', '#78f6d5'],
    checks: {
      synthid: {
        status: 'na',
        label: 'Not applicable (plain text)',
        detail: 'Image/audio watermark tools cannot verify copied text citations.',
      },
      c2pa: {
        status: 'na',
        label: 'Not applicable (no media file)',
        detail: 'Plain text claims carry no C2PA image manifest.',
      },
      archive: {
        status: 'mismatch',
        label: 'Page 412 & claim do not exist',
        detail: 'The real journal’s 2025 Vol. 18 ends at page 310 and contains no urban-tree noise paper.',
      },
    },
    question: 'What is the right way to verify an impressive-looking AI citation?',
    choices: [
      {
        id: 'open-original',
        text: 'Open the original source itself and check whether that page and claim actually exist.',
        correct: true,
        feedback: 'Nailed it. Realistic formatting, real journal names, and exact page numbers can still be fabricated — opening the primary record catches it every time.',
      },
      {
        id: 'run-watermark',
        text: 'Run an image watermark scanner on a screenshot of the citation.',
        correct: false,
        feedback: 'Screenshotting text won’t tell you whether a scientific paper exists. You have to check the actual publication.',
      },
      {
        id: 'trust-journal-name',
        text: 'Trust the 82% figure because the journal name is real.',
        correct: false,
        feedback: 'Language models often blend real journal names with invented volume numbers, page ranges, or numbers.',
      },
      {
        id: 'ask-same-ai',
        text: 'Ask the same chatbot “Are you sure?” and accept its yes.',
        correct: false,
        feedback: 'A model can double down on a plausible-sounding hallucination unless you verify against the external source directly.',
      },
    ],
    decisionSkill: 'Open the original source. Find where it supports the claim, if it does.',
    depthNotes: {
      everyday: 'A fancy-looking footnote can still be made up. Always click or look up the real page before repeating a number.',
      heavy: 'Citation hallucinations frequently mix authentic journal titles with non-existent page numbers or mismatched statistics.',
      builder: 'Enforce retrieval-grounded citation binding (verify document ID + verbatim span match) rather than letting free-form decoding emit bibliographic strings.',
    },
  },
];

export function evaluateCaseAnswer(caseId, choiceId) {
  const item = VERIFY_CASES.find((c) => c.id === caseId);
  if (!item) return null;
  const choice = item.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  return {
    caseId: item.id,
    choiceId: choice.id,
    correct: Boolean(choice.correct),
    feedback: choice.feedback,
    decisionSkill: item.decisionSkill,
  };
}

export function getDepthExplanation(caseItem, depth = 'curious') {
  const map = { curious: 'everyday', everyday: 'everyday', power: 'heavy', heavy: 'heavy', builder: 'builder' };
  const key = map[String(depth || '').toLowerCase()] || 'everyday';
  return caseItem?.depthNotes?.[key] || caseItem?.depthNotes?.everyday || '';
}
