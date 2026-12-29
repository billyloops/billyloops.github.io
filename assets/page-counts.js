// This module does not identify a visitor, start a session or read play history.
// Stable page codes are shared by the collector and private classroom report.
export const guides = [
  ['check-ai-summaries', 'summary', 'Check AI summaries'],
  ['photo-fact-checking', 'fact', 'Photo fact-checking'],
  ['poll-percentages', 'poll', 'Poll percentages'],
  ['test-ai-captions', 'captions', 'Test AI captions'],
  ['ai-prompt-privacy', 'promptprivacy', 'Prompt privacy'],
  ['ai-voice-scams', 'voicescams', 'AI voice scams'],
  ['check-ai-citations', 'citations', 'Check AI citations'],
  ['write-clear-ai-prompts', 'writing', 'Write clear AI prompts'],
  ['recommendation-algorithms', 'feeds', 'Recommendation algorithms'],
  ['training-data-shortcuts', 'training', 'Training data shortcuts'],
  ['ai-reward-loopholes', 'rewards', 'AI reward loopholes'],
  ['ai-accuracy-and-errors', 'accuracy', 'AI accuracy and errors'],
];
export const paths = new Map([
  ['/', 'home'],
  ['/agent-lab/', 'agentlab'],
  ['/ai-news-lab/', 'newslab'],
  ['/ai-news-lab/challenge/', 'labmoney'],
  ['/ai-news-lab/detective/', 'labdetective'],
  ['/ai-news-lab/agent/', 'labagent'],
  ['/arena/', 'arena'],
  ['/briefing/', 'briefing'],
  ['/creator-studio/', 'creator'],
  ['/game-night/', 'night'],
  ['/games/', 'games'],
  ['/games/alignment-protocol/', 'alignment'],
  ['/games/echo-tide/', 'echotide'],
  ['/games/fix-the-prompt/', 'prompt'],
  ['/games/latent-odyssey/', 'latent'],
  ['/games/loophole-bot/', 'bot'],
  ['/games/neural-racing/', 'racing'],
  ['/games/wingman/', 'wingman'],
  ['/hallucination-hunter/', 'hunter'],
  ['/labs/', 'labs'],
  ['/labs/how-llms-think/', 'labllm'],
  ['/labs/lidar-neuroevolution/', 'labevolve'],
  ['/labs/lidar-room-mapping/', 'labslam'],
  ['/labs/robotic-arm-ik/', 'labarm'],
  ['/labs/swarm-playground/', 'labswarm'],
  ['/missions/', 'missions'],
  ['/missions/ai-playground/', 'playground'],
  ['/missions/blind-mountain/', 'mountain'],
  ['/missions/fool-the-hand/', 'hand'],
  ['/missions/forger-vs-detective/', 'forger'],
  ['/missions/human-vs-ai/', 'duel'],
  ['/missions/pixel-sabotage/', 'pixel'],
  ['/missions/sketch-sense/', 'sketch'],
  ['/missions/static-sculptor/', 'sculptor'],
  ['/missions/teach-billy-to-walk/', 'walk'],
  ['/missions/vector-compass/', 'compass'],
  ['/passport/', 'passport'],
  ['/play-the-news/', 'news'],
  ['/practice/', 'practice'],
  ['/prompt-xray/', 'promptxray'],
  ['/pulse/', 'pulse'],
  ['/real-or-ai/', 'photo'],
  ['/reasoning-tree/', 'reasoning'],
  ['/spot-the-scam/', 'scam'],
  ['/teachers/', 'teachers'],
  ...guides.map(([slug,code]) => ['/teachers/'+slug+'/', code]),
  ['/vision-lab/', 'visionlab'],
  ['/weekly/', 'weekly'],
]);
const hosts = {
  internal:['billyloops.com'],
  google:['google.com','google.co.uk','google.ca','google.com.au','google.de','google.fr','google.co.in','google.co.jp'],
  bing:['bing.com'],
  search:['duckduckgo.com','search.yahoo.com','ecosia.org','search.brave.com','startpage.com'],
  chatgpt:['chatgpt.com','chat.openai.com'],
  ai:['claude.ai','perplexity.ai','copilot.microsoft.com','gemini.google.com','grok.com'],
  facebook:['facebook.com','fb.com','fb.me'],
  reddit:['reddit.com','redd.it'], youtube:['youtube.com','youtu.be'],
  x:['x.com','twitter.com','t.co'],
  social:['linkedin.com','lnkd.in','instagram.com','threads.net','threads.com','bsky.app','tiktok.com','pinterest.com'],
};
export const sources = [...Object.keys(hosts),'direct','other'];
export function source(ref) {
  if (!ref) return 'direct';
  try {
    const {hostname,protocol} = new URL(ref);
    if (!['http:','https:'].includes(protocol)) return 'direct';
    // More specific services such as Gemini take priority over Google.
    let result = 'other', length = 0;
    for (const [key,domains] of Object.entries(hosts)) {
      for (const domain of domains) {
        if (domain.length > length && (hostname === domain || hostname.endsWith('.'+domain))) {
          result = key;
          length = domain.length;
        }
      }
    }
    return result;
  } catch { return 'direct'; }
}

export const choice = 'billyloops.pages.disabled.v1';
export function pauseReason(env) {
  try {
    if (env.navigator.globalPrivacyControl === true ||
        [env.navigator.doNotTrack,env.doNotTrack].some(v=>/^(1|yes)$/i.test(v))) return 'signal';
    const pref = env.localStorage.getItem('billyloops.activity.preference.v1');
    // Explicit local-only, off and unrecognized settings all take precedence.
    if (pref !== null && pref !== 'https://billyloops-counts.billy-loops.workers.dev/event') return 'local';
    if (env.localStorage.getItem(choice) !== null) return 'optout';
    return '';
  } catch { return 'storage'; }
}
export function countPage(env) {
  try {
    const {origin,pathname,search} = env.location;
    if (origin !== 'https://billyloops.com' || env.top !== env || env.navigator.webdriver ||
        env.document.visibilityState !== 'visible' || env.document.prerendering) return;
    const params = new URLSearchParams(search);
    if (['preview','mode','print','edition','test'].some(key=>params.has(key))) return;
    const path = pathname.replace(/\/index\.html$/, '/');
    // Keep dates and article identifiers out of the counter.
    const page = /^\/briefing\/archive\/(?:\d{4}-\d{2}-\d{2}\/)?$/.test(path) ? 'briefing' : paths.get(path);
    if (page === 'creator' && env.location.hash.startsWith('#play=')) return;
    if (!page || pauseReason(env)) return;
    return env.fetch('https://billyloops-page-counts.billy-loops.workers.dev/view', {
      method:'POST',body:page+'/'+source(env.document.referrer),
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true
    }).catch(()=>{});
  } catch { /* The site remains usable if analytics is unavailable. */ }
}
