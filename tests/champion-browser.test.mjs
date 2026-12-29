import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch (e) {
  if (e.code!=='MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw e;
}

test('Family Champion unlock, private editing, full-size PNG, one-page print and reset across tabs', {
  timeout:90000,skip:!chromium && 'Install Playwright for certificate checks',
},async()=>{
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const origin='https://example.invalid';
  const url=origin+'/passport/#family-champion';
  const key='billyloops.passport.v1';
  const errors=[],requests=[];
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',
      timezoneId:'America/Los_Angeles'});
    context.setDefaultTimeout(15000);
    context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    await context.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      requests.push(req.url());
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)) {
        errors.push(req.method()+' '+url.pathname);
        return route.abort();
      }
      if (url.pathname==='/assets/page-view.js') return route.fulfill({contentType:'text/javascript',body:''});
      return route.fulfill({path:file});
    });
    const p=await context.newPage(),other=await context.newPage();
    const editor=p.locator('#champion-editor');
    const field=p.locator('#champion-nickname');
    const preview=p.locator('#champion-preview');
    const readStorage=()=>p.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
    await other.goto(origin+'/passport/');
    const earned={'ai-investigator':'2026-11-21','scam-detective':'2026-12-24',
      'ai-racing-champion':'2026-11-26','creative-ai-explorer':'2026-11-28','wingman-pilot':'2027-01-04'};
    const update=()=>other.evaluate(([k,earned])=>localStorage.setItem(k,JSON.stringify({earned})),[key,earned]);
    await update();
    await p.goto(url);
    assert.equal(await editor.isVisible(),false);
    assert.match(await p.innerText('#champion-status'),/1 more family badge/);
    assert.ok(!requests.some(path=>path.includes('award-art.js')));
    earned['ai-design-master']='2026-12-23';
    await update();
    await p.waitForSelector('#champion-print:enabled');
    assert.match(await p.innerText('#champion-status'),/December 24, 2026/);
    assert.equal(await field.inputValue(),'');
    assert.equal(await p.locator('.pp-badge-card.is-earned').count(),6);
    for (const width of [320,390,760,881,1280]) {
      await p.setViewportSize({width,height:840});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      for (const id of ['champion-nickname','champion-download','champion-print']) {
        const box=await p.locator('#'+id).boundingBox();
        assert.ok(box.height>=44 && box.x>=0 && box.x+box.width<=width);
      }
    }

    const before=await readStorage();
    const nickname='CloudFox <i>星</i>';
    await field.fill(nickname);
    await p.waitForSelector('#champion-preview[aria-label*="CloudFox"]');
    assert.ok((await preview.getAttribute('aria-label')).includes(nickname));
    assert.equal(await editor.locator('i').count(),0);
    const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#champion-download').press('Enter')]);
    assert.equal(file.suggestedFilename(),'billyloops-family-champion-2026-12-24.png');
    const data=[];
    for await (const chunk of await file.createReadStream()) data.push(chunk);
    const bytes=Buffer.concat(data);
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[3000,2100]);

    await p.evaluate(()=>{ window.print=()=>{window.printShown=true}; });
    await p.click('#champion-print');
    assert.ok(await p.evaluate(()=>window.printShown && document.body.classList.contains('printing-champion')));
    const pdf=(await p.pdf({format:'A4',preferCSSPageSize:true})).toString('latin1');
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length,1);
    const [,w,h]=pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
    assert.ok(Number(w)>Number(h));
    await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    assert.ok(!await p.evaluate(()=>document.body.classList.contains('printing-champion')));
    assert.deepEqual(await readStorage(),before);
    assert.ok(!requests.some(path=>path.includes('CloudFox')));
    assert.equal(p.url(),url);

    await p.reload();
    await p.waitForSelector('#champion-download:enabled');
    assert.equal(await field.inputValue(),'');
    await field.fill('Moon');
    await p.waitForSelector('#champion-preview[aria-label*="Moon"]');
    await other.click('#resetPassportBtn');
    await editor.waitFor({state:'hidden'});
    assert.equal(await field.inputValue(),'');
    assert.equal(await preview.getAttribute('width'),'300');
    assert.ok(await p.locator('#champion-download').isDisabled());
    assert.equal(await p.locator('.champion-link').count(),0);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});
