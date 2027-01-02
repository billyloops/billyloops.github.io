import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
import {gamesReport} from '../analytics/games-report.mjs';
import {games} from '../assets/engagement-schema.js';
import {shiftDate} from '../play-the-news/dashboard/launch-model.js';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code!=='MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

// Exercise the real report shape in a completely intercepted browser context.
async function fixture(t) {
  const results=[];
  const add=(day,code,n)=>results.push({day,code,n});
  for (let i=0;i<14;i++) {
    const day=shiftDate('2026-12-30',i);
    for (const id of Object.keys(games)) {
      const base=id==='news' && i<7;
      const [start,finish,back]=base?[40,32,18]:[10,4,1];
      const prefix='compact/'+(id==='news'?'news/':'games/'+id+'/');
      for (const [k,n] of Object.entries({start,finish,return:back,view:start+1,seenstart:start,seenfinish:finish}))
        add(day,prefix+k,n);
    }
  }
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-14T12:13:00Z')});
  try { return await gamesReport({prepare:()=>({all:()=>({results})})}); }
  finally { t.mock.timers.reset(); }
}

test('Private release review uses existing authorization, preserves scope, exports and clears on lock', {
  timeout:90000, skip:!chromium && 'Install Playwright to run the dashboard check',
}, async t=>{
  const data=await fixture(t);
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const origin='https://billyloops.com';
  const client='https://billyloops-counts.billy-loops.workers.dev/games-report';
  const placeholder='synthetic-dashboard-test';
  try {
    const page=await browser.newPage({viewport:{width:1366,height:880},serviceWorkers:'block'});
    const errors=[],unexpected=[];
    let reports=0,deny=false;
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),auth=req.headers().authorization;
      if(req.method()==='OPTIONS' && req.url()===client)
        return route.fulfill({status:204,headers:{'access-control-allow-origin':origin,
          'access-control-allow-headers':'authorization','access-control-allow-methods':'GET'}});
      if(req.method()==='GET' && req.url()===client && auth==='Bearer '+placeholder) {
        reports++;
        return route.fulfill({status:deny?401:200,headers:{'access-control-allow-origin':origin},json:deny?{}:data});
      }
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(auth||req.method()!=='GET'||url.origin!==origin||!file.startsWith(process.cwd()+sep)){
        unexpected.push(url.pathname);
        return route.abort();
      }
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/play-the-news/dashboard/#launch');
    const signIn=async()=>{
      await page.fill('#key',placeholder);
      await page.click('#unlock');
    };
    assert.equal(await page.locator('#launch').isVisible(),false);
    await signIn();
    await page.waitForSelector('.lr-wrapper[open]');
    assert.equal(await page.locator('.lr-row').count(),Object.keys(games).length);
    assert.match(await page.textContent('.lr-title'),/1 to review/);
    assert.match(await page.textContent('.lr-method'),/Latest two settled weeks once both weeks fall entirely after the change/);
    assert.match(await page.locator('.lr-row').first().innerText(),/Play the News/);
    assert.equal(await page.locator('#key').inputValue(),'');
    for(const width of [1366,900,760,390,320]) {
      await page.setViewportSize({width,height:880});
      const overflow=await page.locator('#launch').evaluate(el=>el.scrollWidth-el.clientWidth);
      const control=await page.locator('.lr-mode').boundingBox();
      assert.ok(control.width>203,'The longer range label is cut off at '+width+'px');
      assert.ok(overflow<=1,'Release review overflows by '+overflow+'px at '+width+'px');
    }
    await page.selectOption('#period','7');
    await page.selectOption('#width','compact');
    await page.selectOption('.lr-mode','latest');
    await page.selectOption('select[aria-label="Game status"]','review');
    assert.equal(await page.locator('.lr-row').count(),1);
    await page.click('.lr-row summary');
    assert.match(await page.textContent('.lr-advice'),/Matched views/);
    assert.match(await page.textContent('.lr-row'),/280 → 70/);
    await page.selectOption('#game','news');
    assert.equal(await page.locator('.lr-row').count(),1);
    assert.match(await page.textContent('.lr-title'),/Review/);
    const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#launch button')]);
    assert.match(dl.suggestedFilename(),/release-news-compact-2026-12-30-to-2027-01-12/);
    const csv=await readFile(await dl.path(),'utf8');
    assert.equal(csv.trim().split('\r\n').length,2);
    assert.match(csv,/"news","Play the News","compact"/);
    assert.ok(!csv.includes(placeholder));
    await page.selectOption('#width','wide');
    assert.match(await page.textContent('.lr-title'),/no shared plays/);
    assert.equal(reports,1);
    await page.click('#lock');
    assert.equal(await page.locator('#launch').innerHTML(),'');
    assert.equal(await page.isVisible('#launch'),false);
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    deny=true;
    await signIn();
    await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('not accepted'));
    assert.equal(await page.locator('#launch').innerHTML(),'');
    assert.equal(reports,2);
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
