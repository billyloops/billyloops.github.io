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

test('Mobile navigation stays on the Games hub and clear of Wingman launch and flight controls', {
  timeout:60000, skip:!chromium && 'Install Playwright for Wingman control checks',
}, async t=>{
  const root = resolve(import.meta.dirname,'..');
  const origin = 'https://fixture.invalid';
  const browser = await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:432,height:640},hasTouch:true,isMobile:true,
    serviceWorkers:'block',offline:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.route('**/*', route=>{
    const req = route.request();
    const url = new URL(req.url());
    const path = resolve(root,'.'+url.pathname,url.pathname.endsWith('/')?'index.html':'');
    if (url.origin!==origin || req.method()!=='GET' || !path.startsWith(root+sep) ||
        !existsSync(path) || req.resourceType()==='media') return route.abort();
    // Exercise the real layout, navigation, input handlers and flight loop without requiring a GPU.
    if (url.pathname==='/games/wingman/world3d.js') return route.fulfill({
      contentType:'text/javascript', body:`export class WingmanWorld3D {
        resize(){} resetTrails(){} stepParticles(){} render(){} burstGate(){} addShake(){}
      }`,
    });
    return route.fulfill({path});
  });
  await page.goto(origin+'/games/');
  await page.locator('#df-bottom-nav').waitFor({state:'visible'});
  await page.goto(origin+'/games/wingman/');
  await page.locator('#primaryBtn').waitFor({state:'visible'});
  const title = await page.locator('.wm-modal').boundingBox();
  const launch = await page.locator('#primaryBtn').boundingBox();
  assert.ok(title.y >= 0 && launch.y + launch.height <= 640, 'Show the title and full Launch button together');
  for (const selector of ['.wm-back-btn','#musicBtn','#sfxBtn']) {
    await page.locator(selector).tap({trial:true});
  }
  await page.locator('#primaryBtn').tap();
  await page.waitForFunction(()=>window.__wingmanDebug.getState().samples>0);

  // A center-only check misses the nav covering the bottom of both controls.
  for (const selector of ['.wm-stick-ring','#boostBtn','.wm-back-btn']) {
    const reachable = await page.locator(selector).evaluate(el=>{
      const {x,y,width,height} = el.getBoundingClientRect();
      return [.5,.9].every(f=>el.contains(document.elementFromPoint(x+width/2,y+height*f)));
    });
    assert.ok(reachable,selector+' must receive taps');
  }
  // In-flight X-Ray and a growing timer used to push sound controls off
  // the edge even when the title screen fit. Simulate enlarged mobile text.
  const sizing = await page.addStyleTag({ content: ':root{}' });
  for (const [width,height,percent] of [[320,480,150],[360,568,200],[640,360,150]]) {
    await page.setViewportSize({ width,height });
    await sizing.evaluate((el,n)=>{ el.textContent = '* { -webkit-text-size-adjust: '+n+'% !important; }'; },percent);
    const bounds = await page.evaluate(()=>{
      const controls = ['.wm-back-btn','#xrayBtn','#musicBtn','#sfxBtn','#boostBtn','.wm-stick-ring'];
      const fits = controls.every(selector=>{
        const el = document.querySelector(selector);
        const { left,right,top,bottom,width,height } = el.getBoundingClientRect();
        return left>=0 && top>=0 && right<=innerWidth && bottom<=innerHeight &&
          el.contains(document.elementFromPoint(left+width/2,top+height/2));
      });
      const stage = document.querySelector('#mobileStageBadge').getBoundingClientRect();
      const gates = document.querySelector('.wm-stat-chip').getBoundingClientRect();
      const boost = document.querySelector('#boostBtn');
      return [fits, stage.right<=gates.left, boost.scrollWidth<=boost.clientWidth,
        parseFloat(getComputedStyle(boost).fontSize)];
    });
    assert.deepEqual(bounds,[true,true,true,12*percent/100],width+'px at '+percent+'%');
  }
  await page.locator('#xrayBtn').tap();
  await page.locator('.wm-attr-row.strongest').waitFor({state:'visible'});
  assert.equal(await page.locator('#xrayBtn').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#toast').evaluate(el=>getComputedStyle(el).clipPath),'inset(50%)');
  assert.deepEqual(errors,[]);
});
