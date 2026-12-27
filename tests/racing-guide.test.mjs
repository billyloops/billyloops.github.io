import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drive,train,LENGTH} from '../assets/racing-engine.js';
const read=name=>readFileSync(new URL('../games/neural-racing/'+name,import.meta.url));
test('guided prediction, comparison and printable answer key match the full game',()=>{
  const training=train();
  let r;do{r=training.next()}while(!r.done);
  const results=[[2,'Loop'],[2,'S-curves'],[3,'S-curves']].map(([g,t])=>{
    const run=drive(r.value[g],t);
    return [run.last.checkpoints, Number(run.seconds.toFixed(2)),run.last.alive];
  });
  assert.equal(LENGTH,19);
  assert.deepEqual(results,[[34,19,true],[12,6.27,false],[43,19,true]]);
});
test('racing offers the free worksheet and game alongside the paid lab',()=>{
  const html=read('index.html').toString();
  assert.match(html,/href="#tutorial"/);
  assert.match(html,/href="..\/..\/#mission=racing"/);
  assert.ok(html.includes('href="https://classful.com/product/neural-racing-ai-lab-sensor-experiment-graphing-data-analysis-grades-6-9/"'));
  assert.ok(html.includes('Buy on Classful · $5.99'));
  assert.equal(html.split('classful.com/product/').length,2);
  assert.match(html,/href="Neural-Racing-Preview.pdf" download/);
  assert.equal(read('Neural-Racing-Preview.pdf').toString('ascii',0,5),'%PDF-');
  for(const f of ['sheet.webp','hero.webp'])assert.equal(read(f).toString('ascii',8,12),'WEBP');
});
