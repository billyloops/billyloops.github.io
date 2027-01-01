import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { games } from '../assets/engagement-schema.js';
import { checkPublishedGames, coverageManifest, gamePaths, listedPaths, reviewPaths } from '../assets/game-coverage.js';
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
});
