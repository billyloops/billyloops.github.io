import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { games } from '../assets/engagement-schema.js';
import { checkPublishedGames, checkWeeklyGames, coverageManifest, gamePaths, listedPaths, reviewPaths } from '../assets/game-coverage.js';
import { auditTracking } from '../scripts/check-game-tracking.mjs';

const ids = Object.keys(games);
test('all published game and mission routes, modes and collector IDs agree', () => {
  assert.deepEqual(Object.keys(gamePaths).sort(), [...ids].sort());
  assert.deepEqual(auditTracking(), []);
});

test('published coverage data matches all game paths and only the explicit exceptions', () => {
  const snapshot = JSON.parse(readFileSync(new URL('../assets/game-coverage.json',import.meta.url),'utf8'));
  assert.deepEqual(snapshot,coverageManifest());
  assert.equal(snapshot.version,1);
  assert.deepEqual(snapshot.games,gamePaths);
  assert.deepEqual(Object.keys(snapshot.games),[...ids].sort());
  assert.deepEqual(snapshot.exceptions,[...new Set(snapshot.exceptions)].sort());
  assert.deepEqual(reviewPaths(snapshot.exceptions,ids),[]);
  for (const path of snapshot.exceptions) {
    assert.ok(!Object.values(gamePaths).includes(path),path);
    assert.match(path,/^\/(?:[\w-]+\/)*(?:[\w-]+\.html)?$/);
  }
  for (const path of ['/family/mission/','/verify-lab/','/games/pip-makes-a-friend/','/labs/how-llms-think/']) {
    assert.ok(snapshot.exceptions.includes(path),path);
  }
  assert.ok(!snapshot.exceptions.includes('/games/future/'));
  assert.deepEqual(reviewPaths(['/games/future/'],ids.filter(id=>id!=='xray')),['/games/future/','/prompt-xray/']);
});

test('discovery catches new games inside and outside /games/ without treating private activities as gaps', () => {
  const links = listedPaths(
    '<a href="next/index.html?secret=ignored#foo"></a><a href="/new-arena/"></a>'+
    '<a href="https://example.org/games/other/"></a><a href="/games/next/"></a>'+
    '<a href="/reasoning-tree/">Visualizer</a><a href="/game-night/weekly/"></a><a href="/passport/"></a><a href="/labs/how-llms-think/"></a>',
    '/games/');
  assert.deepEqual(reviewPaths(links, ids), ['/games/next/','/new-arena/']);
  assert.deepEqual(reviewPaths([], ids.filter(id=>id!=='agentLab')), ['/agent-lab/']);
});

test('catalog requests have no credentials and partial outages preserve other warnings', async () => {
  const calls = [];
  const status = await checkPublishedGames(ids, async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.headers,undefined);
    if (url.endsWith('/games/')) throw Error('offline');
    return new Response(url.endsWith('.xml') ?
      '<loc>https://billyloops.com/missions/new-one/</loc>' : '<a href="/agent-lab/">Play</a>');
  });
  assert.deepEqual(calls.sort(),['https://billyloops.com/','https://billyloops.com/games/','https://billyloops.com/sitemap.xml']);
  assert.deepEqual(status, {review:['/missions/new-one/'],unavailable:['/games/']});
});

test('source audit flags an unlinked folder, rejected ID and lost finish hook', t => {
  const dir = mkdtempSync(join(tmpdir(),'billyloops-coverage-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const put = (name,data) => {
    const file = join(dir,name);
    mkdirSync(join(file,'..'),{recursive:true});
    writeFileSync(file,data);
  };
  put('sitemap.xml','<loc>https://billyloops.com/arena/</loc>');
  put('index.html','<a href="/games/">Games</a>');
  put('games/index.html','<a href="/arena/">Arena</a>');
  put('games/brand-new/index.html','<h1>New game</h1>');
  put('arena/index.html','<script type="module" src="./main.js"></script>');
  const main = readFileSync(new URL('../arena/main.js',import.meta.url),'utf8');
  put('arena/main.js',main.replace("noteGame('arena', 'finish')","noteGame('arenaTypo', 'finish')"));
  const issues = auditTracking(dir);
  assert.ok(issues.includes('Review game tracking for /games/brand-new/'));
  assert.ok(issues.includes('/arena/main.js uses unknown game ID arenaTypo'));
  assert.ok(issues.includes('/arena/ is missing arena finish tracking'));
  assert.ok(issues.includes('/arena/ is missing the Play stats & privacy button'));
  put('arena/index.html', '<link rel="modulepreload" href="./main.js?v=4">');
  assert.ok(auditTracking(dir).includes('/arena/ is missing its main.js controller'));
});

const manifestPath = '/assets/game-coverage.json';
const routeResponse = (url, manifest, links) => {
  const path = new URL(url).pathname;
  if (path === manifestPath) return new Response(manifest);
  return new Response(links.map(route => path === '/sitemap.xml'
    ? '<loc>https://billyloops.com'+route+'</loc>' : '<a href="'+route+'">Play</a>').join(''));
};

test('weekly reader follows exact public reviews, keeping new and missing game IDs visible', async () => {
  const snapshot = coverageManifest();
  snapshot.exceptions.push('/family/new-lesson/');
  snapshot.exceptions.splice(snapshot.exceptions.indexOf('/podcast/'), 1);
  snapshot.games.newMode = '/creator-studio/';
  snapshot.games.upgraded = '/games/new-game/';
  const calls = [];
  const links = [...snapshot.exceptions, '/family/new-lesson/next/', '/podcast/', '/games/new-game/'];
  const status = await checkWeeklyGames(ids.filter(id=>id!=='bot'), async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers, undefined);
    return routeResponse(url, JSON.stringify(snapshot), links);
  });
  assert.deepEqual(calls.sort(), ['/',manifestPath,'/games/','/sitemap.xml'].map(path=>'https://billyloops.com'+path));
  assert.deepEqual(status, {review:['/creator-studio/','/family/new-lesson/next/',
    '/games/loophole-bot/','/games/new-game/','/podcast/'], unavailable:[]});
});

test('weekly reader keeps its bundled checks and discloses invalid or missing public data', async () => {
  const {games, exceptions} = coverageManifest();
  const snapshot = coverageManifest();
  const invalid = ['<html>offline</html>', 'null', ' '.repeat(65537)+JSON.stringify(snapshot),
    ...[{...snapshot,version:2}, {...snapshot,games:{}}, {...snapshot,games:{...games,arena:'/moved/'}},
      {...snapshot,games:{...games,'bad?id':'/bad/'}}, {...snapshot,games:{...games,newGame:'https://example.org/'}},
      ...['/arena/',exceptions[0],'/games/../bad/', '//example.org/', '/bad/?key=1', '/bad/#key', '{}',12]
        .map(path=>({games,version:1,exceptions:[...exceptions,path,'/games/unreviewed/']}))]
      .map(data=>JSON.stringify(data))];
  for (const value of [...invalid, undefined]) {
    const status = await checkWeeklyGames(ids.filter(id=>id!=='xray'), async url => {
      if (url.endsWith('/games/')) throw Error('offline');
      if (url.endsWith(manifestPath) && !value) return new Response(null,{status:503});
      return routeResponse(url, value, ['/games/unreviewed/','/passport/lumi/']);
    });
    assert.deepEqual(status, {review:['/games/unreviewed/','/prompt-xray/'], unavailable:[manifestPath,'/games/']});
  }
});

test('weekly reader checks the real homepage, games list and sitemap without network traffic', async () => {
  const status = await checkWeeklyGames(ids, async url => {
    const path = new URL(url).pathname;
    return new Response(readFileSync(new URL('..'+path+(path.endsWith('/')?'index.html':''),import.meta.url)));
  });
  assert.deepEqual(status,{review:[],unavailable:[]});
});
