import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  computeCommunityTallies,
  normalizeDepth,
  normalizeNewsMode,
  parseDepthFromSearch,
  privacySignalsActive,
} from '../assets/depth-dial.js';
import { formatRsiDialView } from '../assets/rsi-deck.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('depth-dial normalizes audience depth, URL query params, news modes, and privacy signals', () => {
  assert.equal(normalizeDepth('BUILDER'), 'builder');
  assert.equal(normalizeDepth('power'), 'power');
  assert.equal(normalizeDepth('unknown'), 'curious');

  assert.equal(parseDepthFromSearch('?depth=builder&foo=1'), 'builder');
  assert.equal(parseDepthFromSearch('?depth=invalid'), null);
  assert.equal(parseDepthFromSearch(''), null);

  assert.equal(normalizeNewsMode('nohype'), 'nohype');
  assert.equal(normalizeNewsMode('BUZZ'), 'buzz');
  assert.equal(normalizeNewsMode('other'), 'split');

  assert.equal(privacySignalsActive({ globalPrivacyControl: true }), true);
  assert.equal(privacySignalsActive({ doNotTrack: '1' }), true);
  assert.equal(privacySignalsActive({ globalPrivacyControl: false, doNotTrack: '0' }), false);

  const base = computeCommunityTallies(34, null);
  assert.equal(base.realPct + base.hypePct, 100);
  assert.equal(base.realPct, 66);
  assert.ok(computeCommunityTallies(34, 'real').realPct > base.realPct);
  assert.ok(computeCommunityTallies(34, 'hype').realPct < base.realPct);
});

test('rsi-deck formats all 5 empirical dials across depth levels and rejects non-HTTPS URLs', () => {
  const rsi = JSON.parse(read('assets/rsi_telemetry.json'));
  assert.equal(rsi.dials.length, 5);

  for (const dial of rsi.dials) {
    const splitBuilder = formatRsiDialView(dial, 'builder', 'split');
    assert.equal(splitBuilder.showBuzz, true);
    assert.equal(splitBuilder.showReceipt, true);
    assert.equal(splitBuilder.explanation, dial.depth.builder);
    assert.match(splitBuilder.sourceUrl, /^https:\/\//);

    const noHypeCurious = formatRsiDialView(dial, 'curious', 'nohype');
    assert.equal(noHypeCurious.showBuzz, false);
    assert.equal(noHypeCurious.showReceipt, true);
    assert.equal(noHypeCurious.explanation, dial.depth.curious);
  }

  const unsafe = formatRsiDialView({ ...rsi.dials[0], source_url: 'javascript:alert(1)' }, 'curious', 'split');
  assert.equal(unsafe.sourceUrl, '');
});

test('homepage and briefing page wire Hype Tuner, Depth Dial, and RSI Telemetry Deck cleanly', () => {
  const homeHtml = read('index.html');
  const briefingHtml = read('briefing/index.html');

  for (const id of ['dailyNewsTunerBar', 'dailyHypeSplitWrap', 'dailyHypePoll', 'rsi-telemetry', 'rsiGrid']) {
    assert.match(homeHtml, new RegExp(`id="${id}"`), `Missing #${id} in index.html`);
  }
  assert.match(briefingHtml, /id="briefingSplitWrap"/);
  assert.match(briefingHtml, /data-news-mode="nohype"/);
  assert.match(briefingHtml, /data-depth-btn="builder"/);
});
