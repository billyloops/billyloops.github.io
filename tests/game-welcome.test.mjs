import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

const games = [
  ['spot-the-scam','kaia','.el-scam-card','[data-scam="0"]'],
  ['weekly','lumi','#game','#game .choices button'],
  ['play-the-news','billy','.evidence','#choices button'],
  ['games/fix-the-prompt','vega','#compare-panel','[data-id=window]'],
  ['games/neural-racing','kip','#tutorial','#choices button'],
];
test('family introductions allow keyboard start, direct play and reversible per-game skipping', {
  timeout:60000, skip:!chromium && 'Install Playwright to run the interaction check',
}, async () => {
  const browser = await chromium.launch({channel:process.env.LAYOUT_CHANNEL || undefined});
  try {
    const origin = 'https://example.invalid';
    const page = await browser.newPage({viewport:{width:320,height:780},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep) ||
          !/\.(html|js|json|webp|css|svg|woff2)$/.test(file)) return route.abort();
      return route.fulfill({path:file});
    });
    for (const [path,host,target,choice] of games) {
      await page.goto(origin+'/'+path+'/');
      const start=page.getByRole('button',{name:'Start Playing',exact:true});
      await start.waitFor();
      assert.equal(await page.locator('.welcome-panel').getAttribute('data-guide'),host);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if (host==='billy') assert.ok(await page.locator('#timer').isHidden());
      await page.getByLabel('Skip next time').check();
      await start.press('Enter');
      assert.ok(await page.locator(target).evaluate(el=>el===document.activeElement));
      if (host==='billy') assert.ok(await page.locator('#timer').isVisible());
      await page.reload();
      await page.locator('.welcome-show').click();
      await page.getByLabel('Skip next time').uncheck();
      await page.locator(choice).first().click();
      assert.ok(await start.isHidden());
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await page.goto(origin+'/spot-the-scam/');
    assert.ok(await page.getByLabel('Skip next time').isHidden());
    await page.locator('.welcome-start').click();
    await page.locator('[data-scam="0"]').click();
    assert.match(await page.locator('#scamFoundCount').innerText(),/1 \/ 3/);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
