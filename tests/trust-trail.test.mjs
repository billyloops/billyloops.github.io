import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initTrustTrail } from '../assets/trust-trail.js';

// Exercise the public event handler with a small DOM stand-in. No browser or package install required.
function fixture() {
  let dispatch, focus, prompt;
  const root = {
    dataset: {},
    set innerHTML(markup) {
      this.html = markup;
      prompt = {};
    },
    addEventListener(name, listener) {
      assert.equal(name, 'click');
      assert.equal(dispatch, undefined);
      dispatch = listener;
    },
    contains: () => true,
    querySelector(selector) {
      if (selector === '.trail-prompt') return prompt;
      return { focus() { focus = selector; } };
    },
  };
  initTrustTrail(root);
  initTrustTrail(root);
  return {
    get markup() { return prompt.innerHTML ?? root.html; },
    get focused() { return focus; },
    click(trail, pick) {
      assert.ok(this.markup.includes(`data-trail="${trail}"`));
      if (pick !== undefined) assert.ok(this.markup.includes(`data-pick="${pick}"`));
      const button = { dataset: { trail, pick } };
      dispatch({ target: { closest: () => button } });
    },
  };
}

test('the trail starts on demand and returns focus on close', () => {
  initTrustTrail(null);
  const trail = fixture();
  assert.doesNotMatch(trail.markup, /<img/);
  assert.equal(trail.focused, undefined);
  trail.click('start');
  assert.match(trail.markup, /Stop 1 of 3/);
  assert.match(trail.markup, /day1-cafe-ai\.webp/);
  assert.match(trail.markup, /day1-cafe-real\.webp/);
  assert.equal(trail.focused, 'h2');
  trail.click('close');
  assert.equal(trail.focused, 'button');
  assert.match(trail.markup, /Start trail/);
});

test('correct and missed choices get feedback, and replay resets all three decisions', () => {
  const trail = fixture();
  for (const [picks, score] of [[[1, 0, 2], 3], [[0, 1, 0], 0], [[1, 1, 1], 1]]) {
    trail.click('start');
    picks.forEach((pick, step) => {
      assert.match(trail.markup, new RegExp(`Stop ${step + 1} of 3`));
      if (step === 1) assert.match(trail.markup, /\$8\.00.*\$12\.00/);
      if (step === 2) assert.match(trail.markup, /whiteout\.webp/);
      trail.click('pick', pick);
      assert.equal(trail.focused, '.trail-feedback');
      assert.match(trail.markup, [/Trace the source/, /Check the starting number/, /Get a second signal/][step]);
      assert.doesNotMatch(trail.markup, /data-pick=/);
      if (step < 2) trail.click('next');
    });
    assert.match(trail.markup, new RegExp(`Trail complete · ${score} of 3 correct`));
    assert.match(trail.markup, /href="#echoHeading"/);
    assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /id="echoHeading"/);
  }
});
