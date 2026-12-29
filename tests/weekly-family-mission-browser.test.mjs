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
const url=origin+'/family/mission/';
const options={timeout:120000,skip:!chromium && 'Install Playwright for family mission checks'};
const part=name=>'button[data-part="'+name+'"]';
const action=name=>'#controls button[data-action="'+name+'"]';
async function visit(t,{width=360,blocked=false,midnight=false,js=true}={}) {
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const errors=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  const page=await browser.newPage({
    viewport:{width,height:680},hasTouch:width<600,serviceWorkers:'block',javaScriptEnabled:js,
    reducedMotion:'reduce',timezoneId:'America/Los_Angeles',
  });
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const request=route.request(), address=new URL(request.url());
    const file=resolve('.'+address.pathname+(address.pathname.endsWith('/')?'index.html':''));
    if (request.method()!=='GET' || address.origin!==origin || !file.startsWith(process.cwd()+sep) ||
        !existsSync(file) || (request.resourceType()==='fetch' && address.pathname!=='/family/mission/rover.svg')) {
      errors.push(request.method()+' '+address.href);
      return route.abort();
    }
    return route.fulfill({path:file});
  });
  if (js) {
    if (blocked) await page.addInitScript(()=>{
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage unavailable');}});
    });
    if (midnight) {
      await page.clock.install({time:new Date('2027-01-04T07:58:00Z')});
      await page.clock.pauseAt(new Date('2027-01-04T07:59:50Z'));
    } else {
      await page.clock.setFixedTime(new Date('2026-12-29T20:00:00Z'));
    }
  }
  await page.goto(url);
  if (js) await page.waitForSelector('#robot-parts defs #core',{state:'attached'});
  return page;
}

test('On a narrow phone a family can retry, resume, review the clues and replay without losing the robot',options,async t=>{
  const page=await visit(t,{width:320});
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await fits();
  assert.equal(await page.innerText('#controls h2'),'Beacon Bay blackout');
  assert.match(await page.innerText('#next'),/The singing shell/);
  await page.tap(action('start'));
  assert.equal(await page.locator('button[data-part]').count(),4);
  assert.ok(await page.locator('button[data-part]').evaluateAll(items=>items.every(b=>b.offsetHeight>=44)));
  await page.tap(part('tracks'));
  assert.match(await page.innerText('#hint'),/water.*Try again/);
  assert.equal(await page.locator(part('tracks')).getAttribute('aria-disabled'),'true');
  assert.ok(await page.locator('#hint').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  await fits();
  await page.tap(part('floats'));
  assert.match(await page.innerText('.result'),/mistake/);
  assert.match(await page.innerText('.speaker'),/Kaia/);
  await page.reload();
  assert.equal(await page.innerText(action('start')),'Resume Pip');
  await page.tap(action('start'));
  assert.match(await page.innerText('.speaker'),/Fog hides/);
  await page.tap(part('radio'));
  assert.match(await page.innerText('.result'),/right/);
  await page.tap(action('continue'));
  await page.tap(part('lamp'));
  await fits();
  assert.ok(await page.locator('.scene').evaluate(el=>el.getBoundingClientRect().top>=0));
  assert.match(await page.innerText('.recap'),/1 of the 3 clues/);
  assert.equal(await page.innerText('#total'),'1');
  assert.deepEqual(await page.locator('#model use').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),
    ['#floats','#core','#radio','#lamp']);
  await page.tap('summary');
  assert.match(await page.innerText('details'),/open water/);
  assert.match(await page.innerText('details'),/bright beam/);
  await page.tap(action('shelf'));
  assert.equal(await page.locator('#collection button').count(),1);
  assert.match(await page.innerText('#collection'),/Built · View/);
  await page.tap('#collection button');
  await page.tap(action('replay'));
  await page.tap(part('floats'));
  await page.reload();
  assert.equal(await page.innerText('#controls h2'),'Pip to the rescue!');
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),{'billyloops.family.robot.v1.0':'3'});
});

test('Keyboard players can finish with storage blocked and return from the collection',options,async t=>{
  const page=await visit(t,{width:1200,blocked:true});
  assert.match(await page.innerText('#storage'),/unavailable/);
  await page.focus(action('start'));
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#controls h2').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  assert.match(await page.innerText('#hint'),/Wheels/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.match(await page.innerText('#plate'),/1 of 3/);
  for (const key of ['radio','lamp']) {
    await page.press(action('continue'),'Enter');
    await page.press(part(key),'Enter');
  }
  await page.press(action('shelf'),'Enter');
  assert.ok(await page.isVisible('dialog'));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'close');
  assert.match(await page.innerText('#collection'),/Built/);
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('dialog'));
  assert.ok(await page.locator(action('shelf')).evaluate(el=>el===document.activeElement));
  await page.reload();
  assert.equal(await page.innerText('#total'),'0');
});

test('Monday arrives mid-turn without erasing Sunday, and the shelf resumes the older build',options,async t=>{
  const page=await visit(t,{midnight:true});
  await page.click(action('start'));
  await page.click(part('floats'));
  await page.click(action('continue'));
  await page.clock.fastForward(15000);
  assert.match(await page.innerText('#date'),/Dec 28, 2026/);
  assert.match(await page.innerText('.speaker'),/Fog hides/);
  assert.match(await page.innerText('#next'),/This week’s mission/);
  await page.click(part('radio'));
  await page.click('#next [data-action="current"]');
  assert.equal(await page.innerText('#controls h2'),'The singing shell');
  assert.match(await page.innerText('#date'),/Jan 4, 2027/);
  await page.click('#shelf');
  assert.equal(await page.locator('#collection button').count(),2);
  await page.click('[data-week="0"]');
  assert.match(await page.innerText('#plate'),/2 of 3/);
  await page.click(action('start'));
  await page.click(part('lamp'));
  assert.equal(await page.innerText('#total'),'1');
  await page.reload();
  assert.equal(await page.innerText('#controls h2'),'The singing shell');
  assert.equal(await page.innerText('#total'),'1');
});

test('Without JavaScript the paper clue and its answer remain available, with no dead controls',options,async t=>{
  const page=await visit(t,{js:false});
  assert.match(await page.innerText('#controls'),/try this clue together on paper/);
  assert.ok(await page.isHidden('#shelf'));
  assert.ok(await page.isHidden('#next'));
  assert.ok(await page.isHidden('#plate'));
  await page.click('summary');
  assert.match(await page.innerText('details'),/Floats let/);
});
