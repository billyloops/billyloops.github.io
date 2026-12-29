import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch (e) {
  if (e.code!=='MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw e;
}

test('Map navigation, live updates, resume, completion and storage fallback', {
  timeout:90000,skip:!chromium && 'Install Playwright for map layout checks',
},async()=>{
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const origin='https://example.invalid';
  const hub=origin+'/passport/#family-adventures';
  const key='billyloops.passport.v1';
  const errors=[];
  try {
    const context=await browser.newContext({viewport:{width:320,height:690},reducedMotion:'reduce'});
    context.setDefaultTimeout(12000);
    context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    await context.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)) {
        errors.push(req.method()+' '+url.pathname);
        return route.abort();
      }
      if (url.pathname==='/assets/page-view.js') return route.fulfill({contentType:'text/javascript',body:''});
      return route.fulfill({path:file});
    });
    const p=await context.newPage();
    const next=p.locator('#map-next a');
    const totals=p.locator('#map-totals');
    await p.goto(hub);
    assert.equal(await p.locator('.map-stop').count(),5);
    assert.match(await totals.textContent(),/0\/5 badges\s+0\/15 steps/);
    assert.equal(await next.getAttribute('href'),'/real-or-ai/?adventure=billy');
    for (const width of [320,390,740,754,935,1280]) {
      await p.setViewportSize({width,height:830});
      assert.ok(await p.evaluate(()=>{
        if (document.documentElement.scrollWidth>innerWidth) return false;
        const area=document.getElementById('family-choices').getBoundingClientRect();
        const items=[...document.querySelectorAll('.map-stop')].map(el=>el.getBoundingClientRect());
        return items.every(a=>a.width>=44 && a.height>=44 && a.top>=area.top && a.bottom<=area.bottom &&
          a.left>=area.left && a.right<=area.right && items.every(b=>a===b || a.right<=b.left ||
            b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top));
      }),`usable map targets at ${width}px`);
    }
    const stops={
      billy:'ai-investigator',kaia:'scam-detective',kip:'ai-racing-champion',
      lumi:'creative-ai-explorer',vega:'ai-design-master',
    };
    for(const [host,badge] of Object.entries(stops)) {
      await p.locator('.map-stop.'+host).press('Enter');
      await p.waitForSelector('#'+badge+':focus');
      assert.equal(await p.locator('.detective-hub:visible').count(),1);
      assert.equal(await p.locator('.map-stop[aria-current]').getAttribute('href'),'#'+badge);
      await p.locator('#'+badge+' .map-return').press('Enter');
      await p.waitForSelector('#family-adventures:focus');
    }
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    const other=await context.newPage();
    await other.goto(hub);
    const partial={earned:{'ai-investigator':'2026-12-28','wingman-pilot':'2026-12-28'},design:1,racing:2};
    await other.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,partial]);
    await p.waitForSelector('.map-stop.billy.won');
    assert.match(await totals.textContent(),/1\/5 badges\s+6\/15 steps/);
    assert.equal(await next.getAttribute('href'),'/games/neural-racing/?adventure=kip&race=3');
    await p.reload();
    assert.equal(await p.locator('.map-stop.kip .filled').count(),2);
    const all={earned:Object.fromEntries(Object.values(stops).map(slug=>[slug,'2026-12-29']))};
    await other.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,all]);
    await p.waitForSelector('#family-choices .vega.won');
    assert.match(await totals.textContent(),/5\/5 badges\s+15\/15 steps/);
    await next.click();
    await p.waitForURL('**/#family-champion');
    await p.click('#family-champion a[href="#badge-scam-detective"]');
    await p.waitForURL('**/#badge-scam-detective');
    await p.click('#badge-creative-ai-explorer .map-return');
    await p.waitForURL(hub);
    await p.click('#resetPassportBtn');
    await other.waitForSelector('.map-stop:not(.won)');
    assert.equal(await other.locator('.map-stop.won').count(),0);
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await p.reload();
    await p.waitForSelector('#map-storage');
    await p.click('.map-stop.lumi');
    await p.click('#creative-ai-explorer .sd-next');
    await p.waitForSelector('[data-action=subject]');
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});
