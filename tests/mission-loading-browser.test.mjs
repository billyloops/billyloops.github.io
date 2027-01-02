import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {resolve, sep} from 'node:path';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}
const options = {timeout:90000, skip:!chromium && 'Install Playwright for mission lifecycle checks'};
const root = resolve(import.meta.dirname,'..');
const origin = 'https://billyloops.com';
let browser;
test.after(()=>browser?.close());
const collector = 'https://billyloops-counts.billy-loops.workers.dev/event';

// Exercise the real consent and game-day adapters. Serve only the checkout and
// intercept the attempted requests in a fresh, offline context for each game.
async function fixture(t, {day='2026-12-29',width=1200,sharing=true}={}) {
  browser ??= await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  const page = await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',
    offline:true,serviceWorkers:'block',timezoneId:'UTC'});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  t.after(async()=>{ await page.context().close(); assert.deepEqual(errors,[]); });
  await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
  await page.addInitScript(({collector,sharing})=>{
    if (sharing) localStorage.setItem('billyloops.activity.preference.v1',collector);
    window.events = [];
    const request = window.fetch;
    window.fetch = (url,options)=>{
      if (url !== collector) return request(url,options);
      window.events.push(options.body.replace(/^(compact|wide)\//,''));
      return Promise.resolve(new Response(null,{status:204}));
    };
  },{collector,sharing});
  await page.route('**/*', route=>{
    const req=route.request(), url=new URL(req.url());
    const file=resolve(root,'.'+url.pathname,url.pathname.endsWith('/')?'index.html':'');
    if (req.method()!=='GET' || req.resourceType()==='media' || url.origin!==origin ||
        !file.startsWith(root+sep) || !existsSync(file)) return route.abort();
    if (url.pathname==='/assets/page-view.js') return route.fulfill({contentType:'text/javascript',body:''});
    return route.fulfill({path:file});
  });
  return page;
}

const sent = page=>page.evaluate(()=>window.events);
const until = (page,code)=>page.waitForFunction(code=>window.events.includes(code),code);

for (const path of ['/missions/fool-the-hand/','/#mission=hand']) {
  test('Failed loads earn no start or exit, retry counts once at '+path,options,async t=>{
    const page=await fixture(t,{width:path.includes('#') ? 1200 : 390});
    const requests=[];
    await page.route('**/assets/sorter.js*',route=>{
      requests.push(route.request().url());
      return requests.length===1 ? route.abort() : route.fallback();
    });
    await page.goto(origin+path,{waitUntil:'domcontentloaded'});
    const retry=page.locator('#missionBody [role=alert] button');
    await retry.waitFor();
    assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
    await retry.click();
    const game=page.locator('#missionBody');
    await game.getByRole('button',{name:/Broken/}).first().click();
    for (const step of ['test','add-1','yes']) await game.locator('[data-pick="'+step+'"]').click();
    await until(page,'games/hand/seenfinish');
    assert.match(await game.innerText(),/Keep → Recycle/);
    assert.equal(requests.length,2);
    assert.notEqual(requests[0], requests[1], 'A failed module URL may be cached until reload');
    assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')).sort(),
      ['start/hand','games/hand/view','games/hand/seenstart','complete/hand','games/hand/seenfinish'].sort());
  });

  test('Missing tile styles cannot earn a start. Retry restores tappable tiles at '+path,options,async t=>{
    const page=await fixture(t,{width:390});
    let available=false;
    await page.route('**/assets/sorter.css*',route=>available ? route.fallback() : route.abort());
    await page.goto(origin+path,{waitUntil:'domcontentloaded'});
    const game=page.locator('#missionBody');
    const retry=game.getByRole('button',{name:/Retry|Try again/});
    await retry.waitFor();
    assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
    available=true;
    await retry.click();
    const tile=game.getByRole('button',{name:/Broken/}).first();
    await tile.waitFor();
    assert.ok((await tile.boundingBox()).height>=40);
    await tile.click();
    await until(page,'games/hand/seenstart');
    assert.equal((await sent(page)).filter(code=>code==='start/hand').length,1);
  });

  test('A failed dependency offers a manual reload after retry at '+path,options,async t=>{
    const page=await fixture(t);
    let available=false;
    await page.route('**/assets/sorter-art.js*',route=>available ? route.fallback() : route.abort());
    await page.goto(origin+path,{waitUntil:'domcontentloaded'});
    const game=page.locator('#missionBody');
    await game.getByRole('button',{name:/Retry|Try again/}).click();
    const reload=game.getByRole('button',{name:'Reload page'});
    await reload.waitFor();
    assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
    available=true;
    await reload.click();
    await game.locator('.sorter-body').waitFor();
    await until(page,'games/hand/seenstart');
    assert.equal(page.url(),origin+path);
    assert.equal((await sent(page)).filter(code=>code==='start/hand').length,1);
  });
}

test('Missing dialog styles leave Close usable and a later open restores the toolbar',options,async t=>{
  const page=await fixture(t,{width:390});
  let available=false;
  await page.route('**/assets/missions.css*',route=>available ? route.fallback() : route.abort());
  await page.goto(origin+'/');
  await page.evaluate(()=>location.hash='#mission=hand');
  await page.locator('#missionBody [role=alert]').waitFor();
  const close=page.locator('#missionClose');
  assert.ok((await close.boundingBox()).width>=36);
  await close.click();
  await page.waitForFunction(()=>!location.hash);
  assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
  available=true;
  await page.evaluate(()=>location.hash='#mission=hand');
  await until(page,'games/hand/seenstart');
  for(const id of ['missionClose','missionReset']) {
    const bounds=await page.locator('#'+id).boundingBox();
    assert.ok(bounds.width>=36 && bounds.height>=40);
  }
  await close.click();
  assert.equal((await sent(page)).filter(code=>code==='start/hand').length,1);
});

test('Restart during a slow standalone load mounts only the current tab once',options,async t=>{
  const page=await fixture(t);
  const pending=Promise.withResolvers();
  await page.route('**/assets/sorter.js*',route=>pending.resolve(route));
  await page.goto(origin+'/missions/fool-the-hand/',{waitUntil:'domcontentloaded'});
  const route=await pending.promise;
  await page.click('#missionReset');
  await page.click('#view-discover');
  assert.deepEqual(await sent(page),[]);
  await route.fallback();
  await until(page,'games/hand/seenstart');
  assert.equal((await sent(page)).filter(code=>code==='start/hand').length,1);
  assert.ok(await page.isVisible('#missionBody [data-pick=engineer]'));
});

test('Closing a loading mission cancels its start and exit. Reopening respects a new opt-out',options,async t=>{
  const page=await fixture(t);
  const pending=Promise.withResolvers();
  await page.route('**/assets/sorter.js*',route=>pending.resolve(route),{times:1});
  await page.goto(origin+'/#mission=hand',{waitUntil:'domcontentloaded'});
  const route=await pending.promise;
  await page.click('#missionClose');
  await route.fallback();
  await page.evaluate(async url=>{ await import(url); },route.request().url());
  assert.equal(await page.locator('#missionBody').innerHTML(),'');
  assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
  await page.evaluate(()=>{
    localStorage.setItem('billyloops.activity.preference.v1','off');
    location.hash='#mission=hand';
  });
  await page.waitForSelector('#missionBody .sorter-body');
  await page.click('#missionClose');
  assert.deepEqual((await sent(page)).filter(code=>code.includes('/hand')),[]);
});

test('A covered claim waits for the solved Compass to close, even after the tab hides',options,async t=>{
  const page=await fixture(t);
  await page.goto(origin+'/#mission=compass',{waitUntil:'domcontentloaded'});
  const mission=page.locator('#missionBody');
  const claim=page.locator('#hallucinationList button').first();
  await claim.waitFor();
  await mission.locator('[data-fx=snap]').click();
  for(const name of ['Tokyo','Japan','France','Paris'])
    await mission.getByRole('button',{name:new RegExp(name)}).first().click();
  await until(page,'games/compass/seenfinish');
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.deepEqual((await sent(page)).filter(code=>code.includes('/claim/')),[]);
  await page.click('#missionClose');
  await until(page,'daily/claim/view');
  await claim.press('Enter');
  await until(page,'games/claim/seenfinish');
  const events=await sent(page);
  assert.equal(events.filter(code=>code==='games/compass/seenfinish').length,1);
  assert.ok(!events.some(code=>code.startsWith('exit/compass/')));
  assert.deepEqual(events.filter(code=>code.startsWith('games/claim/')),
    ['games/claim/view','games/claim/seenstart','games/claim/seenfinish']);
});

test('A photo stays uncounted while a second modal still covers it',options,async t=>{
  const page=await fixture(t,{day:'2027-01-01'});
  await page.goto(origin+'/#mission=racing',{waitUntil:'domcontentloaded'});
  await until(page,'games/racing/seenstart');
  await page.locator('#pickPhotoA:enabled').waitFor();
  await page.evaluate(()=>{
    document.querySelector('#missionClose').click();
    document.querySelector('#supportModal').showModal();
  });
  await until(page,'exit/racing/play');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual((await sent(page)).filter(code=>code.includes('/photo/')),[]);
  await page.keyboard.press('Escape');
  await until(page,'daily/photo/view');
  await page.click('#pickPhotoA');
  await until(page,'games/photo/seenfinish');
  assert.deepEqual((await sent(page)).filter(code=>code.startsWith('games/photo/')),
    ['games/photo/view','games/photo/seenstart','games/photo/seenfinish']);
});

test('Opt-in alone is silent. Dismissing settings can reveal a daily choice without earning a play',options,async t=>{
  const page=await fixture(t,{day:'2027-01-01',width:390,sharing:false});
  await page.goto(origin+'/');
  const photo=page.locator('#pickPhotoA:enabled');
  await photo.waitFor();
  await page.keyboard.press('Control+k');
  await page.fill('#cmdSearch','stats');
  await page.keyboard.press('Enter');
  await page.locator('#playStats [data-out]').check();
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.ok(await page.locator('#playStats').isVisible());
  assert.deepEqual(await sent(page),[]);
  await page.keyboard.press('Escape');
  await until(page,'games/photo/view');
  assert.ok(await photo.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }));
  assert.deepEqual(await sent(page),['visit/first','games/photo/view']);
  await photo.click();
  await until(page,'games/photo/seenfinish');
  assert.deepEqual((await sent(page)).filter(code=>code.startsWith('games/photo/')),
    ['games/photo/view','games/photo/seenstart','games/photo/seenfinish']);
});

for (const outcome of ['late','blocked','no WebGL']) {
  test('Prompt X-Ray keeps passage checks and one finish when rendering is interrupted ('+outcome+')',options,async t=>{
    const page=await fixture(t,{width:390});
    const viewer=Promise.withResolvers();
    let requested=0;
    await page.route('**/prompt-xray/rag3d.js*',route=>{
      requested++;
      viewer.resolve(route);
    });
    if(outcome==='no WebGL') await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl') ? null : get.call(this,type,...args);
      };
    });
    await page.goto(origin+'/prompt-xray/');
    assert.equal(requested,0,'The prompt editor needs no 3D downloads');
    await page.press('#tab-rag','Enter');
    const route=await viewer.promise;
    await page.press('#topKSlider','End');
    const shown=await page.locator('#ragRanked .px-chunk-head').count();
    assert.ok(shown>0);
    assert.equal(shown,await page.locator('#ragChunkList .is-hit').count());
    await page.locator('#ragChunkList button').first().click();
    await until(page,'games/xray/seenfinish');
    const score=await page.innerText('#ragGroundingPill');
    const selected=await page.innerText('#sourceCheck');
    assert.match(selected,/selected/);
    if(outcome==='late'){
      await route.fulfill({contentType:'text/javascript',body:`export class RagVector3DViewer {
        updateRetrievalState(result){window.matches=result.hits.length}
        render(){} resize(){}
      }`});
      await page.locator('#ragPreview').waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>window.matches),shown);
    } else {
      if(outcome==='blocked') await route.abort();
      else await route.fallback();
      await page.getByText(/3D unavailable/).waitFor();
    }
    assert.equal(await page.innerText('#sourceCheck'),selected);
    assert.equal(await page.innerText('#ragGroundingPill'),score);
    assert.equal(await page.locator('#ragChunkList button[aria-pressed=true]').count(),1);
    assert.deepEqual((await sent(page)).filter(code=>code.startsWith('games/xray/')),
      ['games/xray/view','games/xray/seenstart','games/xray/seenfinish']);
  });
}
