import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../assets/search-catalog.js?v=mission36';
import {createSearch} from '../assets/discovery.js?v=mission36';
import {MISSION_PATHS, LAB_PATHS} from '../assets/routes.js';

const search=createSearch();
const first=query=>search(query).items[0]?.href;

test('Search ranks the requested destination and resource type ahead of related materials',()=>{
  for (const [href,queries] of [
    ['/#daily-challenge',['daily challenge','today’s challenge','60 second quiz']],
    ['/teachers/',['teachers','classroom','teacher resources','6th grade','lesson plans']],
    ['/teachers/ai-literacy-challenge/',['AI literacy','5-day challenge','5day AI literacy','five day']],
    ['/teachers/ai-games-and-worksheets/',['classroom games','games and worksheets']],
    ['/teachers/student-pack.pdf',['work sheets','printables','worksheets','student sheets','PDF']],
    ['/teachers/teacher-pack.pdf',['answer keys','teacher keys']],
    ['/teachers/ai-voice-scams/',['AI VOICE SCAMS','voice scam lesson','voice scams']],
    ['/teachers/voice-student.pdf',['voice scam worksheet','spot the scam worksheet','voice student PDF']],
    ['/teachers/voice-key.pdf',['voice scams answer key']],
    ['/teachers/present/?activity=voice',['voice scams slides']],
    ['/spot-the-scam/',['voice scam game','scam','Scams']],
    ['/games/',['artificial intelligence games','AI games for kids']],
    ['/games/robo-kitchen/',['Robo-Kitchen 3D','kitchen robot']],
    ['/family/mission/',['robot','robots','family mission','build a robot','rescue robot','weekly family mission','teamwork','co-op','Pip rescue robot']],
    ['/games/pip-makes-a-friend/',['Pip','Byte','Pip Makes a Friend']],
    ['/weekly/',['weekly','weekly challenge']],
    ['/game-night/weekly/',['weekly game night']],
    ['/passport/#scam-detective',['Scam Detective','Káia’s scam detective']],
    ['/passport/lumi/',['Lumi postcard']],
    ['/passport/vega/',['Vega room']],
  ]) for (const query of queries) assert.equal(first(query),href,query);
});

test('All five names lead to their playable adventure, game, lesson, printables and slides',()=>{
  const lessons=JSON.parse(readFileSync('teachers/family-adventures/lessons.json','utf8'));
  for (const [name,lesson] of Object.entries(lessons)) {
    const paths=search(name).items.map(item=>item.href);
    assert.equal(paths[0],'/passport/#'+lesson.badge);
    assert.ok(paths.includes('/family/#'+name));
    assert.equal(first(name+' game'),catalog.find(c=>c.host===name && c.kind==='Game').href);
    assert.equal(first(name+' lesson'),'/teachers/family-adventures/#'+name);
    assert.equal(first(name+' worksheet'),'/teachers/family-adventures/'+name+'-student.pdf');
    assert.equal(first(name+' slides'),'/teachers/present/?adventure='+name+'&week=1');
  }
});

test('Common misspellings are explained and never suggest a control or a file action',()=>{
  const find=createSearch([{group:'Controls',label:'Toggle sound'},{group:'Inspect',label:'Inspect signal.json'}]);
  for(const [typo,href] of [
    ['scma detective','/passport/#scam-detective'],['Kiaa','/passport/#scam-detective'],
    ['Lummi','/passport/#creative-ai-explorer'],['workshet','/teachers/student-pack.pdf'],
    ['techer','/teachers/'],['nerual racng','/games/neural-racing/'],
    ['halucination','/hallucination-hunter/'],
  ]) {
    const {items,correction}=find(typo);
    assert.ok(correction,typo);
    assert.equal(items[0].href,href,typo);
    assert.ok(items.every(item=>item.href?.startsWith('/')));
  }
  for (const unknown of ['toggel sond','inspcet siganl.json','1234567890','???','<img src=x onerror=alert(1)>']) {
    assert.equal(find(unknown).items.length,0,unknown);
  }
  assert.equal(find('toggle sound').items[0].label,'Toggle sound');
  assert.equal(find('signal.json').items[0].label,'Inspect signal.json');
});

test('A canonical game, lab or mission keeps exactly one result with its original launch action',()=>{
  const commands=[...Object.values(MISSION_PATHS),...Object.values(LAB_PATHS)].map(href=>({
    href,group:'Explore',label:'Open this experiment',run:()=>href
  }));
  const find=createSearch(commands);
  for (const {href,run} of commands) {
    const label=catalog.find(c=>c.href===href).label;
    const matches=find(label).items.filter(c=>c.href===href);
    assert.equal(matches.length,1,label);
    assert.equal(matches[0].run,run,label);
    assert.equal(find('').items.filter(c=>c.href===href).length,1,label);
  }
});
