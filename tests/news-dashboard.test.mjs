import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../analytics/worker.mjs';
import {summary,validReport,csv} from '../play-the-news/dashboard/metrics.js';

const origin = 'https://billyloops.com';
const key = 'unit-test-placeholder'.repeat(2);
const admin = 'test-other-secret'.repeat(3);
const endpoint = 'https://example.invalid/news-report';
function get(env, token, site=origin, method='GET', url=endpoint) {
  const headers = {Origin:site};
  if (token) headers.Authorization='Bearer '+token;
  return worker.fetch(new Request(url,{method,headers}),env);
}
test('report denies missing, incorrect and unrelated credentials before SQL and forbids other origins',async()=>{
  let reads=0;
  const env={DB:{prepare(){reads++;throw Error();}},NEWS_DASHBOARD_KEY:key,REPORT_TOKEN:admin};
  for(const token of [null,admin,key+'x']) assert.equal((await get(env,token)).status,401);
  assert.equal((await get({...env,NEWS_DASHBOARD_KEY:undefined},key)).status,401);
  assert.equal((await get({...env,NEWS_DASHBOARD_KEY:admin},admin)).status,401);
  assert.equal((await get(env,key,origin,'GET','https://example.invalid/report')).status,401);
  assert.equal((await get(env,key,origin,'POST')).status,405);
  assert.equal((await get(env,key,origin,'GET',endpoint+'?access=bad')).status,400);
  assert.equal((await get(env,key,origin,'GET',endpoint.replace('https','http'))).status,403);
  const disallowed=await get(env,key,origin+'.example.com');
  assert.equal(disallowed.status,403);
  assert.equal(disallowed.headers.get('Access-Control-Allow-Origin'),null);
  const preflight=await get(env,null,origin,'OPTIONS');
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'),'Authorization');
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(reads,0);
});
test('news key returns only bounded aggregate rows and never grants general report access',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
  db.exec("INSERT INTO daily VALUES('2026-12-28','wide/news/start',3),('2026-12-28','wide/news/finish',2),('2026-12-28','wide/start/hand',12345)");
  // Fixed clock in the test database, independent of the current build date.
  db.function('date',{varargs:true},(base,delta='0 days')=>{
    const ms=Date.parse(base==='now'?'2027-01-03':base)+parseInt(delta)*86400000;
    return new Date(ms).toISOString().slice(0,10);
  });
  const binding={prepare:sql=>({all:()=>({results:db.prepare(sql).all()})})};
  const env={NEWS_DASHBOARD_KEY:key,DB:binding};
  const res=await get(env,key);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('Cache-Control'),'no-store');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
  const report=await res.json();
  assert.ok(validReport(report));
  assert.equal(report.days.length,7);
  assert.deepEqual(report.days.at(-1),{day:'2026-12-28',players:3,finishes:2,
    completion_pct:66.7,next_day_returns:0,next_day_return_pct:0});
  assert.equal(report.days[1].next_day_returns,null);
  assert.equal((await get({...env,STAGING_DB:binding},key,'https://billyloops-preview.invalid')).status,503);
});
test('pooled rates, pending days and CSV handle zero, blank and uneven daily counts',()=>{
  const days=[
    {day:'2027-01-05',players:5,finishes:4,completion_pct:80,next_day_returns:null,next_day_return_pct:null},
    {day:'2027-01-03',players:8,finishes:6,completion_pct:75,next_day_returns:3,next_day_return_pct:37.5},
    {day:'2027-01-02',players:2,finishes:0,completion_pct:0,next_day_returns:0,next_day_return_pct:0}
  ];
  assert.deepEqual(summary(days),{plays:15,finishes:10,eligible:10,returns:3,completion:66.7,retention:30});
  assert.equal(summary(days.slice(0,1)).retention,null);
  assert.equal(summary([]).completion,null);
  assert.equal(csv(days).split('\r\n')[1],'2027-01-05,5,4,80,,');
  assert.ok(!validReport({updated:'2027-01-01',days:[{...days[0],day:'=invalid'}]}));
});
