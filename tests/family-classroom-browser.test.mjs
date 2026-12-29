import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch (e) {
  if (e.code!=='MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw e;
}

const origin='https://example.invalid';
const packs=origin+'/teachers/family-adventures/';
const projector=origin+'/teachers/present/';
const lessons=JSON.parse(readFileSync('teachers/family-adventures/lessons.json','utf8'));

test('Family classroom links, keyboard use, projector reveals, paper fallback and original lessons', {
  timeout:120000,skip:!chromium && 'Install Playwright for classroom browser checks',
},async()=>{
  const browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
  const errors=[];
  async function createPage(javaScriptEnabled) {
    const page=await browser.newPage({javaScriptEnabled,reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)) {
        errors.push(req.method()+' '+url.pathname);
        return route.abort();
      }
      return route.fulfill({path:file});
    });
    return page;
  }
  try {
    const p=await createPage(true);
    await p.goto(packs);
    await p.waitForSelector('.choices .billy[aria-current]');
    for (const width of [320,390,760,768,880,1024,1366]) {
      await p.setViewportSize({width,height:768});
      assert.ok(await p.evaluate(()=>{
        if (document.documentElement.scrollWidth>innerWidth) return false;
        const controls=[...document.querySelectorAll('.choices a,.lesson:not([hidden]) a,.set a')];
        return controls.every(a=>{
          const r=a.getBoundingClientRect();
          return r.height>=44 && r.width>=44 && r.x>=0 && r.right<=innerWidth;
        });
      }),`All links fit at ${width}px`);
    }
    for (const [id,a] of Object.entries(lessons)) {
      await p.locator('.choices .'+id).press('Enter');
      await p.waitForSelector('#'+id+':visible');
      assert.equal(await p.locator('.lesson:visible').count(),1);
      await p.locator('#'+id+' .project').press('Enter');
      await p.waitForSelector('#activity:visible');
      assert.equal(p.url(),projector+'?adventure='+id);
      assert.equal(await p.innerText('#title'),a.title);
      assert.ok(await p.isHidden('#nextBell'));
      assert.equal(await p.innerText('#time'),'2:00');
      assert.ok((await p.innerText('#content')).includes(a.source));
      assert.ok(!(await p.innerText('#content')).includes(a.explanation));
      await p.click('[data-vote="1"]');
      assert.equal(await p.innerText('[data-vote="1"] b'),'1');
      await p.keyboard.press('ArrowRight');
      assert.equal(await p.innerText('#time'),'3:00');
      assert.ok((await p.innerText('#content')).includes(a.task));
      assert.ok(!(await p.innerText('#content')).includes(a.explanation));
      await p.keyboard.press('ArrowRight');
      assert.ok((await p.innerText('#content')).includes(a.explanation));
      assert.ok(await p.isHidden('#tallyBar'));
      await p.keyboard.press('ArrowRight');
      assert.equal(await p.innerText('#time'),'2:00');
      assert.ok((await p.innerText('#content')).includes(a.exit));
      assert.ok(!(await p.innerText('#content')).includes(a.solution));
      await p.keyboard.press('ArrowRight');
      assert.ok((await p.innerText('#content')).includes(a.solution));
      await p.keyboard.press('ArrowRight');
      assert.equal(await p.innerText('[data-vote="1"] b'),'0');
      assert.equal(await p.innerText('#title'),a.title);
      await p.click('#exit');
      await p.waitForSelector('.choices .'+id+'[aria-current]');
      assert.equal(p.url(),packs+'#'+id);
    }
    assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    for (const query of ['?adventure=unknown','?adventure=','?adventure=constructor&qotd=1']) {
      await p.goto(projector+query);
      await p.waitForSelector('#loading a');
      assert.equal(await p.getAttribute('#loading a','href'),'/teachers/family-adventures/student-pack.pdf');
      assert.ok(await p.isHidden('#activity'));
    }
    await p.goto(projector+'?activity=summary');
    await p.waitForSelector('#activity:visible');
    assert.equal(await p.getAttribute('#exit','href'),'/teachers/#summary');
    assert.equal(await p.innerText('#time'),'1:00');
    assert.ok(await p.isHidden('#nextBell'));
    await p.goto(projector);
    await p.waitForSelector('#nextBell:visible');
    const previous=await p.innerText('#title');
    await p.click('#nextBell');
    assert.notEqual(await p.innerText('#title'),previous);

    const paper=await createPage(false);
    await paper.goto(packs);
    assert.equal(await paper.locator('.lesson:visible').count(),5);
    assert.equal(await paper.locator('a[href$=".pdf"]').count(),12);
    await paper.goto(projector+'?adventure=kaia');
    assert.ok(await paper.isVisible('a[href="/teachers/family-adventures/student-pack.pdf"]'));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});
