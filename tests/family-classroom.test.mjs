import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {familyTrails} from '../assets/scam-detective.js';
import {predict} from '../passport/lumi/model.js';

const read=(name,encoding='utf8')=>readFileSync(new URL('../teachers/family-adventures/'+name,import.meta.url),encoding);
const lessons=JSON.parse(read('lessons.json'));
const hub=read('index.html');

test('Five classroom lessons follow the family map, including the original game rules',()=>{
  assert.deepEqual(Object.keys(lessons),familyTrails.map(t=>t.host.toLowerCase()));
  for (const {host,badge,title} of familyTrails) {
    const id=host.toLowerCase();
    const lesson=lessons[id];
    assert.equal(lesson.adventure,title);
    assert.equal(lesson.host,host);
    assert.equal(lesson.badge,badge);
    assert.equal(lesson.minutes,10);
    assert.equal(lesson.options.length,3);
    assert.equal(new Set(lesson.options).size,3);
    assert.ok(Number.isInteger(lesson.answer) && lesson.options[lesson.answer]);
    for (const k of ['goal','title','sourceTitle','source','claim','question','task','explanation','model',
      'discussion','probe','exit','solution','rubric','cue','extension']) assert.ok(lesson[k]?.trim(),id+' / '+k);
    assert.notEqual(lesson.exit,lesson.question);
    assert.ok(hub.includes('href="#'+id+'"'));
    const panel=hub.split('id="'+id+'"')[1].split('</article>')[0];
    for (const url of [`/teachers/present/?adventure=${id}`,`./${id}-student.pdf`,`./${id}-key.pdf`,'/passport/#'+badge])
      assert.ok(panel.includes('href="'+url+'"'),url);
    for (const field of ['title','goal','task','discussion','cue','extension'])
      assert.ok(panel.includes(lesson[field].replaceAll('&','&amp;')),id+' / '+field);
    assert.ok(!panel.includes(lesson.solution));
  }
  const {lumi,kip}=lessons;
  const sky=stars=>predict({stars,few:'Lagoon',many:'Sunset'}).color;
  assert.equal(lumi.options[lumi.answer],sky(8));
  assert.ok(lumi.solution.includes(sky(4)));
  assert.match(kip.source,/at least 30 gates/);
  const scores=kip.claim.match(/\d+/g).map(Number);
  assert.ok(scores[0]+scores[1]>scores[2]+scores[3]);
  assert.ok(Math.min(...scores.slice(0,2))<30 && Math.min(...scores.slice(2))>=30);
  assert.equal(kip.options[kip.answer],'Orbit only');
});

test('Print sets have matching page counts, one page per individual file and teacher-only action links',()=>{
  function pdf(name,n) {
    assert.ok(hub.includes('href="./'+name+'"'),name);
    const text=read(name,'latin1');
    assert.ok(text.startsWith('%PDF-') && text.trim().endsWith('%%EOF'),name);
    assert.equal(text.match(/\/Type\s*\/Page\b/g)?.length,n,name);
    assert.match(text,/\/FontFile2\b/);
    return text;
  }
  const count=Object.keys(lessons).length;
  const keys=pdf('teacher-pack.pdf',count);
  assert.doesNotMatch(pdf('student-pack.pdf',count),/\/URI\b/);
  for (const [id,{badge}] of Object.entries(lessons)) {
    assert.doesNotMatch(pdf(id+'-student.pdf',1),/\/URI\b/);
    for (const key of [keys,pdf(id+'-key.pdf',1)]) {
      assert.ok(key.includes('https://billyloops.com/teachers/present/?adventure='+id));
      assert.ok(key.includes('https://billyloops.com/passport/#'+badge));
    }
  }
});

test('The pack chooser and projector collect no answers and do not track participants',()=>{
  const all=hub+read('packs.js')+read('../present/index.html')+read('../present/project.js');
  assert.doesNotMatch(all,/localStorage|sessionStorage|sendBeacon|page-view\.js|engagement\.js|<form|<input|<textarea|document\.cookie/);
  assert.doesNotMatch(read('packs.js'),/fetch\(|\.innerHTML|window\.open/);
  assert.ok(!/https?:/.test(read('lessons.json')));
});
