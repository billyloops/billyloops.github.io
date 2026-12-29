import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve, sep} from 'node:path';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

test('Showcase discovery, practice credit and Telephone reveals survive mobile navigation', {
  timeout: 90000, skip: !chromium && 'Install Playwright to run the interaction check',
}, async () => {
  const browser = await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  const origin = 'https://example.invalid';
  try {
    const p = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    p.setDefaultTimeout(12000);
    p.on('pageerror', error => errors.push(error.message));
    await p.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      const file = resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)
          || req.resourceType()==='media') return route.abort();
      return route.fulfill({path:file});
    });
    await p.goto(origin+'/showcase/');
    const entries = p.locator('a.sh-card');
    await entries.first().waitFor();
    const count = await entries.count();
    assert.ok(count > 1);
    await p.fill('#shSearchInput','vision');
    assert.equal(await entries.count(),1);
    await p.click('#clearFiltersBtn');
    assert.equal(await entries.count(),count);

    await p.goto(origin+'/passport/');
    await p.locator('[data-workout]').last().click();
    await p.reload();
    assert.equal(await p.locator('[data-workout]:disabled').count(),1);
    assert.equal(await p.locator('#badgesGrid .is-earned').count(),0);
    assert.equal(await p.locator('[data-stamp]').count(),2);

    await p.goto(origin+'/party-prompt/');
    const hops = p.locator('#hopList .pp-hop');
    await p.click('#seedChipRow button:nth-child(2)');
    assert.equal(await hops.count(),0);
    await p.click('#runChainBtn');
    assert.equal(await hops.count(),1);
    await p.click('#nextHopBtn');
    assert.equal(await hops.count(),2);
    await p.fill('#seedInput','Start over');
    assert.equal(await hops.count(),0);
    await p.click('#allHopsBtn');
    assert.equal(await hops.count(),4);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
});

test('Compare endings waits for the LLM module on a cold visit and accepts the first enabled click', {
  timeout: 60000, skip: !chromium && 'Install Playwright to run the interaction check',
}, async () => {
  const browser = await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  const origin = 'https://example.invalid';
  const download = Promise.withResolvers();
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      const file = resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)
          || req.resourceType()==='media') return route.abort();
      if (url.pathname==='/assets/llm-lab.js') await download.promise;
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/#lab=llm',{waitUntil:'domcontentloaded'});
    const toggle = page.locator('#llmForkToggle');
    await page.waitForSelector('#llmPanel[aria-busy=true]');
    assert.equal(await toggle.isDisabled(),true);
    assert.match(await toggle.innerText(),/Loading/);
    download.resolve();
    await page.waitForSelector('#llmTokens button');
    assert.equal(await toggle.isEnabled(),true);
    assert.equal(await toggle.innerText(),'Compare endings');
    await toggle.click();
    await page.click('#llmReveal');
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#llmForkView .is-first-diverge').count(),2);
  } finally {
    download.resolve();
    await browser.close();
  }
});
