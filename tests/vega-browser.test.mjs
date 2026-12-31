import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {readFile} from 'node:fs/promises';
import {PASSPORT_BADGES} from '../assets/passport-store.js';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

test('Vega compares and restores rooms, earns a badge and supports keyboard play without storage', {
  timeout:90000, skip:!chromium && 'Install Playwright to run the interaction check',
}, async () => {
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  const origin='https://example.invalid';
  const hub=origin+'/passport/#ai-design-master';
  const studio=origin+'/passport/vega/';
  const errors=[];
  try {
    for (const blocked of [false,true]) {
      const p=await browser.newPage({viewport:{width:320,height:710},acceptDownloads:true});
      p.setDefaultTimeout(12000);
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
      const choose=(key,value)=>{
        const btn=p.locator(`[data-action="${key}"]`+(value?`[data-value="${value}"]`:''));
        return blocked?btn.press('Enter'):btn.click();
      };
      const noOverflow=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const scene=()=>p.locator('#room').getAttribute('aria-label');
      await p.goto(hub);
      await p.click('#ai-design-master .sd-next');
      await p.waitForURL(studio);
      await p.waitForSelector('[data-action=change]');
      await noOverflow();
      const original=await scene();
      await choose('change','specific');
      await choose('keep','vague');
      await choose('submit');
      assert.match(await p.innerText('#feedback'),/favorite/);
      await choose('keep','window');
      await choose('submit');
      const sample=await scene();
      assert.match(sample,/right/);
      await p.locator('#original').press('Enter');
      assert.equal(await scene(),original);
      await p.locator('#edit').press('Enter');
      assert.equal(await scene(),sample);
      await choose('mistake','rug');
      assert.match(await p.innerText('#feedback'),/stripes/);
      if (!blocked) {
        await p.goto(hub);
        await p.waitForSelector('#ai-design-master .sd-next');
        assert.match(await p.innerText('#ai-design-master .sd-meter'),/1 of 3/);
        await p.click('#ai-design-master .sd-next');
      }
      await choose('mistake','window');
      await choose('submit');
      assert.match(await p.innerText('#feedback'),/left/);
      await choose('side','left');
      await choose('submit');
      assert.match(await p.innerText('#feedback'),/make this room yours/);
      await choose('wall','mint');
      await choose('rug','stars');
      await choose('time','night');
      await choose('buddy','dog');
      const design=await scene();
      assert.match(design,/Mint green.*star rug.*left.*Night.*puppy/);
      await noOverflow();
      if (!blocked) {
        await p.reload();
        await p.waitForSelector('[data-action=side]');
        assert.equal(await scene(),design);
      }
      await choose('submit');
      await noOverflow();
      assert.match(await p.innerText('blockquote'),/mint green.*star-patterned.*night.*puppy.*left/);
      const download=p.waitForEvent('download');
      await choose('download');
      const png=await readFile(await (await download).path());
      assert.equal(png.subarray(1,4).toString(),'PNG');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1800,1200]);
      const badge='a[href="/passport/#badge-ai-design-master"]';
      if (blocked) {
        assert.match(await p.innerText('#panel'),/Storage is unavailable/);
        assert.equal(await p.locator(badge).count(),0);
      } else {
        await p.click(badge);
        await p.waitForSelector('#badge-ai-design-master.is-earned');
        assert.equal(await p.locator('[data-stamp=ai-design-master]').count(),0);
        assert.equal(await p.innerText('#countDisplay'),`1 / ${PASSPORT_BADGES.length}`);
        const card=p.waitForEvent('download');
        await p.click('#downloadPngBtn');
        const buffer=await readFile(await (await card).path());
        assert.ok(buffer.readUInt32BE(20)>760,'Room for fifth badge row and footer');
        await p.goto(studio);
        await p.waitForSelector('[data-action=download]');
        assert.equal(await scene(),design);
        await choose('remix');
        await choose('buddy','rabbit');
        assert.match(await scene(),/bunny/);
        await choose('submit');
        await choose('again');
        assert.equal(await scene(),original);
        await p.goto(hub);
        await p.waitForSelector('#badge-ai-design-master.is-earned');
        await p.click('#resetPassportBtn');
        await p.waitForSelector('#badge-ai-design-master:not(.is-earned)');
        await p.goto(studio);
        await p.waitForSelector('[data-action=change]');
        assert.equal(await scene(),original);
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});
