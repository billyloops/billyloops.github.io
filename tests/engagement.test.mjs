import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {counter, clean} from '../assets/engagement.js';
import {encode, summarize, loopholeTotals} from '../assets/engagement-schema.js';
import {renderStats, privacyOptions} from '../assets/engagement-view.js';
import worker from '../analytics/worker.mjs';

const endpoint = 'https://counts.example.org/event';
const storageKey = 'billyloops.activity.v1';
function browser() {
  const data = new Map(), sent = [];
  return {
    data, sent, innerWidth:390, navigator:{},
    localStorage: {
      getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k),
    },
    async fetch(...args){sent.push(args);},
  };
}

test('only finite event codes survive storage, aggregation and malformed inputs', () => {
  assert.equal(encode('wide','exit','hand','play'),'wide/exit/hand/play');
  for (const invalid of [['start','hand/secret'],['exit','hand/play'],['step','llm','play'],
    ['share','duel','secret'],['visit','return',{}],['quick','toString'],['complete','hand',null]]) {
    assert.equal(encode('wide',...invalid),null);
  }
  const values = {'wide/start/walk':3,'wide/complete/walk':-1,personal:'never'};
  const days = {'2026-02-25':values,'2026-01-01':values,'2026-02-31':values,'2030-01-02':values};
  assert.deepEqual(clean({days,last:Infinity},Date.parse('2026-03-12')),{
    days:{'2026-02-25':{'wide/start/walk':3}},last:0,
  });
});

test('session boundaries, local summaries, width groups, disabling and clearing', () => {
  const env=browser();
  let c=counter(env);
  c.track('start','duel');
  c.track('step','duel','engineer');
  c.track('exit','duel','engineer');
  c.track('share','duel','download');
  c.track('complete','sketch','secret');
  env.innerWidth=1280;
  c=counter(env);
  c.track('lab','arm');
  const stored = JSON.parse(env.data.get(storageKey));
  stored.last-=31;
  env.data.set(storageKey,JSON.stringify(stored));
  c=counter(env);
  const {days}=c.snapshot();
  const sum=summarize(days);
  assert.equal(sum('visit'),2);
  assert.equal(sum('visit/return'),1);
  assert.equal(sum('step/duel/play'),1);
  assert.equal(sum('exit/duel/engineer'),1);
  assert.equal(sum('share/duel/download'),1);
  assert.equal(summarize(days,'compact')('lab/arm'),0);
  assert.equal(summarize(days,'wide')('lab/arm'),1);
  c.setMode('off');
  c.track('start','duel');
  assert.equal(summarize(c.snapshot().days)('start/duel'),1);
  c.clear();
  assert.deepEqual(c.snapshot().days,{});
  assert.equal(env.sent.length,0);
});

test('no sharing by default, after revocation, under GPC/DNT or if storage fails', () => {
  const env=browser(), c=counter(env,endpoint);
  c.track('start','walk');
  c.setMode('share');
  assert.deepEqual(env.sent,[]);
  c.track('complete','walk');
  c.track('share','walk','not-an-action');
  assert.deepEqual(env.sent.map(([,o])=>o.body),['compact/visit/first','compact/complete/walk']);
  const [url,opts]=env.sent[1];
  assert.equal(url,endpoint);
  assert.equal(opts.referrerPolicy,'no-referrer');
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.body,'compact/complete/walk');
  c.setMode('local');
  c.track('start','walk');
  c.setMode('share');
  for (const privacy of [{globalPrivacyControl:true},{doNotTrack:'1'}]) {
    env.navigator=privacy;
    c.track('start','walk');
    assert.equal(c.snapshot().setting,'blocked');
  }
  env.navigator={};
  env.localStorage=null;
  c.track('start','walk');
  assert.equal(c.snapshot().temporary,true);
  assert.equal(env.sent.length,2);
  for(const disabled of [undefined,'http://x.com/event','https://x.com/event?q=foo','https://x.com/other']) {
    const b=browser(), counts=counter(b,disabled);
    counts.setMode('share');
    counts.track('lab','arm');
    assert.equal(b.sent.length,0);
  }
});

test('dashboard renders mixed result actions and filters before rendering by width', () => {
  const days = {today:{
    'compact/start/duel':2, 'compact/complete/duel':1,
    'compact/share/duel/copy':1, 'compact/share/duel/download':2,
    'wide/share/duel/share':4, 'compact/exit/duel/discover':1,
    'wide/start/<x>':5,
  }};
  const view = renderStats(days,'compact');
  assert.match(view,/1 \/ 2 · 50%/);
  assert.match(view,/Copied challenges 1 · Downloads 2 · Share actions 0/);
  assert.match(view,/0 views · 1 exit/);
  assert.match(renderStats(days,'all'),/Share actions 4/);
  assert.doesNotMatch(renderStats(days,'wide'),/<x>/);
});

test('collector validates events and authenticates reports against the actual SQLite schema', async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
  const env={REPORT_TOKEN:'test'.repeat(10), DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({run:()=>stmt.run(...args)}),run:()=>stmt.run(),all:()=>({results:stmt.all()})};
  }}};
  const send = (body,headers={})=>worker.fetch(new Request(endpoint,{
    method:'POST',body,headers:{'Content-Length':String(body.length),Origin:'https://billyloops.com',...headers},
  }),env);
  const report = token=>worker.fetch(new Request('https://counts.example.org/report',{
    headers:{Authorization:'Bearer '+token},
  }),env);
  const code='wide/start/playground';
  assert.equal((await send(code)).status,503);
  env.COLLECTION='enabled';
  assert.equal((await send(code,{Origin:'https://elsewhere.example'})).status,403);
  assert.equal((await send(code,{'Sec-GPC':'1'})).status,403);
  assert.equal((await send(code+'/private')).status,400);
  assert.equal((await send(code)).status,204);
  assert.equal((await send(code)).status,204);
  assert.equal((await report('wrong')).status,401);
  const result=await (await report(env.REPORT_TOKEN)).json();
  assert.equal(result.all.missions.playground.starts,2);
  assert.equal(result.compact.missions.playground.starts,0);
  assert.equal(result.wide.missions.playground.views.play,2);
  for (const key of ['begin','finish','download','open','home','game','lesson']) {
    assert.equal((await send('compact/lesson/loophole/'+key)).status,204);
  }
  assert.equal((await send('compact/lesson/loophole/purchase')).status,400);
  assert.equal((await send('wide/start/loophole')).status,204);
  for (const code of ['compact/bundle/racing','wide/bundle/loophole','wide/bundle/loophole']) {
    assert.equal((await send(code)).status,204);
  }
  assert.equal((await send('wide/bundle/purchase')).status,400);
  const stats=await (await report(env.REPORT_TOKEN)).json();
  assert.deepEqual(stats.all.bundle,{loophole:2,racing:1,total:3});
  assert.deepEqual(stats.compact.bundle,{loophole:0,racing:1,total:1});
  const sources=db.prepare('SELECT * FROM bundle_daily ORDER BY day DESC').all();
  assert.equal(sources.length,30);
  assert.deepEqual({...sources[0],day:null},{day:null,from_loophole:2,from_racing:1});
  assert.deepEqual(stats.all.loophole, {
    plays:1,tutorialStarts:1,tutorialCompletions:1,pdfOpens:1,downloadRequests:1,
    classfulClicks:3,sources:{home:1,game:1,lesson:1},
  });
  assert.equal(stats.wide.loophole.classfulClicks,0);
  assert.equal(stats.compact.loophole.plays,0);
  assert.deepEqual(Object.values(stats.loopholeByDayUTC),[stats.all.loophole]);
  const rows=db.prepare('SELECT * FROM loophole_daily ORDER BY day DESC').all();
  assert.equal(rows.length,30);
  assert.deepEqual({...rows[0],day:null},{day:null,game_starts:1,tutorial_starts:1,tutorial_finishes:1,pdf_opens:1,download_clicks:1,from_home:1,from_game:1,from_lesson:1,classful_clicks:3});
  env.STAGING_DB=env.DB;
  assert.equal((await send(code)).status,503);
  delete env.DB;
  assert.equal((await send(code)).status,403);
  assert.equal((await send(code,{Origin:'https://billyloops-preview.invalid'})).status,204);
  db.exec("INSERT INTO daily VALUES('2000-01-01','wide/start/hand',100)");
  await worker.scheduled({},env);
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,11);
});

test('Loophole activity uses existing consent, never uploads past actions and excludes PDF previews from downloads',()=>{
  const env=browser(), stats=counter(env,endpoint);
  stats.track('lesson','loophole','open');
  assert.equal(env.sent.length,0);
  stats.setMode('share');
  stats.track('lesson','loophole','download');
  assert.deepEqual(env.sent.map(([,req])=>req.body),['compact/visit/first','compact/lesson/loophole/download']);
  stats.setMode('off');
  stats.track('lesson','loophole','game');
  const result=loopholeTotals(summarize(stats.snapshot().days));
  assert.equal(result.pdfOpens,1);
  assert.equal(result.downloadRequests,1);
  assert.equal(result.classfulClicks,0);
});

test('the two game pages attribute the same bundle to distinct sources',()=>{
  for(const [slug,source] of [['neural-racing','racing'],['loophole-bot','loophole']]){
    const html=readFileSync(new URL('../games/'+slug+'/index.html',import.meta.url),'utf8');
    assert.ok(html.includes('href="https://classful.com/product/ai-games-bundle-loophole-bot-neural-racing-2-printable-stem-lessons-for-grades-6-8/" data-bundle="'+source+'"'));
    assert.equal(html.split('data-bundle=').length,2);
    assert.ok(html.includes('Get both lessons &amp; save $1.99'));
    assert.ok(html.includes('id="lessonStats"'));
  }
  const view=renderStats({'2026-12-27':{'wide/bundle/loophole':2,'wide/bundle/racing':1}},'wide');
  assert.match(view,/3 clicks/);
  assert.match(view,/From Neural Racing.*>1</);
});

function featuredGame({path='/games/loophole-bot/',hash='#featured',search='',referrer='https://billyloops.com/'}={}) {
  const env=browser();
  env.location={origin:'https://billyloops.com',pathname:path,hash,search};
  env.document={referrer};
  env.history={replaceState(state,title,url){
    assert.equal(url,path);
    env.location.hash='';
  }};
  return env;
}
test('the featured card counts one actual prediction per referral, separate from the trial',()=>{
  for (const width of [390,1240]) {
    const env=featuredGame({referrer:'https://billyloops.com/index.html?test=1'});
    env.innerWidth=width;
    const c=counter(env,endpoint);
    assert.equal(env.location.hash,'');
    c.setMode('share');
    c.track('lesson','loophole','choicestart');
    assert.deepEqual(env.sent,[]);
    c.track('lesson','loophole','begin');
    c.track('lesson','loophole','finish');
    c.track('lesson','loophole','begin');
    counter(env,endpoint).track('lesson','loophole','begin');
    const layout=width<760?'compact':'wide';
    const emitted=env.sent.map(([,options])=>options.body);
    assert.deepEqual(emitted,['visit/first','lesson/loophole/begin','launch/loophole','lesson/loophole/finish',
      'lesson/loophole/begin','lesson/loophole/begin'].map(code=>layout+'/'+code));
    assert.equal(summarize(c.snapshot().days)('launch/loophole'),1);
    assert.match(renderStats(c.snapshot().days),/From the featured challenge/);
  }
});
test('homepage credit excludes direct, external, QA and other links',()=>{
  for(const options of [{hash:''},{hash:'#tutorial'},{search:'?mode=choice'},{search:'?mode=guided'},
    {referrer:''},{referrer:'https://other.example/'},{referrer:'https://billyloops.com/teachers/'},{path:'/'}]){
    const env=featuredGame(options),c=counter(env,endpoint);
    c.setMode('share');
    c.track('lesson','loophole','begin');
    assert.equal(summarize(c.snapshot().days)('launch/loophole'),0);
  }
});
test('private, blocked or local predictions never send or backfill a featured launch',()=>{
  for (const mode of ['local','preview','gpc','dnt','off']) {
    const env=featuredGame(),c=counter(env,mode==='preview'?'':endpoint);
    if(mode==='off')c.setMode('off');
    if(mode==='gpc')env.navigator.globalPrivacyControl=true;
    if(mode==='dnt')env.navigator.doNotTrack='1';
    c.track('lesson','loophole','begin');
    assert.equal(summarize(c.snapshot().days)('launch/loophole'),['local','preview'].includes(mode)?1:0);
    assert.deepEqual(env.sent,[]);
    env.navigator={};c.setMode('share');
    c.track('lesson','loophole','begin');
    assert.ok(!env.sent.some(([,options])=>options.body.endsWith('/launch/loophole')));
  }
});

test('each game credits one featured start, never a page load or replay',()=>{
  for (const [game, path] of [['loophole','/games/loophole-bot/'],['prompt','/games/fix-the-prompt/']]){
    const env=featuredGame({path});
    const c=counter(env,endpoint);
    assert.equal(env.location.hash,'');
    assert.equal(summarize(c.snapshot().days)('arcade'),0);
    c.setMode('share');
    for (const action of ['start','retry','finish','start','replay']) c.track('arcade',game,action);
    counter(env,endpoint).track('arcade',game,'start');
    const sum=summarize(c.snapshot().days);
    assert.equal(sum('arcade/'+game+'/start'),3);
    assert.equal(sum('arcade/'+game+'/home'),1);
    assert.equal(sum('bottrial'),0);
    assert.deepEqual(env.sent.map(([,o])=>o.body),
      ['compact/visit/first', ...['start','home','retry','finish','start','replay','start'].map(a=>'compact/arcade/'+game+'/'+a)]);
  }
});

test('game starts from unrelated links, changed consent or disabled tracking cannot earn featured credit later',()=>{
  for (const [game, path] of [['loophole','/games/loophole-bot/'],['prompt','/games/fix-the-prompt/']]){
    for (const settings of [{hash:''},{search:'?mode=guided'},{referrer:''},
        {referrer:'https://elsewhere.example/'},{referrer:'https://billyloops.com/practice/'}]) {
      const c=counter(featuredGame({path,...settings}),'');
      c.track('arcade',game,'start');
      assert.equal(summarize(c.snapshot().days)('arcade/'+game+'/home'),0);
    }
    for(const mode of ['local','off','dnt','gpc']){
      const env=featuredGame({path}),c=counter(env,endpoint);
      if(mode==='off')c.setMode('off');
      if(mode==='dnt')env.navigator.doNotTrack='1';
      if(mode==='gpc')env.navigator.globalPrivacyControl=true;
      c.track('arcade',game,'start');
      assert.deepEqual(env.sent,[]);
      env.navigator={};
      c.setMode('share');
      c.track('arcade',game,'start');
      assert.deepEqual(env.sent.map(([,o])=>o.body),['compact/visit/first','compact/arcade/'+game+'/start']);
      assert.equal(summarize(c.snapshot().days)('arcade/'+game+'/home'),mode==='local'?1:0);
    }
  }
});

test('both cards link to the featured games, share one local stats panel and preserve layout filters',()=>{
  const html=readFileSync(new URL('../index.html', import.meta.url),'utf8');
  assert.match(html,/id="featured-game"/);
  for (const path of ['loophole-bot','fix-the-prompt']) {
    assert.ok(html.includes('href="games/'+path+'/#featured"'));
    const game=readFileSync(new URL('../games/'+path+'/index.html',import.meta.url),'utf8');
    assert.match(game,/href="..\/..\/#featured-game"/);
  }
  const env=featuredGame({path:'/games/fix-the-prompt/'}),c=counter(env,'');
  c.setMode('share');
  for (const action of ['start','finish','copymovie','copycozy']) c.track('arcade','prompt',action);
  env.innerWidth=1300;
  c.track('arcade','loophole','start');
  assert.deepEqual(env.sent,[]);
  const {days}=c.snapshot();
  for(const [key,counts] of [['all',[1,1]],['compact',[0,1]],['wide',[1,0]]]){
    const panel=renderStats(days,key,'arcade');
    assert.ok(panel.includes('Starts</th><td>'+counts[0]+'</td><td>'+counts[1]+'</td>'));
    assert.ok(panel.includes('Prompt copies</th><td>—</td><td>'+(2*counts[1])+'</td>'));
  }
});

test('Agent Safety Scores require distinct revocable permission and cannot enter local play stats', () => {
  const env=browser(), stats=counter(env,endpoint,{autoVisit:false});
  const controls=()=>privacyOptions(stats.snapshot(),stats.learningEnabled(),stats.scoresEnabled());
  stats.setScores(true);
  assert.doesNotMatch(controls(), /data-agent-scores/);
  stats.setMode('share');
  assert.match(controls(), /data-agent-scores >/);
  stats.agentScore(80);
  stats.track('newslab','labagent','scoreq');
  assert.equal(env.sent.length,0);
  stats.setScores(true);
  assert.match(controls(), /data-agent-scores checked/);
  stats.agentScore(100);
  assert.deepEqual(env.sent.map(([,opts])=>opts.body),['compact/newslab/labagent/scoreu']);
  assert.deepEqual(stats.snapshot().days,{});
  env.navigator={doNotTrack:'1'};
  stats.agentScore(95);
  env.navigator={};
  stats.setMode('local');
  stats.setMode('share');
  assert.equal(stats.scoresEnabled(),false);
  stats.agentScore(90);
  stats.setScores(true);
  stats.clear();
  assert.equal(stats.scoresEnabled(),false);
  assert.equal(env.sent.length,1);
});

test('a private homepage visit cannot replace or classify a shared game visit', t=>{
  const minute = 60_000;
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-01T12:00:00Z')});
  const env=browser();
  env.document={visibilityState:'visible'};
  const home=counter(env,endpoint);
  home.track('start','walk');
  t.mock.timers.tick(2*minute);
  env.innerWidth=1000;
  const game=counter(env,endpoint,{autoVisit:false});
  game.setMode('share');
  game.track('lesson','loophole','choicestart'); // This comparison stays local.
  assert.deepEqual(env.sent,[]);
  game.noteGame('xray','start');
  game.noteGame('xray','finish');
  const again=counter(env,endpoint);
  again.noteGame('xray','start');
  assert.deepEqual(env.sent.map(([,o])=>o.body),[
    'wide/visit/first','wide/games/xray/view','wide/games/xray/seenstart','wide/games/xray/seenfinish',
  ]);
  assert.equal(summarize(again.snapshot().days)('visit'),1);
  t.mock.timers.tick(29*minute);
  env.innerWidth=390;
  again.track('lesson','loophole','choicefinish');
  assert.equal(env.sent.length,4);
  t.mock.timers.tick(minute);
  again.gameView('alignment');
  assert.deepEqual(env.sent.slice(4).map(([,o])=>o.body),['compact/visit/return','compact/games/alignment/view']);
  assert.equal(summarize(again.snapshot().days)('visit'),1);
  t.mock.timers.tick(29*minute);
  again.gameView('scam');
  t.mock.timers.tick(minute);
  again.gameView('weekly');
  assert.equal(env.sent.filter(([,o])=>o.body.includes('/visit/')).length,2);
});

test('revocation, clearing, expiry and write failures do not revive visit history', t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-01T12:00:00Z')});
  const env=browser(), stats=counter(env,endpoint,{autoVisit:false});
  const action=()=>stats.track('start','hand');
  const visits=()=>env.sent.map(([,o])=>o.body).filter(c=>c.includes('/visit/'));
  stats.setMode('share');
  action();
  for (const mode of ['local','off']) {
    stats.setMode(mode);
    assert.equal(JSON.parse(env.data.get(storageKey)).lastShared,undefined);
    t.mock.timers.tick(31*60_000);
    action();
    const count=env.sent.length;
    stats.setMode('share');
    assert.equal(env.sent.length,count);
    action();
  }
  stats.clear();
  assert.equal(env.data.has(storageKey),false);
  action();
  t.mock.timers.tick(30*86_400_000);
  action();
  assert.deepEqual(visits(),Array(5).fill('compact/visit/first'));
  t.mock.timers.tick(31*60_000);
  env.localStorage.setItem=()=>{throw Error('storage unavailable')};
  action();
  assert.equal(env.sent.length,10);
  assert.equal(stats.snapshot().temporary,true);
});
