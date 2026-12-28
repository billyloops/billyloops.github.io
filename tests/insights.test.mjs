import test from 'node:test';
import assert from 'node:assert/strict';
import {counter} from '../assets/engagement.js';
import {shareableCode} from '../assets/engagement-schema.js';
import {gamesReport} from '../analytics/games-report.mjs';
import {validGames} from '../play-the-news/dashboard/games.js';
import {widths, screenComparison, unfinished, funnel, recentReturns, clicks, validInsights} from '../play-the-news/dashboard/insights.js';

function fixture() {
  const sent = [], store = new Map();
  const env = {innerWidth:400,navigator:{}, localStorage:{
    getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k),
  },async fetch(_,options){sent.push(options.body)}};
  return {sent,env,store,stats:counter(env,'https://example.invalid/event',{autoVisit:false})};
}
const localDate = () => {
  const d=new Date();
  return new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())).toISOString().slice(0,10);
};
function check(stats,game,result) {
  const attempt=Symbol();
  for(const step of ['view','finish','check']) stats.noteDaily(game,step,localDate(),result,attempt);
  return attempt;
}
const learning = sent => sent.filter(s=>/\/(checks|resources)\//.test(s));

test('learning needs a second opt-in and never catches up earlier answers or tracks review results',()=>{
  const {stats,sent,env,store}=fixture();
  stats.setLearning(true);
  stats.setMode('share');
  const old=check(stats,'photo',false);
  stats.resource('sheet');
  stats.setLearning(true);
  stats.noteDaily('photo','retry',localDate(),true,old);
  stats.track('checks','claim','right');
  stats.track('resources','key');
  stats.noteReview('source','solo',localDate());
  stats.resource('unknown');
  assert.deepEqual(learning(sent),[]);
  const current=check(stats,'claim',false);
  env.innerWidth=1100;
  for(const token of [Symbol(),current,current]) stats.noteDaily('claim','retry',localDate(),true,token);
  stats.resource('project');
  env.navigator.globalPrivacyControl=true;
  stats.resource('key');
  env.navigator.globalPrivacyControl=false;
  stats.setMode('local');
  stats.setMode('share');
  stats.resource('preview');
  assert.deepEqual(learning(sent),['compact/checks/claim/wrong','compact/checks/claim/recovered','wide/resources/project']);
  assert.ok(![...store.values()].some(s=>s.includes('/checks/')));
  assert.ok(!shareableCode('wide/checks/photo/answerA'));
  assert.ok(!shareableCode('compact/resources/someone'));
});
test('duplicates, withdrawn consent and disabled storage cannot create extra outcomes',()=>{
  const {stats,sent,env}=fixture();
  stats.setMode('share'); stats.setLearning(true);
  check(stats,'claim',true);
  check(stats,'claim',false);
  const attempt=check(stats,'photo',false);
  stats.setLearning(false);
  stats.setLearning(true);
  stats.noteDaily('photo','retry',localDate(),false,attempt);
  stats.clear();
  assert.equal(stats.learningEnabled(),false);
  stats.setLearning(true);
  env.navigator.doNotTrack='1';
  stats.resource('sheet');
  env.navigator.doNotTrack='0';
  env.localStorage.getItem=()=>{throw Error()};
  stats.resource('sheet');
  assert.deepEqual(learning(sent),['compact/checks/claim/right','compact/checks/photo/wrong']);
});

test('report splits widths, excludes open windows and pools counts for accuracy and recovery',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-22')});
  const results=[];
  const add=(lag,code,n)=>results.push({day:new Date(Date.now()-lag*86400000).toISOString().slice(0,10),code,n});
  add(8,'compact/daily/cohort/first',9);
  add(8,'compact/daily/cohort/returned',7);
  add(9,'wide/daily/cohort/first',8);
  add(9,'wide/daily/cohort/returned',2);
  add(15,'compact/daily/cohort/first',2);
  add(15,'compact/daily/cohort/returned',1);
  add(16,'wide/daily/cohort/first',24);
  add(1,'compact/checks/photo/right',3);
  add(1,'wide/checks/photo/wrong',6);
  add(0,'wide/checks/photo/right',1);
  add(0,'compact/resources/sheet',3);
  add(1,'wide/checks/photo/recovered',3);
  add(1,'wide/checks/photo/missed',1);
  add(1,'compact/games/weekly/start',4);
  add(1,'compact/games/weekly/finish',3);
  add(1,'wide/games/weekly/start',12);
  add(1,'wide/games/weekly/finish',6);
  add(1,'wide/private',9388);
  const report=await gamesReport({prepare:()=>({all:()=>({results})})});
  const {days,updated}=report;
  assert.ok(validInsights(days,validGames,updated));
  assert.ok(!JSON.stringify(report).includes('9388'));
  assert.equal(recentReturns(days,7).rate,30);
  assert.equal(recentReturns(days,7).pending,9);
  assert.equal(recentReturns(days.slice(0,9),7).rate,null);
  assert.equal(recentReturns(widths(days,'wide'),7).rate,25);
  assert.equal(funnel(days,'photo').accuracy,40);
  assert.equal(funnel(days,'photo').recovery,75);
  assert.equal(funnel(days,'claim').accuracy,null);
  assert.equal(clicks(days).sheet,3);
  assert.deepEqual(screenComparison(days,'weekly').map(v=>v.completion),[75,50]);
  assert.deepEqual(unfinished(4,3),{open:1,rate:25});
  assert.deepEqual(unfinished(3,4),{open:null,rate:null});
  days[0].widths.wide.insights.first=-1;
  assert.ok(!validInsights(days,validGames,updated));
});
