// Run from any directory with node --test path/to/living-loop.test.mjs.
// BL_ROOT can point at a staged static distribution instead of this checkout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(process.env.BL_ROOT || fileURLToPath(new URL('../', import.meta.url)));
const read = file => readFileSync(resolve(root, file), 'utf8');
const home = 'https://billyloops.com/';
const html = read('index.html');
const markup = html.replace(/<!--[^]*?-->|<(script|style)\b[^>]*>[^]*?<\/\1>/gi, '');
const assets = readdirSync(resolve(root, 'assets'));
const js = assets.filter(f => f.endsWith('.js')).map(f => read('assets/' + f)).join('\n');
const tags = (source, name) => source.match(new RegExp('<(?:' + name + ')\\b[^>]*>', 'gi')) || [];
const attr = (tag, name) => tag?.match(new RegExp('\\s' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))?.[1];
const ids = new Map();
for (const tag of tags(markup, '[a-z][a-z0-9-]*')) {
  const id = attr(tag, 'id');
  if (id) ids.set(id, tag);
}
function element(id) {
  assert.ok(ids.has(id), 'Missing #' + id);
  return ids.get(id);
}
function localFile(value, relativeTo = home) {
  const url = new URL(value, relativeTo);
  assert.equal(url.origin, new URL(home).origin, 'External dependency ' + value);
  return decodeURIComponent(url.pathname.slice(1));
}

test('English page identity, valid social metadata, no unfinished copy', () => {
  assert.match(attr(tags(markup, 'html')[0], 'lang') || '', /^en(?:-|$)/i);
  assert.equal(tags(markup, 'h1').length, 1);
  const meta = Object.fromEntries(tags(markup, 'meta').map(tag =>
    [attr(tag, 'property') || attr(tag, 'name'), attr(tag, 'content')]));
  assert.equal(meta['og:url'], home);
  assert.equal(meta['twitter:site'], '@billyloopsdev');
  assert.equal(meta['twitter:image'], meta['og:image']);
  assert.match(meta['og:title'], /Billy Loops/i);
  assert.ok(meta['og:image:alt']?.trim() && meta.description?.trim());
  assert.doesNotMatch(markup + js, /\blorem ipsum\b|\b(?:TODO|FIXME|TBD)\b|https?:\/\/example\.com\b|\{\{[\w.-]+\}\}/i);
});

const lessonUrl = 'https://classful.com/product/ai-literacy-game-sub-plan-loophole-bot-with-lumi-grades-6-8/';

test('Loophole Bot has one priced Classful link per surface and keeps the game open', () => {
  const card = html.match(/<aside class="loophole-lesson"[\s\S]*?<\/aside>/)?.[0];
  assert.ok(card);
  const links = tags(card, 'a');
  assert.equal(links.length, 1);
  assert.equal(attr(links[0], 'href'), lessonUrl);
  assert.equal(attr(links[0], 'target'), '_blank');
  assert.equal(attr(links[0], 'rel'), 'noopener noreferrer');
  const homeCard = html.match(/<aside class="teach wrap"[\s\S]*?<\/aside>/)?.[0];
  assert.ok(homeCard);
  const homeActions = tags(homeCard, 'a');
  assert.equal(homeActions.length, 2);
  assert.equal(homeActions.filter(a => attr(a, 'href') === 'games/loophole-bot/#lesson').length, 1);
  const homeLinks = homeActions.filter(a => attr(a, 'href') === lessonUrl);
  assert.equal(homeLinks.length, 1);
  assert.equal(attr(homeLinks[0], 'href'), lessonUrl);
  assert.equal(attr(homeLinks[0], 'target'), '_blank');
  assert.equal(attr(homeLinks[0], 'rel'), 'noopener noreferrer');
  assert.match(homeCard, /Classful · \$5\.99/);
  assert.equal(html.split(lessonUrl).length, 3);
  assert.match(card, /Classful · \$5\.99/);
  assert.match(card, /Game stays free/);
});

test('only Billy Loops contact destinations appear in the UI and public metadata', () => {
  const x = 'https://x.com/billyloopsdev', email = 'billy@billyloops.com';
  const agent = JSON.parse(read('.well-known/agent.json'));
  assert.deepEqual(agent.contact, {x, handle: '@billyloopsdev', email});
  const links = tags(markup, 'a').map(t => attr(t, 'href')).filter(Boolean);
  assert.ok(links.includes(x) && links.some(url => url.split('?')[0] === 'mailto:' + email));
  const echoTide = 'https://echo-tide-07-flight-m4nz.billy-cfpg.chatgpt.site';
  const gameLinks = new Set([
    ...['arctic', 'whiteout', 'mirror', 'ace'].map(mission => echoTide + '/flight?play=' + mission),
    echoTide + '/assets/preview/echo-tide.mp4',
  ]);
  for (const link of links) {
    const url = new URL(link, home);
    if (url.protocol === 'mailto:') assert.equal(url.pathname, email);
    else if (url.origin !== new URL(home).origin) {
      // Allow the exact classroom product and the official Echo Tide launch links.
      if (link === lessonUrl || gameLinks.has(link)) continue;
      assert.ok([x, 'https://x.com/intent/tweet', 'https://arxiv.org/list/cs.AI/recent'].includes(url.origin + url.pathname), link);
    }
  }
  const copy = [html, js, read('llms.txt'), JSON.stringify(agent.contact)].join('\n');
  assert.deepEqual([...new Set(copy.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi))], [email]);
  assert.doesNotMatch(html + js, /https?:\/\/(?:www\.)?(?:github|instagram|facebook|linkedin|twitter)\.com\//i);
  for (const [, path] of copy.matchAll(/https?:\/\/x\.com\/([\w/-]+)/gi))
    assert.ok(['billyloopsdev', 'intent/tweet'].includes(path), path);
});

test('all five full labs, the notebook, command palette, Pulse and signal remain reachable', () => {
  for (const id of ['cmdPalette','cmdSearch','cmdPill','pulse','ikLab','labToggle','labNotebook',
    'notebookToggle','labShare','labClose','signalArchive']) element(id);
  for (const mode of ['llm','arm','slam','swarm','evolve']) {
    const tab = element(mode + 'Tab');
    assert.equal(attr(tab, 'role'), 'tab');
    assert.equal(attr(element(attr(tab, 'aria-controls')), 'role'), 'tabpanel');
  }
  for (const id of ['ikLab', 'cmdPalette']) {
    assert.equal(attr(element(id), 'aria-labelledby')?.split(' ').every(label => ids.has(label)), true);
  }
  for (const file of ['feed.json', 'assets/signal.json', 'assets/pulse_24h.json', 'assets/pulse_archive.json'])
    assert.ok(JSON.parse(read(file)), file);
});

test('native controls expose their purpose and motion has a reduced mode', () => {
  const identified = tags(markup, '[a-z][a-z0-9-]*').map(tag => attr(tag, 'id')).filter(Boolean);
  assert.equal(identified.length, ids.size, 'Duplicate page IDs');
  for (const dialog of tags(markup, 'dialog')) {
    const label = attr(dialog, 'aria-labelledby');
    assert.ok(attr(dialog, 'aria-label') || (label && ids.has(label)), dialog);
  }
  for (const tag of tags(markup, 'img')) assert.notEqual(attr(tag, 'alt'), undefined, tag);
  const buttons = [...markup.matchAll(/(<button\b[^>]*>)([^]*?)<\/button>/gi)];
  const launch = buttons.filter(([, tag]) => attr(tag, 'data-lab') === '0');
  assert.ok(launch.length > 0, 'Missing immediate swarm action');
  for (const [, tag, body] of launch) {
    assert.ok(attr(tag, 'aria-label') || body.replace(/<[^>]+>/g, '').trim(), tag);
  }
  const audio = buttons.find(([_, tag, body]) => attr(tag,'aria-pressed') !== undefined &&
    /\b(sound|audio|music)\b/i.test([attr(tag,'aria-label'), body].join(' ')));
  assert.ok(audio, 'Provide a labeled sound toggle');
  assert.equal(attr(audio[1], 'aria-pressed'), 'false');
  for (const id of ['music', 'effects']) assert.doesNotMatch(element(id), /\schecked\b/);
  for (const id of ['volume', 'motionToggle', 'music', 'effects']) {
    assert.ok(tags(markup, 'label').some(tag => attr(tag, 'for') === id) ||
      [...markup.matchAll(/<label\b[^>]*>([^]*?)<\/label>/gi)].some(([, body]) => body.includes(element(id))) ||
      attr(element(id), 'aria-label'), 'Unlabeled setting #' + id);
  }
  assert.match(html + js, /prefers-reduced-motion/);
  if (ids.has('emailPopover')) assert.match(element('emailPopover'), /\sinert\b/);
});

test('only the mixer can start the score, never unrelated inputs or media tags', async t => {
  for (const tag of [...tags(html, 'video'), ...tags(html, 'audio')])
    assert.doesNotMatch(tag, /\sautoplay\b/i);
  assert.doesNotMatch(html + js, /\b(?:unlockSound|armUnlock)\b|\bstartSound\(\s*true\s*\)/);
  let contexts = 0;
  const events = new EventTarget();
  globalThis.document = events;
  globalThis.window = Object.assign(new EventTarget(), { AudioContext: class { constructor() { ++contexts; } } });
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const { loopAudio } = await import(pathToFileURL(resolve(root, 'assets/score.js')));
  for (const target of [events, window]) {
    for (const type of ['pointerdown', 'click', 'touchstart', 'keydown', 'visibilitychange'])
      target.dispatchEvent(new Event(type));
  }
  loopAudio.ping(0);
  assert.equal(loopAudio.level(), 0);
  await loopAudio.set(false, false);
  assert.equal(contexts, 0);
});

test('all stylesheets, fonts and images resolve locally with real media headers', () => {
  const files = new Set();
  const css = (source, base) => {
    for (const [, ref] of source.matchAll(/(?:url\(\s*|@import\s+)["']?([^"')\s]+)/gi)) {
      if (!ref.startsWith('data:') && !ref.startsWith('#')) files.add(localFile(ref, base));
    }
  };
  for (const tag of tags(html, 'link|script|img|source|audio|video|meta')) {
    const ref = attr(tag, 'src') || attr(tag, 'href') ||
      (attr(tag, 'property') === 'og:image' && attr(tag, 'content'));
    if (ref && !ref.startsWith('data:') && ref !== home) files.add(localFile(ref));
    if (attr(tag, 'poster')) files.add(localFile(attr(tag, 'poster')));
    if (attr(tag, 'data-texture')) files.add(localFile(attr(tag, 'data-texture')));
  }
  for (const [, style] of html.matchAll(/<style\b[^>]*>([^]*?)<\/style>/gi)) css(style, home);
  const magic = {'.jpg':'ffd8ff', '.jpeg':'ffd8ff', '.webp':'52494646', '.png':'89504e47',
    '.woff2':'774f4632', '.ttf':'00010000'};
  for (const file of files) {
    const b = readFileSync(resolve(root, file));
    assert.ok(b.length, file);
    const ext = extname(file);
    if (ext === '.css') css(b.toString(), new URL(file, home));
    if (!magic[ext]) continue;
    assert.ok(b.length > 1024 && b.subarray(0, 4).toString('hex').startsWith(magic[ext]), file);
    if (ext === '.webp') {
      assert.equal(b.toString('ascii', 8, 12), 'WEBP');
      assert.equal(b.readUInt32LE(4) + 8, b.length);
    }
    if (ext === '.woff2') assert.equal(b.readUInt32BE(8), b.length);
  }
  assert.ok(files.has('assets/loop-hand.webp'));
  assert.ok(files.has('assets/hand-rest.webp'));
});

test('browser modules link with all named exports and no third-party dependencies', () => {
  const entries = tags(html, 'script').filter(t => attr(t,'type') === 'module')
    .map(t => attr(t,'src')).filter(Boolean).map(src => localFile(src));
  assert.ok(entries.includes('assets/main.js'));
  // Link in an isolated Node process without executing DOM code. Node requires a flag
  // for SourceTextModule. Include lazy chunks in the same graph as static imports.
  const linked = execFileSync(process.execPath, ['--experimental-vm-modules', '--input-type=module', '-e', `
    import { SourceTextModule } from 'node:vm';
    import { readFileSync } from 'node:fs';
    import { posix } from 'node:path';
    const graph = new Map();
    function load(specifier, parent = {identifier:'index.html'}) {
      if (!/^\\.{0,2}\\//.test(specifier) || specifier.startsWith('//'))
        throw Error('External module ' + specifier);
      const id = posix.join(posix.dirname(parent.identifier), specifier.split('?')[0]);
      if (!id.startsWith('assets/')) throw Error('Unexpected module path ' + id);
      if (graph.has(id)) return graph.get(id);
      const source = readFileSync(id, 'utf8');
      const mod = new SourceTextModule(source, {identifier:id});
      graph.set(id, mod);
      for (const [, path] of source.matchAll(/\\bimport\\s*\\(\\s*['"]([^'"]+)['"]/g)) load(path, mod);
      return mod;
    }
    for (const file of process.argv.slice(1)) load('./' + file);
    for (const mod of graph.values()) if (mod.status === 'unlinked') await mod.link(load);
    console.log(JSON.stringify([...graph.keys()]));
  `, ...entries], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  const paths = new Set(JSON.parse(linked));
  for (const name of ['studio','palm-loop','hand','hand-light','hand-mesh','hand-rig','score','mixer','playback','quick-labs','lab','cmd-palette','lab-notebook','ai-pulse',
    'pulse-archive','notebook-compare','notebook-backup','notebook-discovery',
    'llm-lab','evolve-lab','swarm-lab','slam-lab','ik-lab']) {
    assert.ok(paths.has('assets/' + name + '.js'), 'Unreachable module ' + name);
  }
});
