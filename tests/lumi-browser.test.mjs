import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {readFile} from 'node:fs/promises';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

test('Lumi supports phone play, hints, local resume, download, reset and blocked storage', {
  timeout:60000, skip:!chromium && 'Install Playwright to run the interaction check',
}, async () => {
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  const origin='https://example.invalid';
  const hub=origin+'/passport/#creative-ai-explorer';
  const studio=origin+'/passport/lumi/';
  const errors=[];
  try {
    for (const blocked of [false,true]) {
      const p=await browser.newPage({viewport:{width:320,height:710},acceptDownloads:true});
      p.setDefaultTimeout(6000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/*',route=>{
        const req=route.request(), url=new URL(req.url());
        const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
        if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)) {
          errors.push(req.method()+' '+url.pathname);
          return route.abort();
        }
        return route.fulfill({path:file});
      });
      if (blocked) await p.addInitScript(()=>{
        Object.defineProperty(window,'localStorage',{get(){throw new Error('denied')}});
      });
      const choose=(action,value)=>p.click(`[data-action="${action}"]`+(value?`[data-value="${value}"]`:''));
      const noOverflow=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.goto(hub);
      await p.click('#creative-ai-explorer .sd-next');
      await p.waitForURL(studio);
      assert.equal(await p.isDisabled('[data-action=next]'),true);
      await choose('subject','balloon');
      await choose('place','pines');
      await choose('stars',4);
      await choose('next');
      if (!blocked) {
        await p.goto(hub);
        assert.match(await p.innerText('#creative-ai-explorer .sd-meter'),/1 of 3/);
        await p.click('#creative-ai-explorer .sd-next');
        await p.waitForSelector('[data-action=few]');
        assert.match(await p.innerText('#prompt'),/hot-air balloon.*pine forest.*4 stars/);
      }
      await choose('few','tide');
      await choose('many','tide');
      assert.equal(await p.locator('[data-action=predict]').count(),0);
      await choose('many','blue');
      await choose('predict','blue');
      assert.match(await p.innerText('#feedback'),/closer/);
      await choose('predict','tide');
      await choose('next');
      await choose('stars',8);
      await choose('greeting','hello');
      if (!blocked) await p.reload();
      await choose('credit','model');
      assert.match(await p.innerText('#feedback'),/Try again/);
      await noOverflow();
      await choose('credit','together');
      await noOverflow();
      const download=p.waitForEvent('download');
      await choose('download');
      const png=await readFile(await (await download).path());
      assert.equal(png.subarray(1,4).toString(),'PNG');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1800,1200]);
      const badge='a[href="/passport/#badge-creative-ai-explorer"]';
      if (blocked) {
        assert.match(await p.innerText('#storage'),/unavailable/);
        assert.equal(await p.locator(badge).count(),0);
      } else {
        await p.click(badge);
        await p.waitForSelector('#badge-creative-ai-explorer.is-earned');
        assert.equal(await p.locator('[data-stamp=creative-ai-explorer]').count(),0);
        await p.goto(studio);
        await p.waitForSelector('[data-action=download]');
        assert.match(await p.getAttribute('#card','aria-label'),/Hello, explorer!.*Bluebell.*8 stars/);
        await choose('again');
        await p.goto(hub);
        assert.equal(await p.locator('#badge-creative-ai-explorer.is-earned').count(),1);
        await p.click('#resetPassportBtn');
        assert.equal(await p.locator('#badge-creative-ai-explorer.is-earned').count(),0);
        await p.goto(studio);
        assert.match(await p.innerText('#question'),/prompt/);
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});
