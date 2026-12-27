import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.BL_ROOT || fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const html = read('index.html');
const withoutNoscript = html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
const tags = (source, name) => source.match(new RegExp('<(?:' + name + ')\\b[^>]*>', 'gi')) || [];
const attr = (tag, name) => tag?.match(new RegExp('\\s' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))?.[1];

test('critical render-blocking CSS is bounded to 3 files and preserves cascade anchor before everyday-loop.css', () => {
  const sheets = tags(withoutNoscript, 'link').filter((t) => attr(t, 'rel') === 'stylesheet');
  const blocking = sheets.filter((t) => attr(t, 'media') !== 'print');
  assert.ok(blocking.length <= 3, `Expected <= 3 blocking stylesheets, found ${blocking.length}`);

  const hrefs = sheets.map((t) => attr(t, 'href') || '');
  const anchorIdx = sheets.findIndex((t) => /\bdata-css-anchor\b/i.test(t));
  const everydayIdx = hrefs.findIndex((h) => h.startsWith('assets/everyday-loop.css'));
  assert.ok(anchorIdx >= 0, 'Missing data-css-anchor stylesheet marker');
  assert.ok(everydayIdx > anchorIdx, 'everyday-loop.css must follow data-css-anchor to preserve cascade order');
});

test('hero videos and audio players defer media downloads until after initial render or user play', () => {
  const videos = tags(html, 'video');
  assert.equal(videos.length, 2);
  for (const tag of videos) {
    assert.equal(attr(tag, 'src'), undefined, `Hero video should use data-src instead of eager src: ${tag}`);
    assert.ok(attr(tag, 'data-src'), `Hero video missing data-src: ${tag}`);
    assert.equal(attr(tag, 'preload'), 'none', `Hero video must use preload="none": ${tag}`);
    assert.ok(attr(tag, 'width') && attr(tag, 'height'), `Hero video missing intrinsic width/height: ${tag}`);
  }
  const ambient = videos.find((t) => attr(t, 'id') === 'heroAmbientVideo');
  assert.equal(attr(ambient, 'poster'), 'assets/character/homepage-hero.webp');

  const audios = tags(html, 'audio');
  assert.equal(audios.length, 2);
  for (const tag of audios) {
    assert.equal(attr(tag, 'preload'), 'none', `Audio element must use preload="none": ${tag}`);
  }
});

test('images use optimized WebP assets, compressed OG JPEG, and remove unused font preload', () => {
  const preloads = tags(html, 'link').filter((t) => attr(t, 'rel') === 'preload');
  assert.ok(
    !preloads.some((t) => (attr(t, 'href') || '').includes('fraunces-italic-subset')),
    'Unused fraunces-italic-subset.ttf font should not be preloaded'
  );

  const ogMeta = tags(html, 'meta').find((t) => attr(t, 'property') === 'og:image');
  assert.equal(attr(ogMeta, 'content'), 'https://billyloops.com/assets/character/homepage-hero-og.jpg');
  const ogBytes = statSync(resolve(root, 'assets/character/homepage-hero-og.jpg')).size;
  assert.ok(ogBytes < 250_000, `OG JPEG should stay under 250 KB, got ${ogBytes}`);

  const billyPose = tags(html, 'img').find((t) => attr(t, 'id') === 'heroBillyImg');
  assert.equal(attr(billyPose, 'src'), undefined, '#heroBillyImg should defer via data-src');
  assert.equal(attr(billyPose, 'data-src'), 'assets/character/friendly-wave.webp');

  for (const id of ['imgPhotoA', 'imgPhotoB']) {
    const img = tags(html, 'img').find((t) => attr(t, 'id') === id);
    assert.equal(attr(img, 'src'), undefined, 'Do not download practice photos on text days');
    const path = attr(img, 'data-src');
    assert.match(path || '', /\.webp$/);
    assert.ok(statSync(resolve(root, path)).size < 300_000);
  }

  const wingman = tags(html, 'img').find((t) => attr(t, 'src') === 'assets/wingman/cover.webp');
  assert.equal(attr(wingman, 'loading'), 'lazy');

  const echoHero = tags(html, 'img').find((t) => attr(t, 'src') === 'assets/echo-tide/hero.webp');
  assert.equal(attr(echoHero, 'loading'), 'lazy');

  const challenges = JSON.parse(read('assets/challenges.json'));
  const day1 = challenges.challenges.find((c) => c.type === 'real_or_ai');
  assert.match(day1.assets.photo_a.src, /\.webp$/);
  assert.match(day1.assets.photo_b.src, /\.webp$/);
  assert.ok(statSync(resolve(root, day1.assets.photo_a.src)).size < 300_000);
  assert.ok(statSync(resolve(root, day1.assets.photo_b.src)).size < 300_000);
});

test('ensureStyles injects on-demand links before anchor, deduplicates, and promotes print-deferred stylesheets', async (t) => {
  const headChildren = [];
  const createNode = (tag) => {
    const listeners = new Map();
    return {
      tagName: tag.toUpperCase(),
      rel: '',
      href: '',
      media: '',
      sheet: null,
      parentNode: null,
      attributes: {},
      addEventListener(type, fn) {
        listeners.set(type, [...(listeners.get(type) || []), fn]);
      },
      dispatch(type) {
        if (type === 'load') this.sheet = {};
        if (type === 'load' && typeof this.onload === 'function') this.onload();
        for (const fn of listeners.get(type) || []) fn();
      },
    };
  };

  const anchor = createNode('link');
  anchor.rel = 'stylesheet';
  anchor.href = 'assets/panel-finish.css';
  anchor.media = 'print';
  anchor.attributes['data-css-anchor'] = '';

  const head = {
    children: headChildren,
    get lastElementChild() {
      return headChildren.at(-1) || null;
    },
    insertBefore(node, ref) {
      node.parentNode = head;
      const idx = headChildren.indexOf(ref);
      if (idx >= 0) headChildren.splice(idx, 0, node);
      else headChildren.push(node);
    },
    append(node) {
      node.parentNode = head;
      headChildren.push(node);
    },
  };
  head.append(anchor);

  const prevDoc = globalThis.document;
  globalThis.document = {
    head,
    createElement: (tag) => createNode(tag),
    querySelector(selector) {
      if (selector === 'link[data-css-anchor]') return anchor;
      const m = /^link\[rel="stylesheet"\]\[href="([^"]+)"\]$/.exec(selector);
      if (m) return headChildren.find((n) => n.rel === 'stylesheet' && n.href === m[1]) || null;
      return null;
    },
  };
  t.after(() => {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  });

  const { ensureStyles } = await import(
    new URL(`../assets/lazy-css.js?test=${Date.now()}`, import.meta.url).href
  );

  // Trigger two new sheets plus the existing print-deferred anchor
  const pending = ensureStyles(['assets/cmd-palette.css', 'assets/panel-finish.css']);
  assert.equal(anchor.media, 'all', 'Existing print-deferred stylesheet should promote to media="all"');
  assert.equal(headChildren.length, 2);
  assert.equal(headChildren[0].href, 'assets/cmd-palette.css', 'New CSS must insert before data-css-anchor');
  assert.equal(headChildren[1], anchor);

  // Simulate load completion
  headChildren[0].dispatch('load');
  anchor.dispatch('load');
  await pending;

  // Calling again should deduplicate without inserting another node
  await ensureStyles(['assets/cmd-palette.css', 'assets/panel-finish.css']);
  assert.equal(headChildren.length, 2);
});
