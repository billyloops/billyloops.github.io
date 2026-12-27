import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.BL_ROOT || fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const tags = (source, name) => source.match(new RegExp('<(?:' + name + ')\\b[^>]*>', 'gi')) || [];
const attr = (tag, name) => tag?.match(new RegExp('\\s' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))?.[1];

const GENERATED_ROUTES = [
  'games/',
  'games/fool-the-hand/',
  'games/sketch-sense/',
  'games/teach-billy-to-walk/',
  'games/ai-playground/',
  'games/human-vs-ai/',
  'games/blind-mountain/',
  'games/static-sculptor/',
  'games/pixel-sabotage/',
  'games/vector-compass/',
  'games/forger-vs-detective/',
  'labs/',
  'labs/how-llms-think/',
  'labs/swarm/',
  'labs/neuroevolution/',
  'labs/lidar-slam/',
  'labs/robot-arm-ik/',
  'teachers/',
  'pulse/',
];

test('all 23 canonical routes appear in sitemap.xml with unique titles, descriptions, and OG/Twitter cards', () => {
  const sitemap = read('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 23);
  assert.equal(new Set(locs).size, 23);

  const titles = new Set();
  const descriptions = new Set();

  for (const route of GENERATED_ROUTES) {
    const expectedUrl = 'https://billyloops.com/' + route;
    assert.ok(locs.includes(expectedUrl), `Missing ${expectedUrl} in sitemap.xml`);

    const html = read(route + 'index.html');
    assert.equal(tags(html, 'h1').length, 1, `Expected 1 <h1> in ${route}`);

    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert.ok(titleMatch?.[1], `Missing <title> in ${route}`);
    titles.add(titleMatch[1]);

    const meta = Object.fromEntries(
      tags(html, 'meta').map((t) => [attr(t, 'property') || attr(t, 'name'), attr(t, 'content')])
    );
    assert.equal(meta['og:url'], expectedUrl, route);
    assert.equal(meta['twitter:site'], '@billyloopsdev', route);
    assert.equal(meta['twitter:card'], 'summary_large_image', route);
    assert.equal(meta['og:title'], titleMatch[1], route);
    assert.equal(meta['twitter:title'], titleMatch[1], route);
    assert.equal(meta['og:description'], meta.description, route);
    assert.equal(meta['twitter:description'], meta.description, route);
    assert.equal(meta['twitter:image'], meta['og:image'], route);
    assert.ok(meta['og:image:alt']?.length > 12, route);
    descriptions.add(meta.description);

    const imgPath = new URL(meta['og:image']).pathname.slice(1);
    const bytes = statSync(resolve(root, imgPath)).size;
    assert.ok(bytes > 1000 && bytes < 250_000, `OG image ${imgPath} should be < 250 KB, got ${bytes}`);

    const ldMatch = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
    assert.ok(ldMatch?.[1], `Missing JSON-LD in ${route}`);
    const parsed = JSON.parse(ldMatch[1]);
    assert.ok(parsed, route);

    // Zero third-party scripts, fonts, or prohibited domains
    assert.doesNotMatch(
      html,
      /https?:\/\/(?:www\.)?(?:github|instagram|facebook|linkedin|twitter|googleapis|gstatic|jsdelivr|unpkg)\.com/i
    );
  }

  assert.equal(titles.size, GENERATED_ROUTES.length, 'Every generated route must have a unique <title>');
  assert.equal(descriptions.size, GENERATED_ROUTES.length, 'Every generated route must have a unique meta description');
});

test('homepage links cleanly to the 4 crawlable discovery hubs', () => {
  const homeHtml = read('index.html');
  for (const hub of ['games/', 'labs/', 'teachers/', 'pulse/']) {
    assert.ok(homeHtml.includes(`href="${hub}"`), `index.html missing crawlable link to ${hub}`);
  }
});
