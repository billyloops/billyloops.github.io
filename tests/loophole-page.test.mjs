import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial, train} from '../assets/loophole-model.js';

const asset = file => readFileSync(new URL('../games/loophole-bot/' + file, import.meta.url));
const html = asset('index.html').toString();
test('Loophole landing keeps direct play, a free printable and a separate paid lesson', () => {
  assert.match(html, /rel="canonical" href="https:\/\/billyloops.com\/games\/loophole-bot\/"/);
  assert.match(html, /href="..\/..\/#mission=loophole"/);
  assert.match(html, /href="Loophole-Bot-Lumi-Sample.pdf" download/);
  assert.equal(asset('Loophole-Bot-Lumi-Sample.pdf').toString('ascii',0,5),'%PDF-');
  assert.equal(html.match(/href="https:\/\/classful.com\//g).length,2);
  for (const name of ['../../assets/family-game-night-v1.webp','warmup.webp']) assert.equal(asset(name).toString('ascii',8,12),'WEBP');
});
test('the tutorial predictions and worked example track the actual training model',()=>{
  const run = once => {
    const model = train({...initial(),once});
    model.learn(1400);
    return model.replay();
  };
  const first = run(false), second = run(true);
  assert.equal(first.farming,true);
  assert.equal(first.path.at(-1).score-first.path[first.loop].score,8);
  assert.equal(second.won,true);
  assert.equal(second.path.length-1,11);
  assert.equal(second.path.at(-1).score,39);
});
