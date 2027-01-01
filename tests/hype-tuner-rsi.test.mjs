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

test('hype_score: null renders cleanly across ai-pulse.js, pulse-hub.js, and everyday-loop.js with zero null/undefined/NaN HTML', async () => {
  const { readStories, formatPulseChannelNote, experimentFor } = await import('../assets/ai-pulse.js');
  const { sanitizeStory, buildStoryCard } = await import('../assets/pulse-hub.js');
  const { renderDailyLoopCardDom } = await import('../assets/everyday-loop.js');

  // 1. computeCommunityTallies(null) never produces NaN or treats null as 0
  const nullTally = computeCommunityTallies(null, null);
  assert.deepEqual(nullTally, { realPct: 50, hypePct: 50 });

  const assertCleanHtml = (html, label) => {
    assert.ok(typeof html === 'string' && html.length > 0, `Empty HTML for ${label}`);
    assert.doesNotMatch(html, /\b(?:null|undefined|NaN)\b/, `Leaked null/undefined/NaN in ${label}: ${html}`);
  };

  // 2. assets/ai-pulse.js: readStories + formatPulseChannelNote with hype_score: null across zero & buzz channels
  const scannedTs = Date.parse('2027-01-01T11:00:00Z');
  const rawPulseStory = {
    rank: 1,
    category: 'AI Models',
    accent: 'cobalt',
    headline: 'Anthropic documents Claude tool-use reliability',
    what_happened: 'Anthropic shared long-context tool-calling error rates.',
    why_it_matters: 'Verify tool recovery on your own prompts.',
    impact_score: 84,
    hype_score: null,
    source_name: 'Claude Articles',
    source_url: 'https://claude.com/resources/articles/tool-reliability',
    published_at: '2027-01-01T09:30:00Z',
    zero_hype: { evidence_tag: null, caveat: 'Confirm rate limits on your own tasks.' },
    buzz_meta: {
      confidence_badge: null,
      excitement_angle: "Today's big question: What changes once independent checks arrive?",
    },
  };
  const [parsedPulse] = readStories([rawPulseStory], scannedTs);
  assert.ok(parsedPulse);
  for (const ch of ['zero', 'buzz']) {
    const note = formatPulseChannelNote(parsedPulse, ch);
    const renderedSpotlightHtml = [
      `<article data-accent="${parsedPulse.accent}">`,
      `<span>${parsedPulse.category}</span><span>${parsedPulse.source_name}</span>`,
      `<h3>${parsedPulse.headline}</h3>`,
      `<p>${parsedPulse.what_happened}</p>`,
      `<p>${parsedPulse.why_it_matters}</p>`,
      note.hidden ? '' : `<p class="${note.className}">${note.text}</p>`,
      `</article>`,
    ].join('');
    assertCleanHtml(renderedSpotlightHtml, `ai-pulse.js (${ch})`);
  }

  // 3. assets/pulse-hub.js: sanitizeStory + buildStoryCard with hype_score: null (and impact_score: null)
  const makeMiniDoc = () => {
    const makeEl = (tag) => {
      const node = {
        tagName: tag.toUpperCase(),
        className: '',
        id: '',
        hidden: false,
        tabIndex: 0,
        style: { cssText: '' },
        dataset: {},
        attrs: new Map(),
        children: [],
        _text: '',
        _html: '',
        setAttribute(k, v) { this.attrs.set(k, String(v)); },
        removeAttribute(k) { this.attrs.delete(k); },
        addEventListener() {},
        append(...kids) { this.children.push(...kids); },
        querySelector(sel) {
          return this.querySelectorAll(sel)[0] || null;
        },
        querySelectorAll(sel) {
          const out = [];
          const match = (el) => {
            if (sel.startsWith('.')) {
              const cls = sel.slice(1);
              return String(el.className || '').split(/\s+/).includes(cls);
            }
            if (sel.includes('data-depth-tab')) return 'depthTab' in (el.dataset || {});
            if (sel.includes('data-depth-panel')) return 'depthPanel' in (el.dataset || {});
            return false;
          };
          const walk = (n) => {
            for (const c of n.children || []) {
              if (match(c)) out.push(c);
              walk(c);
            }
          };
          walk(this);
          return out;
        },
        get textContent() {
          if (this.children.length) return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(' ');
          return this._text;
        },
        set textContent(v) {
          this.children = [];
          this._html = '';
          this._text = String(v);
        },
        get innerHTML() {
          if (this._html) return this._html + this.children.map((c) => c.outerHTML || c.textContent).join('');
          return this.children.length ? this.children.map((c) => (typeof c === 'string' ? c : c.outerHTML)).join('') : this._text;
        },
        set innerHTML(v) {
          this._html = String(v);
          // Populate the expected child hooks inside .depth-shell
          this.children = [
            'p-what', 'p-takeaway', 'p-lab-title', 'p-lab-reason', 'p-lab-link',
            'p-watch', 'p-source-link', 'p-copy-btn', 'p-copy-status',
          ].map((cls) => {
            const child = makeEl('span');
            child.className = cls;
            return child;
          });
        },
        get outerHTML() {
          return `<${tag} class="${this.className}">${this.innerHTML}</${tag}>`;
        },
      };
      return node;
    };
    return { createElement: makeEl };
  };

  const sanitizedHubStory = sanitizeStory({ ...rawPulseStory, hype_score: null, impact_score: null }, scannedTs);
  assert.ok(sanitizedHubStory);
  const hubCard = buildStoryCard(
    { time: scannedTs, story: sanitizedHubStory, options: experimentFor(sanitizedHubStory) },
    'u1',
    'new',
    makeMiniDoc()
  );
  assertCleanHtml(hubCard.outerHTML, 'pulse-hub.js outerHTML');
  assertCleanHtml(hubCard.textContent, 'pulse-hub.js textContent');

  // 4. assets/everyday-loop.js: renderDailyLoopCardDom with hype_score: null across all modes, depths & votes
  const dailyNullScore = {
    date: '2027-01-01',
    loop_number: 408,
    news_cards: {
      big_story: {
        headline: 'Anthropic documents Claude tool-use reliability',
        reality_rating: 'Watch & Wait',
        summary: 'Anthropic shared internal tool-calling error rates across long contexts.',
        why_care: 'Verify tool error recovery on your own prompts.',
        source_url: 'https://claude.com/resources/articles/tool-reliability',
      },
    },
    hype_vs_reality: {
      poll_id: 'loop-408-2027-01-01',
      buzz_label: "Today's big question",
      the_buzz: "Today's big question: What changes once independent evaluations arrive?",
      evidence_badge: 'Confirmed Release',
      the_receipt: 'Anthropic shared internal tool-calling error rates. Boundary check: Confirm rate limits.',
      hype_score: null,
      verdict_framing: "Billy's judgment: Watch & Wait",
    },
    depth_layers: {
      curious: { headline: 'Curious headline', summary: 'Curious summary.', why_care: 'Curious why.' },
      power: { headline: 'Power headline', summary: 'Power summary.', why_care: 'Power why.' },
      builder: { headline: 'Builder headline', summary: 'Builder summary.', why_care: 'Builder why.' },
    },
  };

  const ids = [
    'dailyBigRating', 'dailyBigHeadline', 'dailyBigSummary', 'dailyBigWhy',
    'dailyHypeSplitWrap', 'dailyBuzzPane', 'dailyReceiptPane', 'dailyBuzzLabel',
    'dailyBuzzCopy', 'dailyReceiptBadge', 'dailyReceiptCopy', 'dailyHypePoll',
    'hypeVoteStatus', 'hypeVoteRealBtn', 'hypeVoteOverBtn',
  ];
  const makeSlot = (id) => ({
    id,
    className: '',
    hidden: false,
    textContent: '',
    innerHTML: '',
    attrs: new Map(),
    classList: { toggle() {} },
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
  });

  for (const mode of ['split', 'nohype', 'buzz']) {
    for (const depth of ['curious', 'power', 'builder']) {
      for (const userVote of [null, 'real', 'hype']) {
        const domMap = new Map(ids.map((id) => [id, makeSlot(id)]));
        const ok = renderDailyLoopCardDom((id) => domMap.get(id), dailyNullScore, {
          depth,
          mode,
          userVote,
          jargonMap: new Map([['tool', { term: 'tool', plain_english: 'An external action.' }]]),
        });
        assert.equal(ok, true);
        const combinedHtml = [...domMap.values()]
          .map((el) => `<div id="${el.id}" class="${el.className}">${el.innerHTML || el.textContent}</div>`)
          .join('\n');
        assertCleanHtml(combinedHtml, `everyday-loop.js (${mode}/${depth}/${userVote})`);
        assert.match(domMap.get('hypeVoteStatus').textContent, /Billy’s judgment: Watch & Wait/);
      }
    }
  }
});

test('Package 3 Teach: pulse-hub preserves depth_notes, update_state, previous_revision, and never mislabels discussions as primary', async () => {
  const { sanitizeStory, buildStoryCard } = await import('../assets/pulse-hub.js');
  const { readStories, experimentFor } = await import('../assets/ai-pulse.js');
  const { renderDailyLoopCardDom } = await import('../assets/everyday-loop.js');
  const { classifySourceType, sourceTypeLabel } = await import('../assets/depth-dial.js');

  assert.equal(classifySourceType({ source_url: 'https://news.ycombinator.com/item?id=12345', source_name: 'Hacker News' }), 'discussion');
  assert.equal(sourceTypeLabel({ source_url: 'https://news.ycombinator.com/item?id=12345', source_name: 'Hacker News' }), 'Discussion');
  assert.equal(classifySourceType({ source_url: 'https://claude.com/changelog/rss.xml#c1', source_name: 'Claude Changelog' }), 'official');
  assert.equal(classifySourceType({ source_url: 'https://epoch.ai/blog/test', source_name: 'Epoch AI' }), 'test');

  const scannedTs = Date.parse('2027-01-01T11:00:00Z');
  const sharedRaw = {
    rank: 1,
    category: 'AI Agents',
    accent: 'cyan',
    headline: 'Show HN: Local agent trace debugger',
    what_happened: 'A builder shared an open-source trace inspector for local agent loops.',
    why_it_matters: 'Helps spot tool loops before connecting real accounts.',
    impact_score: 82,
    source_name: 'Show HN',
    source_url: 'https://news.ycombinator.com/item?id=99887766',
    published_at: '2027-01-01T09:30:00Z',
    update_state: 'Updated',
    previous_revision: {
      headline: 'Early trace inspector draft',
      published_at: '2027-01-01T08:00:00Z',
      source_url: 'https://news.ycombinator.com/item?id=99887700',
    },
    lab_prompt: 'When an AI agent loops on a tool call, builders check',
    starter_prompt: 'Inspect this fictional 3-step library return trace and flag the loop.',
    answer_check: 'Expected output: identifies step 2 retry loop cleanly.',
    depth_notes: {
      curious: 'Everyday view: plain-English summary with free first step.',
      power: 'Heavy User view: before/after workflow where older method still wins on 2-min tasks.',
      builder: 'Builder view: primary source Show HN (discussion; v1.0; MIT) reproducible check.',
    },
  };

  // Homepage ai-pulse.js preserves depth_notes, source_type, update_state, and unfinished lab_prompt
  const [homeStory] = readStories([sharedRaw], scannedTs);
  assert.equal(homeStory.source_type, 'discussion');
  assert.equal(homeStory.update_state, 'Updated');
  assert.equal(homeStory.depth_notes.builder, sharedRaw.depth_notes.builder);
  assert.doesNotMatch(homeStory.lab_prompt, /[.!?]$/);

  // /pulse/ hub sanitizeStory preserves depth_notes, update_state, previous_revision, starter_prompt, answer_check
  const hubStory = sanitizeStory(sharedRaw, scannedTs);
  assert.equal(hubStory.source_type, 'discussion');
  assert.equal(hubStory.update_state, 'Updated');
  assert.deepEqual(hubStory.depth_notes, sharedRaw.depth_notes);
  assert.equal(hubStory.previous_revision.source_url, 'https://news.ycombinator.com/item?id=99887700');
  assert.equal(hubStory.starter_prompt, sharedRaw.starter_prompt);
  assert.equal(hubStory.answer_check, sharedRaw.answer_check);

  const makeDoc = () => {
    const mk = (tag) => ({
      tagName: tag.toUpperCase(),
      className: '',
      hidden: false,
      style: { cssText: '' },
      dataset: {},
      attrs: new Map(),
      children: [],
      _text: '',
      _html: '',
      href: '',
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      addEventListener() {},
      append(...kids) { this.children.push(...kids); },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of n.children || []) {
            if (sel.startsWith('.') && String(c.className || '').split(/\s+/).includes(sel.slice(1))) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join(' ') : this._text; },
      set textContent(v) { this.children = []; this._html = ''; this._text = String(v); },
      set innerHTML(v) {
        this._html = String(v);
        this.children = [
          'p-what', 'p-takeaway', 'p-lab-title', 'p-lab-reason', 'p-starter-note',
          'p-lab-link', 'p-watch', 'p-source-link', 'p-prev-rev', 'p-copy-btn', 'p-copy-status',
        ].map((cls) => { const c = mk('span'); c.className = cls; return c; });
      },
    });
    return { createElement: mk };
  };

  // Renders distinctly at all 3 depth levels & labels discussion link accurately (never "Read Primary Source")
  const hubTexts = ['curious', 'power', 'builder'].map((d) => {
    const card = buildStoryCard({ time: scannedTs, story: hubStory, options: experimentFor(hubStory) }, `t-${d}`, '', makeDoc(), d);
    const srcLink = card.querySelector('.p-source-link');
    assert.equal(srcLink.textContent, 'Read Discussion ↗');
    assert.doesNotMatch(srcLink.textContent, /Primary Source/i);
    assert.equal(card.querySelector('.p-prev-rev').hidden, false);
    return card.querySelector('.p-takeaway').textContent;
  });
  assert.equal(new Set(hubTexts).size, 3);

  // Daily Loop renders distinct copy across all 3 depths and labels preset split explicitly as editorial
  const dailyData = {
    news_cards: { big_story: { headline: sharedRaw.headline, reality_rating: 'Watch & Wait', summary: sharedRaw.what_happened, why_care: sharedRaw.why_it_matters } },
    hype_vs_reality: { poll_id: 'p-1', hype_score: 45, buzz_label: "Today's big question", the_buzz: 'Q', evidence_badge: 'Builder Project', the_receipt: 'R' },
    depth_layers: {
      curious: { headline: 'H1', summary: sharedRaw.depth_notes.curious, why_care: 'Everyday why.' },
      power: { headline: 'H2', summary: sharedRaw.depth_notes.power, why_care: 'Heavy User why.' },
      builder: { headline: 'H3', summary: sharedRaw.depth_notes.builder, why_care: 'Builder why.' },
    },
  };
  const dailySummaries = ['curious', 'power', 'builder'].map((d) => {
    const slots = new Map(['dailyBigHeadline', 'dailyBigSummary', 'dailyBigWhy', 'dailyHypePoll', 'hypeVoteStatus'].map((id) => [
      id, { id, textContent: '', innerHTML: '', hidden: false, classList: { toggle() {} }, setAttribute() {} },
    ]));
    renderDailyLoopCardDom((id) => slots.get(id), dailyData, { depth: d, mode: 'split', userVote: null });
    assert.match(slots.get('hypeVoteStatus').textContent, /Billy’s preset split:.*editorial/i);
    return slots.get('dailyBigSummary').innerHTML;
  });
  assert.equal(new Set(dailySummaries).size, 3);
});
