import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code!=='MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

const origin='https://billyloops.com';
const options={timeout:120000,skip:!chromium && 'Install Playwright for site search checks'};

async function visit(t,path,width) {
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const errors=[], requests=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  const page=await browser.newPage({
    viewport:{width,height:720},hasTouch:width<600,serviceWorkers:'block',reducedMotion:'reduce'
  });
  page.on('pageerror',e=>errors.push(e.message));
  // All requests stop at the checkout. Do not submit test activity or load remote embeds.
  await page.route('**/*',route=>{
    const request=route.request(), url=new URL(request.url());
    requests.push(request.url()+' '+(request.postData()||''));
    const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(request.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep) || !existsSync(file)) {
      return route.abort();
    }
    if (url.pathname==='/assets/page-view.js') return route.fulfill({contentType:'text/javascript',body:''});
    return route.fulfill({path:file});
  });
  await page.goto(origin+path,{waitUntil:'domcontentloaded'});
  assert.ok(!requests.some(s=>s.includes('search-catalog.js')));
  const button=page.locator('#cmdPill'), field=page.locator('#cmdSearch');
  return {page,requests,button,field};
}

test('Phone search is reachable, local, typo tolerant and links directly to a character adventure',options,async t=>{
  const {page,requests,button,field}=await visit(t,'/',320);
  const bounds=await button.boundingBox();
  assert.ok(bounds.width>=44 && bounds.height>=44 && bounds.x+bounds.width<=320);
  await button.tap();
  await field.waitFor();
  const first=page.locator('#cmdOption0');
  assert.equal(await first.getAttribute('aria-label'),'Today’s daily challenge, Play');
  await field.fill('unique35zz <img src=unsafe>');
  assert.ok(await page.isVisible('#cmdEmpty'));
  assert.equal(await page.locator('#cmdPalette img').count(),0);
  assert.equal(await field.getAttribute('aria-activedescendant'),null);
  assert.ok(!requests.some(s=>s.includes('unique35zz')));
  assert.ok(!await page.evaluate(()=>JSON.stringify([{...localStorage},{...sessionStorage}]).includes('unique35zz')));
  await page.locator('#cmdSuggestions button').filter({hasText:'Kaia'}).tap();
  assert.equal(await first.getAttribute('href'),'/passport/#scam-detective');
  await field.fill('workshet');
  assert.match(await page.innerText('#cmdMatches'),/worksheet/);
  assert.equal(await first.getAttribute('href'),'/teachers/student-pack.pdf');
  await field.fill('Lummi');
  await page.setViewportSize({width:320,height:360});
  assert.ok(await page.evaluate(()=>{
    const box=document.querySelector('#cmdPalette');
    const list=document.querySelector('#cmdList');
    return box.getBoundingClientRect().bottom<=innerHeight && list.clientHeight>=52 &&
      box.scrollWidth===box.clientWidth && list.scrollWidth===list.clientWidth;
  }));
  // A layout change can arrive before visualViewport.resize. Keep results
  // on screen with both a stale larger measurement and a smaller keyboard.
  const heights=await page.locator('#cmdPalette').evaluate(box=>{
    const before=box.style.getPropertyValue('--search-height');
    const samples=[720,320].map(value=>{
      box.style.setProperty('--search-height',value+'px');
      const list=box.querySelector('#cmdList');
      return {limit:Math.min(value,innerHeight),bottom:box.getBoundingClientRect().bottom,results:list.clientHeight};
    });
    box.style.setProperty('--search-height',before);
    return samples;
  });
  for(const {bottom,limit,results} of heights) {
    assert.ok(bottom<=limit && results>=52, JSON.stringify({bottom,limit,results}));
  }
  assert.equal(await first.getAttribute('href'),'/passport/#creative-ai-explorer');
  await first.tap();
  await page.waitForURL(origin+'/passport/#creative-ai-explorer');
});

test('Keyboard navigation, inspector, mission actions and the daily challenge survive search',options,async t=>{
  const {page,button,field}=await visit(t,'/',1280);
  await button.focus();
  await page.keyboard.press('Control+k');
  await field.waitFor();
  assert.ok(await field.evaluate(el=>el===document.activeElement));
  await field.fill('AI voice scams');
  await field.press('ArrowDown');
  assert.equal(await field.getAttribute('aria-activedescendant'),'cmdOption1');
  assert.equal(await page.getAttribute('#cmdOption1','href'),'/teachers/voice-student.pdf');
  await field.press('ArrowUp');
  assert.equal(await page.getAttribute('#cmdOption0','aria-selected'),'true');
  await field.press('Escape');
  assert.ok(await button.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('/');
  await field.fill('Inspect signal.json');
  await field.press('Enter');
  await page.waitForSelector('#cmdCopy:enabled');
  assert.equal(await page.innerText('#cmdPath'),'/assets/signal.json');
  await page.click('#cmdBack');
  await field.fill('Neural racing');
  assert.equal(await page.locator('#cmdList [data-launch="racing"]').count(),1);
  await field.press('Enter');
  await page.waitForSelector('#mission[open][data-mission="racing"]');
  await page.click('#missionClose');
  await button.click();
  await field.fill('daily challenge');
  await field.press('Enter');
  await page.waitForURL(origin+'/#daily-challenge');
});

test('Game Night on a phone opens the same search and sends a lesson to the correct page',options,async t=>{
  const {page,button,field}=await visit(t,'/game-night/',375);
  await button.tap();
  await field.fill('daily challenge');
  assert.equal(await page.getAttribute('#cmdOption0','href'),'/#daily-challenge');
  await field.fill('ai voice scams');
  await field.press('Enter');
  await page.waitForURL(origin+'/teachers/ai-voice-scams/');
});
