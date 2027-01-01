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
  const page = await browser.newPage({viewport:{width:432,height:640},hasTouch:true,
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
  assert.deepEqual(errors,[]);
});
