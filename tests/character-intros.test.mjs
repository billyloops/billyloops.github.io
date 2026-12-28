import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const css = read('assets/game-guide.css');
const family = read('family/index.html');
const profiles = read('family/family.css');

test('all five guide portraits match the family picker and have a profile', () => {
  for (const name of ['billy', 'kaia', 'kip', 'lumi', 'vega']) {
    assert.ok(family.includes('<article id="' + name + '"'));
    const source = profiles.split('.' + name + ' {')[1].split('}')[0];
    const guide = css.split('[data-guide="' + name + '"] {')[1].split('}')[0];
    for (const prop of ['size','pos']) {
      const crop = source.split('--' + prop + ':')[1].split(';')[0];
      assert.ok(guide.includes('--guide-' + prop + ':' + crop), name);
    }
  }
  const asset = css.match(/url\(\/(assets\/[^)]+)\)/)[1];
  assert.equal(read(asset).slice(0, 4), 'RIFF');
});

test('the two arcade menus introduce the same 12 missions in the same voices', () => {
  function cards(path) {
    const rows = [...read(path).matchAll(/class="mission-info">\s*<strong>([^<]+)<\/strong>\s*<span><b data-guide="(\w+)">(\w+)<\/b> “([^”]+)”/g)];
    const lines = new Map();
    for (const [, title, id, speaker, line] of rows) {
      assert.equal(id, speaker.toLowerCase());
      assert.ok(family.includes('<article id="' + id + '"'));
      lines.set(title, [id, line]);
    }
    assert.equal(lines.size, 12);
    assert.equal(new Set(rows.map(row => row[2])).size, 5);
    return lines;
  }
  assert.deepEqual(cards('index.html'), cards('game-night/index.html'));
});

test('first moves stay in the game and match the family’s featured picks', () => {
  for (const [path, name] of [
    ['spot-the-scam','kaia'], ['games/neural-racing','kip'], ['agent-lab','kaia'],
    ['weekly','lumi'], ['game-night/weekly','billy'],
  ]) {
    const page = read(path + '/index.html');
    assert.ok(page.includes('class="game-guide" data-guide="' + name + '"'), path);
    assert.ok(page.includes('href="/family/#' + name + '"'), path);
    assert.ok(page.includes('/assets/game-guide.css?'), path);
  }
  for (const [path, speaker] of [['fix-the-prompt','Vega'], ['loophole-bot','Lumi']]) {
    const page = read('games/' + path + '/index.html');
    assert.ok(page.includes('id="speaker">' + speaker + '</strong>'));
    assert.ok(family.split('<article id="' + speaker.toLowerCase() + '"')[1].split('</article>')[0].includes('/games/' + path + '/'));
  }
  for (const path of ['real-or-ai','hallucination-hunter']) {
    const page = read(path + '/index.html');
    assert.equal(page.match(/id="dailyHost"/g).length, 1);
    assert.ok(!page.includes('class="game-guide"'));
  }
});
