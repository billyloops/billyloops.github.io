import test from 'node:test';
import assert from 'node:assert/strict';
import {championProgress, displayDate, nickname} from '../passport/champion.js';
import {familyTrails} from '../assets/scam-detective.js';
import {PASSPORT_BADGES} from '../assets/passport-store.js';

test('Only the five specific family badges unlock the certificate, without a new stamp or state mutation',()=>{
  const other=PASSPORT_BADGES.filter(b=>b.category!=='Family Adventure');
  for (let mask=0;mask<32;mask++) {
    const state={earned:Object.fromEntries(other.map(b=>[b.id,'2030-01-01']))};
    let remaining=0;
    familyTrails.forEach(({badge,key},i)=>{
      if (mask & (1<<i)) state.earned[badge]='2026-12-2'+i;
      else { state[key]=2; remaining++; }
    });
    const before=structuredClone(state);
    assert.deepEqual(championProgress(state),{remaining,completed:remaining?null:'2026-12-24'});
    assert.deepEqual(state,before);
  }
});

test('Returning champions get the last original family date, even after a replay or time zone change',()=>{
  const state={earned:{'scam-detective':'2028-02-29','ai-investigator':'2027-10-02',
    'creative-ai-explorer':'2028-02-28','ai-design-master':'2027-12-31','ai-racing-champion':'2028-01-31'}};
  for (const trail of familyTrails) trail.advance(state,2);
  const {completed}=championProgress(state);
  assert.equal(completed,'2028-02-29');
  assert.equal(displayDate(completed),'February 29, 2028');
});

test('Missing or invalid passport dates cannot produce a certificate',()=>{
  assert.equal(championProgress(null).remaining,5);
  const earned=Object.fromEntries(familyTrails.map(t=>[t.badge,'2026-12-29']));
  for (const bad of [undefined,null,'2026-02-29','2026-13-01','2026-05-00','2026-1-1',true,[],{},'2026-01-01T00:00Z']) {
    earned['ai-design-master']=bad;
    assert.deepEqual(championProgress({earned}),{remaining:1,completed:null});
  }
});

test('Optional nicknames allow handwriting, accents and non-Latin scripts without hidden direction overrides',()=>{
  assert.equal(nickname('   '),'');
  assert.equal(nickname('  Zoe\u0308   星  '),'Zoë 星');
  assert.equal(nickname('أمل'),'أمل');
  assert.equal(nickname('A\u202eB\u0000C'),'ABC');
});
