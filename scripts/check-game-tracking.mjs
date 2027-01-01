import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MISSION_PATHS } from '../assets/routes.js';
import { games, shareableCode } from '../assets/engagement-schema.js';
import { coverageManifest, gamePaths, listedPaths, listings, reviewPaths } from '../assets/game-coverage.js';
import { games as dashboardGames } from '../play-the-news/dashboard/games.js';

// These modes use shared controllers instead of per-game main.js modules.
// New standalone games must demonstrate all three hooks by default.
const adapters = {
  labmoney:'play.js', labdetective:'game.js', labagent:'game.js',
  ...Object.fromEntries(Object.keys(MISSION_PATHS).map(id=>[id,'mission-standalone.js'])),
  racing:'guide.js', guide:'guide.js', loophole:'guide.js', bot:'guide.js', prompt:'room.js',
  photo:'learn.js', claim:'learn.js', scam:'learn.js', news:'play-the-news.js',
  weekly:'play.js', trail:'assets/main.js', bounce:'assets/main.js', rooftop:'play.min.js',
  studioStar:'noteChallenge(', studioReef:'noteChallenge(', studioPizza:'noteChallenge(',
};

const root = fileURLToPath(new URL('../', import.meta.url));
const html = path => path.endsWith('/') ? path+'index.html' : path;
const read = file => readFileSync(file, 'utf8');

function* siteFiles(dir) {
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    if (entry.name.startsWith('.') || ['vendor','node_modules','tests','scripts'].includes(entry.name)) continue;
    const file = join(dir, entry.name);
    if (entry.isDirectory()) yield* siteFiles(file);
    else if (entry.isFile() && /\.(html|js|mjs)$/.test(file)) yield file;
  }
}

// Also inspect unpublished routes and code. The live catalog alone cannot
// catch a new game with no incoming links or an unregistered event spelling.
export function auditTracking(dir = root) {
  const warnings = new Set();
  const paths = new Set();
  for (const page of listings) {
    const links = listedPaths(read(join(dir,html(page))), page);
    if (!links.size) warnings.add('No links found in '+page);
    for (const path of links) paths.add(path);
  }

  for (const file of siteFiles(dir)) {
    const path = '/'+relative(dir,file).split(sep).join('/');
    const source = read(file);
    if (path.endsWith('.html')) paths.add(path.replace(/\/index\.html$/, '/'));
    for (const [, id] of source.matchAll(/\b(?:watchGame|gameView|noteGame)(?:\?\.)?\(\s*['"](\w+)['"]/g)) {
      if (!Object.hasOwn(games,id)) warnings.add(path+' uses unknown game ID '+id);
    }
  }

  for (const path of reviewPaths(paths,Object.keys(games))) warnings.add('Review game tracking for '+path);
  for (const id of Object.keys(games)) {
    if (!gamePaths[id]) warnings.add(id+' needs a game path');
    if (games[id] !== dashboardGames[id]) warnings.add(id+' is missing or mislabeled in the dashboard');
    for (const width of ['compact','wide']) {
      const prefix = width+'/'+(id === 'news' ? 'news' : 'games/'+id);
      for (const step of ['view','seenstart','seenfinish','start','finish','return']) {
        if (!shareableCode(prefix+'/'+step)) warnings.add('Collector does not recognize '+prefix+'/'+step);
      }
    }
  }

  // Standalone controllers bind their controls directly. Shared missions,
  // daily challenges and Creator Studio use their own tested adapters.
  for (const [id, path] of Object.entries(gamePaths)) {
    const index = join(dir, html(path));
    if (!existsSync(index)) {
      warnings.add('Missing game page '+path);
      continue;
    }
    const page = read(index);
    if (!/<button\b[^>]*\bdata-play-stats\b[^>]*>\s*Play stats\s+(?:&amp;|and|&)\s+privacy\s*<\/button>/i.test(page)) {
      warnings.add(path+' is missing the Play stats & privacy button');
    }
    if (Object.hasOwn(adapters,id)) {
      if (!page.includes(adapters[id])) warnings.add(path+' needs its '+id+' controller');
      if (path.startsWith('/missions/') && !page.includes('data-mission-page="'+id+'"')) {
        warnings.add(path+' does not identify mission '+id);
      }
      continue;
    }
    const main = join(dir, path, 'main.js');
    const direct = /\bsrc=["'](?:\.\/)?main\.js[?"']/.test(page);
    const guarded = /<script type=["']module["']>[^<]*?import\(["']\.\/main\.js[?"']/.test(page);
    if (!existsSync(main) || !(direct || guarded)) {
      warnings.add(path+' is missing its main.js controller');
      continue;
    }
    const script = read(main).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
    const events = [...script.matchAll(/\b(watchGame|gameView|noteGame)\(\s*['"](\w+)['"]\s*,?\s*['"]?(\w*)/g)]
      .filter(match=>match[2]===id).map(match=>match[1]==='noteGame' ? match[3] : 'view');
    for (const event of ['view','start','finish']) {
      if (!events.includes(event)) warnings.add(path+' is missing '+id+' '+event+' tracking');
    }
  }
  return [...warnings].sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const warnings = auditTracking();
  const manifest = join(root, 'assets/game-coverage.json');
  const expected = JSON.stringify(coverageManifest(), null, 2) + '\n';
  if (!warnings.length && process.argv[2] === '--write-manifest') writeFileSync(manifest, expected);
  if (!existsSync(manifest) || read(manifest).replaceAll('\r\n','\n') !== expected) {
    warnings.push('Refresh assets/game-coverage.json with node scripts/check-game-tracking.mjs --write-manifest');
  }
  console.log(JSON.stringify({gameCount:Object.keys(games).length, warnings}));
  if (warnings.length) process.exitCode = 1;
}
