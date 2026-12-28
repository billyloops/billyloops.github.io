import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { rounds, prompts, order, checkRemix } from '../games/fix-the-prompt/rounds.js';

test('each question has one solution and specific feedback on every miss', () => {
  for (const options of [rounds[0].options,rounds[1].options,...rounds[2].groups.map(g=>g.options)]) {
    assert.equal(options.filter(o=>o.yes).length,1);
    assert.ok(options.every(o=>o.yes||o.note?.length>10));
    for(let turn=0;turn<6;turn++){
      const shuffled=order(options,turn);
      assert.deepEqual(new Set(shuffled),new Set(options));
      assert.equal(shuffled[0],options[turn%options.length]);
    }
  }
});

test('the lighting change and the preservation instruction are independently required', () => {
  assert.equal(checkRemix([]).ready,false);
  assert.equal(checkRemix(['light']).ready,false);
  assert.equal(checkRemix([null,'objects']).ready,false);
  assert.equal(checkRemix(['objects','light']).ready,false);
  for (const [a,b,expected] of [['theater','mood',0],['theater','objects',0],['light','mood',1],['light','objects',-1]]) {
    const result=checkRemix([a,b]);
    assert.equal(result.ready,true);
    assert.equal(result.wrong,expected);
    assert.equal(Boolean(result.note),expected!==-1);
  }
});

test('both rewards include a constraint and are paired with local room photos', () => {
  assert.match(prompts.cozy,/windows.*sofa/);
  assert.match(prompts.movie,/only the lighting/);
  assert.match(prompts.movie,/in place/);
  for (const name of ['cozy','movie']) {
    const image=new URL('../games/fix-the-prompt/'+name+'.webp',import.meta.url);
    assert.equal(readFileSync(image).toString('ascii',8,12),'WEBP');
    assert.ok(statSync(image).size<250000);
  }
});
