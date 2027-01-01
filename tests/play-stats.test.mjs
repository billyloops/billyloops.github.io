import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { bindPlayStats, counter } from '../assets/engagement.js';
import { privacyOptions } from '../assets/engagement-view.js';

const site = 'https://billyloops.com';
const collector = 'https://billyloops-counts.billy-loops.workers.dev/event';

test('game settings expose separate, initially private choices', () => {
  const store = new Map(), sent = [];
  const env = { navigator:{}, localStorage:{
    getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k)
  }, fetch:async (_,req)=>sent.push(req.body) };
  const stats = counter(env,collector,{autoVisit:false});
  const button = {hidden:true};
  bindPlayStats(stats,{querySelectorAll:()=>[button]});
  assert.equal(button.hidden,false);
  assert.equal(typeof button.onclick,'function');
  const controls = () => privacyOptions(stats.snapshot(),stats.learningEnabled());
  assert.match(controls(),/Sharing off/);
  assert.match(controls(),/data-out >/);
  assert.doesNotMatch(controls(),/data-learning/);
  assert.equal(store.size,0);
  stats.setMode('share');
  assert.match(controls(),/data-out checked/);
  assert.match(controls(),/data-learning >/);
  stats.setLearning(true);
  assert.match(controls(),/data-learning checked/);
  stats.setMode('local');
  assert.equal(stats.learningEnabled(),false);
  assert.match(controls(),/Sharing off/);
  assert.deepEqual(sent,[]);
});

test('no sharing control is offered when a privacy signal, storage or preview prevents it', () => {
  for (const [navigator, storage, endpoint] of [
    [{globalPrivacyControl:true},{getItem:()=>collector},collector],
    [{doNotTrack:'1'},{getItem:()=>collector},collector],
    [{},{getItem(){throw Error('storage blocked')}},collector],
    [{},{getItem:()=>collector},''],
    [{},{getItem:()=> 'off'},collector],
  ]) {
    const stats = counter({navigator,localStorage:storage},endpoint,{autoVisit:false});
    const html = privacyOptions(stats.snapshot());
    assert.doesNotMatch(html,/data-out|data-learning|Sharing on/);
    if (stats.snapshot().setting==='blocked') assert.doesNotMatch(html,/data-local/);
  }
});

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch(error) {
  if (error.code!=='MODULE_NOT_FOUND'||process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

async function withGamePage(run) {
  const browser = await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  try {
    const page = await browser.newPage({viewport:{width:375,height:800},serviceWorkers:'block'});
    const events=[], errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if (req.url()===collector) {
        events.push(req.postData());
        return route.fulfill({status:204,headers:{'access-control-allow-origin':site}});
      }
      if (url.origin!==site || req.method()!=='GET') return route.abort();
      // Only the GPU and audio outputs are stubbed. The real controller, game
      // math, eligibility checks and browser locks run against in-memory requests.
      if (url.pathname==='/games/latent-odyssey/world3d.js') {
        return route.fulfill({contentType:'text/javascript',body:'export class LatentWorld3D {renderFrame(){} resize(){}}'});
      }
      if (url.pathname==='/games/latent-odyssey/audio.js') {
        return route.fulfill({contentType:'text/javascript',body:'export class LatentAudioSynth {playResonanceChord(){} updateVector(){}}'});
      }
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (!file.startsWith(process.cwd()+sep)||!/\.(html|js|css|webp|woff2|svg|json)$/.test(file)) return route.abort();
      return route.fulfill({path:file});
    });
    await run(page,events,errors);
  } finally { await browser.close(); }
}

test('a player can opt in on the game page, finish, then opt out without sharing the next game', {
  skip:!chromium && 'Install Playwright to run interaction checks', timeout:90000
}, ()=>withGamePage(async (page,events,errors) => {
    await page.goto(site+'/games/latent-odyssey/');
    const launch=page.locator('button[data-play-stats]'), modal=page.locator('#playStats');
    const share=modal.locator('[data-out]');
    const actions=()=>events.filter(e=>e.includes('/games/'));
    await launch.click();
    assert.equal(await share.isChecked(),false);
    await share.check();
    assert.equal(await modal.locator('[data-learning]').isChecked(),false);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    assert.equal(await launch.evaluate(el=>document.activeElement===el),true);
    assert.deepEqual(actions(),[]);
    await page.locator('#slerpAutoBtn').click();
    await page.locator('#resBanner.is-locked').waitFor();
    assert.ok(actions().every(code=>code.endsWith('/view')));
    await page.locator('#tab-neon-oasis').click();
    await page.evaluate(()=>{
      for (const [name,value] of [['biome',78],['struct',72],['grav',-45]]) {
        const slider=document.getElementById(name+'Slider');
        slider.value=value;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    await page.locator('#resBanner.is-locked').waitFor();
    await page.waitForFunction(()=>localStorage.getItem('billyloops.games.latent.stats.v1')?.includes('"finished":true'));
    await launch.click();
    await modal.locator('.game-days').waitFor();
    assert.match(await modal.locator('.game-days').innerText(),/Latent Odyssey 3D/);
    assert.deepEqual(actions(),['compact/games/latent/view','compact/games/latent/seenstart','compact/games/latent/seenfinish']);
    await page.goto(site+'/red-team/');
    const turns=()=>actions().filter(code=>code.includes('/redTeam/'));
    await page.locator('#resetDefensesBtn').click();
    await page.locator('.rtg-tab').first().click();
    assert.ok(turns().every(code=>code.endsWith('/view')));
    await page.locator('#attackPromptInput').fill('private game notes');
    await page.locator('#fireAttackBtn').click();
    for (const tab of await page.locator('.rtg-tab').all()) {
      assert.ok(!turns().some(code=>code.endsWith('finish')));
      await tab.click();
      await page.locator('#autoHardenBtn').click();
    }
    await page.waitForFunction(()=>localStorage.getItem('billyloops.games.redTeam.stats.v1')?.includes('"finished":true'));
    assert.deepEqual(turns(),['compact/games/redTeam/view','compact/games/redTeam/seenstart','compact/games/redTeam/seenfinish']);
    assert.ok(events.every(code=>!code.includes('private game notes')));
    await launch.click();
    await share.uncheck();
    await page.keyboard.press('Escape');
    await page.goto(site+'/arena/');
    await page.locator('#voteABtn').click();
    await launch.click();
    assert.equal(await share.isChecked(),false);
    assert.equal(actions().length,6);
    assert.deepEqual(errors,[]);
}));

test('the finish invitation is optional, once per browser, and never shares earlier rounds', {
  skip:!chromium && 'Install Playwright to run interaction checks', timeout:90000
}, ()=>withGamePage(async (page,events,errors) => {
  const ask=page.locator('#playInvitation');
  const pref='billyloops.activity.preference.v1';
  const key='billyloops.play.invitation.v1';
  const read=k=>page.evaluate(name=>localStorage.getItem(name),k);
  const playNews=async()=>{
    await page.goto(site+'/play-the-news/');
    await page.locator('#newsStats').waitFor();
    for (let i=0;i<2;i++) {
      await page.locator('#choices button').first().click();
      assert.equal(await ask.count(),0);
      await page.locator('#next').click();
    }
    await page.locator('#score').waitFor();
  };
  await playNews();
  await ask.waitFor();
  assert.equal(await read(pref),null);
  assert.equal(await read(key),'1');
  assert.equal(await page.locator('#score').evaluate(el=>el===document.activeElement),true);
  await ask.getByRole('button',{name:'No thanks'}).click();
  assert.equal(await ask.count(),0);
  assert.equal(await read(pref),null);
  await page.locator('#again').click();
  await page.locator('#choices button').first().waitFor();
  await page.goto(site+'/arena/');
  for (const tab of await page.locator('.ar-tab').all()) {
    await tab.click();
    await page.locator('#voteABtn').click();
  }
  assert.equal(await ask.count(),0);
  assert.deepEqual(events,[]);

  // A fresh browser chooses to review settings and then explicitly opts in.
  await page.evaluate(()=>localStorage.clear());
  await playNews();
  await ask.getByRole('button',{name:'Review settings'}).click();
  const share=page.locator('#playStats [data-out]');
  assert.equal(await share.isChecked(),false);
  assert.equal(await read(pref),null);
  await share.check();
  assert.equal(await read(pref),collector);
  assert.equal(await page.locator('#playStats [data-learning]').isChecked(),false);
  await page.keyboard.press('Escape');
  await page.locator('#playStats').waitFor({state:'detached'});
  assert.deepEqual(events,[]);
  await page.goto(site+'/red-team/');
  for (const tab of await page.locator('.rtg-tab').all()) {
    await tab.click();
    await page.locator('#autoHardenBtn').click();
  }
  await page.waitForFunction(()=>localStorage.getItem('billyloops.games.redTeam.stats.v1')?.includes('"finished":true'));
  assert.equal(await ask.count(),0);
  // The private News round cannot consume or supply the first shared visit.
  assert.deepEqual(events.filter(e=>e.includes('/visit/')),['compact/visit/first']);
  assert.ok(events.some(e=>e.endsWith('/redTeam/seenfinish')));
  assert.ok(!events.some(e=>e.includes('/news/')));
  assert.deepEqual(errors,[]);
}));

test('an existing privacy choice, preview or storage failure suppresses invitations', {
  skip:!chromium && 'Install Playwright to run interaction checks', timeout:90000
}, ()=>withGamePage(async (page, events, errors) => {
  await page.goto(site+'/arena/');
  const results=await page.evaluate(async collector=>{
    const {counter}=await import('/assets/engagement.js');
    const key='billyloops.activity.preference.v1';
    const seen=[];
    for (const scenario of ['off','local','share','page opt-out','GPC','DNT','preview','unavailable','full']) {
      localStorage.clear();
      if (scenario==='page opt-out') localStorage.setItem('billyloops.pages.disabled.v1','1');
      if (['off','local','share'].includes(scenario)) localStorage.setItem(key,{off:'off',local:'',share:collector}[scenario]);
      const env={document,location,navigator:{globalPrivacyControl:scenario==='GPC',doNotTrack:scenario==='DNT'?'1':'0'},
        localStorage,addEventListener:window.addEventListener.bind(window)};
      env.top=env;
      if (scenario==='unavailable') env.localStorage={getItem(){throw Error()}};
      if (scenario==='full') env.localStorage={getItem(){return null},setItem(){throw Error()}};
      const stats=counter(env,scenario==='preview'?'':collector,{autoVisit:false});
      stats.noteGame('arena','finish');
      await import('/assets/play-invitation.js?v=1');
      await new Promise(resolve=>setTimeout(resolve,0));
      if (document.querySelector('#playInvitation') || localStorage.getItem('billyloops.play.invitation.v1')) seen.push(scenario);
    }
    return seen;
  },collector);
  assert.deepEqual(results,[]);
  assert.deepEqual(events,[]);
  assert.deepEqual(errors,[]);
}));
