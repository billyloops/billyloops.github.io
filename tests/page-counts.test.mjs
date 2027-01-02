import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {source,countPage,choice,paths,sources} from '../assets/page-counts.js';
import worker from '../analytics/pages.mjs';

const origin='https://billyloops.com', staging='https://billyloops-preview.invalid';
const read=name=>readFileSync(new URL('..'+name,import.meta.url),'utf8');
function browser(){
  const sent=[], prefs=new Map();
  const env={navigator:{},location:new URL(origin+'/play-the-news/?utm_source=unknown#private'),
    document:{referrer:'https://www.google.com/search?q=private',visibilityState:'visible'},
    localStorage:{getItem:k=>prefs.get(k)??null},async fetch(...args){sent.push(args)}};
  env.top=env;
  return {sent,prefs,env};
}
test('only fixed labels, no cookies, referrer, path or user text in the request',async()=>{
  const {sent,env}=browser();
  await countPage(env);
  assert.deepEqual(sent,[['https://billyloops-page-counts.billy-loops.workers.dev/view',{
    method:'POST',body:'news/google',credentials:'omit',referrerPolicy:'no-referrer',
    redirect:'error',cache:'no-store',keepalive:true
  }]]);
  assert.equal(source('https://gemini.google.com/private'),'ai');
  assert.equal(source('https://google.com.attacker.invalid/'),'other');
  assert.equal(source('https://notreddit.com/'),'other');
  assert.equal(source('https://www.billyloops.com/'),'internal');
  assert.equal(source('https://chatgpt.com/c/private'),'chatgpt');
  assert.equal(source(''),'direct');
  assert.equal(source('about:blank'),'direct');
});
test('opt-out, explicit local stats, privacy signals, inaccessible storage and previews pause counts',()=>{
  for(const change of [
    (e,p)=>p.set(choice,'off'),
    ...['','off','unknown'].map(v=>(e,p)=>p.set('billyloops.activity.preference.v1',v)),
    e=>e.navigator.globalPrivacyControl=true,e=>e.navigator.doNotTrack='yes',e=>e.doNotTrack='1',
    e=>e.localStorage.getItem=()=>{throw Error()},e=>e.document.visibilityState='hidden',
    e=>e.document.prerendering=true,e=>e.navigator.webdriver=true,e=>e.top={},
    e=>e.location=new URL('http://localhost/'), e=>e.location.search='?mode=test',
    e=>e.location.pathname='/play-the-news/dashboard/'
  ]){
    const {env,prefs,sent}=browser();
    change(env,prefs);
    countPage(env);
    assert.equal(sent.length,0);
  }
});
test('one include and privacy link per eligible document, excludes sensitive surfaces',()=>{
  assert.equal(paths.size,59);
  for(const path of paths.keys()){
    const html=read(path+'index.html');
    assert.equal(html.split('/assets/page-view.js').length,2,path);
    assert.match(html,/href="\/page-privacy\/"/);
  }
  for(const p of ['parents','family','teachers/present','page-privacy','play-the-news/dashboard']){
    assert.doesNotMatch(read('/'+p+'/index.html'),/page-view\.js/);
  }
});
test('Import maps precede the first module on every counted game page',()=>{
  for (const path of paths.keys()) {
    const html=read(path+'index.html');
    const map=html.indexOf('<script type="importmap">');
    if (map<0) continue;
    const first=html.search(/<(?:script\b[^>]*type=["']module["']|link\b[^>]*rel=["']modulepreload["'])/i);
    assert.ok(map<first, path+' must resolve imports before the page counter starts loading');
  }
});
test('staging uses atomic, separate page and source totals and fails closed',async()=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec(read('/analytics/schema.sql'));
  const db={
    prepare:q=>({bind:code=>()=>sql.prepare(q).run(code)}),
    batch:stmts=>{sql.exec('BEGIN');stmts.forEach(s=>s());sql.exec('COMMIT')}
  };
  const post=(body,headers={},env={STAGING_DB:db},path='/view')=>worker.fetch(new Request('https://example.invalid'+path,{
    method:'POST',body,headers:{Origin:staging,'Content-Type':'text/plain','Content-Length':String(body.length),...headers}
  }),env);
  for(const p of paths.values()){
    for(const s of sources)assert.equal((await post(p+'/'+s)).status,204);
  }
  assert.equal(sql.prepare("SELECT n FROM daily WHERE code='pv/page/news'").get().n,sources.length);
  assert.equal(sql.prepare("SELECT n FROM daily WHERE code='pv/source/google'").get().n,paths.size);
  for(const bad of ['private/google','news/https://example.com','news/google/detail','home/private','news/__proto__']){
    assert.equal((await post(bad)).status,400);
  }
  for(const h of [{Origin:origin},{DNT:'1'},{'Sec-GPC':'1'},{Referer:origin},{Cookie:'a=b'}]){
    assert.equal((await post('news/google',h)).status,403);
  }
  for(const env of [{},{DB:db},{DB:db,STAGING_DB:db,COLLECTION:'enabled'}]){
    assert.equal((await post('news/google',{},env)).status,503);
  }
  assert.equal((await post('news/google',{},undefined,'/view?token=x')).status,404);
  assert.equal(sql.prepare('SELECT count(*) AS total FROM daily').get().total,paths.size+sources.length);
  sql.close();
});

test('every teacher guide sends one distinct allowlisted code and respects privacy settings',async()=>{
  const hub=read('/teachers/index.html');
  const guides=JSON.parse(hub.split('application/ld+json">')[1].split('</script>')[0]).hasPart;
  assert.equal(guides.length,12);
  assert.equal(new Set(paths.values()).size,paths.size);
  const codes=new Set();
  for(const {url} of guides){
    const {sent,env,prefs}=browser();
    env.location=new URL(url+'index.html?private=123#name');
    await countPage(env);
    assert.equal(sent.length,1,url);
    const code=paths.get(new URL(url).pathname);
    assert.match(code,/^[a-z]+$/);
    assert.equal(sent[0][1].body,code+'/google');
    codes.add(code);
    prefs.set(choice,'off');
    await countPage(env);
    prefs.clear();
    env.navigator.globalPrivacyControl=true;
    await countPage(env);
    assert.equal(sent.length,1);
  }
  assert.equal(codes.size,12);
});

test('Creator Studio counts the public hub but excludes shared games',async()=>{
  const {sent,env}=browser();
  env.location=new URL(origin+'/creator-studio/#challenges');
  await countPage(env);
  assert.equal(sent[0][1].body,'creator/google');
  env.location.hash='#play=private';
  await countPage(env);
  assert.equal(sent.length,1);
});

test('archive loads share only the briefing label and respect privacy settings',async()=>{
  const {sent,env,prefs}=browser();
  env.location=new URL(origin+'/briefing/archive/');
  await countPage(env);
  env.location=new URL(origin+'/briefing/archive/2026-12-25/index.html');
  await countPage(env);
  env.navigator.globalPrivacyControl=true;
  await countPage(env);
  env.navigator.globalPrivacyControl=false;
  prefs.set(choice,'1');
  await countPage(env);
  prefs.clear();
  env.location=new URL(origin+'/briefing/archive/private/');
  await countPage(env);
  assert.deepEqual(sent.map(([,opts])=>opts.body),['briefing/google','briefing/google']);
});
