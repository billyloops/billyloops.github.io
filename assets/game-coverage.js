// The public listings and the reporting service are independent. Compare routes,
// never play totals: a game with zero opt-ins can be fully instrumented.
import { ORIGIN, MISSION_PATHS, LAB_PATHS } from './routes.js';

export const gamePaths = {
  ...MISSION_PATHS,
  latent: '/games/latent-odyssey/', redTeam: '/red-team/',
  labmoney: '/ai-news-lab/challenge/', labdetective: '/ai-news-lab/detective/',
  labagent: '/ai-news-lab/agent/',
  guide: MISSION_PATHS.racing, bot: MISSION_PATHS.loophole,
  agentLab: '/agent-lab/', arena: '/arena/', echoTide: '/games/echo-tide/',
  alignment: '/games/alignment-protocol/', xray: '/prompt-xray/',
  wingman: '/games/wingman/', prompt: '/games/fix-the-prompt/',
  news: '/play-the-news/', photo: '/real-or-ai/', claim: '/hallucination-hunter/',
  scam: '/spot-the-scam/', weekly: '/weekly/', trail: '/', bounce: '/',
  rooftop: '/creator-studio/run/', studioPizza: '/creator-studio/pizza/',
  studioStar: '/creator-studio/', studioReef: '/creator-studio/',
};

// Reviewed exceptions. Family voting is deliberately tracker-free. Passport
// badges, practice and open-ended lab visits are not separate game starts.
const otherPages = new Set([
  '/ai-news-lab/', // Episode selection and local passport only.
  '/reasoning-tree/', // Interactive visualizer with no scored play or finish.
  '/vision-lab/', // Interactive multimodal visualizer; pending optional Worker roster update.
  '/games/diffusion-forge/', // Interactive 3D diffusion sandbox; pending optional Worker roster update.
  '/compute-lab/', // Interactive AI hardware visualizer; pending optional Worker roster update.
  '/games/world-pulse/', // Interactive 3D world-model simulator; pending optional Worker roster update.
  '/party-prompt/', // Pass-and-play semantic drift party game; pending optional Worker roster update.
  '/lora-studio/', // Interactive LoRA & fine-tuning visualizer; pending optional Worker roster update.
  '/showcase/', // Unified 32-sprint AI universe showcase directory (27 flagship experiences).
  '/games/moe-router/', // Interactive 3D Sparse Mixture-of-Experts router; pending optional Worker roster update.
  '/voice-lab/', // Interactive Voice & Deepfake Forensics Lab & local Safe-Word Card; zero-tracking family safety tool.
  '/rlhf-studio/', // Interactive RLHF & Constitutional AI Alignment Studio; pending optional Worker roster update.
  '/games/attention-galaxy/', // Interactive 3D Transformer Self-Attention & RoPE Spiral game; pending optional Worker roster update.
  '/energy-lab/', // Interactive AI Economics, Token Energy & Local GPU Breakeven calculator.
  '/mcp-arcade/', // Interactive Model Context Protocol (MCP) & Least-Privilege Tool-Use sandbox.
  '/games/pip-makes-a-friend/', // Local-only workshop saves. No analytics events.
  '/games/robo-kitchen/', // Interactive 3D Vision-Language-Action (VLA) robotics simulator; pending optional Worker roster update.
  '/protein-lab/', // Interactive AI Protein Folding & Drug Docking discovery lab.
  '/context-lab/', // Interactive Context Window, Needle-in-a-Haystack & Compaction lab.
  '/verify-lab/', // Offline SynthID & Content Credentials (C2PA) verification lab; zero student uploads or tracking.
  '/bias-lab/', // Offline Green/Blue Mat shortcut & bias classroom lab; zero student uploads or tracking.
  '/token-lab/', // Offline BPE Tokenizer & Letter-Blind Lab; zero student uploads or tracking.
  '/search-lab/', // Offline AI Memory vs. Live Search Lab; zero student uploads or tracking.
  '/temp-lab/', // Offline Temperature & Top-P Chaos Dial sampling lab; zero student uploads or tracking.
  '/podcast/', // Daily Billy & Kaia AI News Podcast player (non-game audio briefing).
  '/passport/vega/', // Local design activity. Room choices stay on this device.
  '/passport/lumi/', // Local passport craft. No separate game or artwork tracking.
  '/family/mission/', // Cooperative robot builds stay in this browser.
  '/game-night/weekly/', '/passport/', '/practice/', '/labs/', ...Object.values(LAB_PATHS),
  '/games/', '/missions/', '/game-night/', '/family/', '/parents/', '/page-privacy/',
  '/creator-studio/trailer.html', '/creator-studio/studio.html', '/play-the-news/dashboard/',
]);

// Data-only snapshot for readers outside this site. Keep the unreviewed
// route check and registered ID check independent in each consumer.
export function coverageManifest() {
  return {
    version: 1,
    games: Object.fromEntries(Object.keys(gamePaths).sort().map(id => [id, gamePaths[id]])),
    exceptions: [...otherPages].sort(),
  };
}

export function reviewPaths(paths, ids, {games = gamePaths, exceptions = otherPages} = {}) {
  const registered = new Set(ids);
  const known = new Set(Object.values(games));
  const review = new Set();
  for (const [id, path] of Object.entries(games)) {
    if (!registered.has(id)) review.add(path);
  }
  for (const path of paths) {
    if (known.has(path) || exceptions.has(path)) continue;
    if (/^\/(briefing|teachers|pulse|assets)\//.test(path)) continue;
    review.add(path);
  }
  return [...review].sort();
}

// Accept only local page paths. Never fetch a URL extracted from page content
// or include query parameters, fragments or arbitrary HTML in a warning.
export function listedPaths(source, page) {
  const paths = new Set();
  const links = page === '/sitemap.xml'
    ? /<loc>\s*([^<\s]+)\s*<\/loc>/gi
    : /<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi;
  for (const [, href] of source.matchAll(links)) {
    let url;
    try { url = new URL(href, ORIGIN + page); } catch { continue; }
    if (url.origin !== ORIGIN) continue;
    const path = url.pathname.replace(/\/index\.html$/, '/');
    if (!/^\/(?:[\w-]+\/)*(?:[\w-]+(?:\.html)?)?$/.test(path)) continue;
    paths.add(path.endsWith('/') || path.endsWith('.html') ? path : path + '/');
  }
  return paths;
}

export const listings = ['/', '/games/', '/sitemap.xml'];

// A reader can outlive many site releases. Only the explicitly reviewed paths
// may be skipped. A new mode sharing an old route still needs its own reader ID.
// A moved or removed game needs a coordinated reader update.
const manifestPath = '/assets/game-coverage.json';
function validatedRules(source) {
  if (source.length > 65536) throw Error();
  const data = JSON.parse(source);
  if (data?.version !== 1 || !data.games || typeof data.games !== 'object' ||
      Array.isArray(data.games) || !Array.isArray(data.exceptions)) throw Error();
  const {games, exceptions} = data;
  const validPath = path => typeof path === 'string' && path.length <= 256 &&
    /^\/(?:[\w-]+\/)*(?:[\w-]+\.html)?$/.test(path);
  const registered = new Set(Object.values(games));
  const reviewed = new Set(exceptions);
  if (!Object.entries(gamePaths).every(([id, path]) => Object.hasOwn(games,id) && games[id] === path) ||
      !Object.keys(games).every(id => /^[a-zA-Z][a-zA-Z0-9]{0,39}$/.test(id)) ||
      ![...registered].every(validPath) || reviewed.size !== exceptions.length ||
      exceptions.some(path => !validPath(path) || registered.has(path))) throw Error();
  return {games, exceptions:reviewed};
}

async function checkListings(ids, request, pages) {
  const paths = new Set();
  const unavailable = [];
  let rules;
  await Promise.all(pages.map(async page => {
    try {
      const response = await request(ORIGIN + page, {
        credentials:'omit', redirect:'error', referrerPolicy:'no-referrer', cache:'no-store',
        signal:AbortSignal.timeout(3000),
      });
      if (!response.ok) throw Error();
      const source = await response.text();
      if (page === manifestPath) {
        rules = validatedRules(source);
        return;
      }
      const found = listedPaths(source, page);
      if (!found.size) throw Error();
      for (const path of found) paths.add(path);
    } catch {
      // An unavailable manifest falls back to this build's reviewed routes.
      // No coverage failure can suppress an otherwise valid game report.
      unavailable.push(page);
    }
  }));
  return {review:reviewPaths(paths, ids, rules), unavailable:unavailable.sort()};
}

export function checkPublishedGames(ids, request = fetch) {
  return checkListings(ids, request, listings);
}

export function checkWeeklyGames(ids, request = fetch) {
  return checkListings(ids, request, [...listings, manifestPath]);
}
