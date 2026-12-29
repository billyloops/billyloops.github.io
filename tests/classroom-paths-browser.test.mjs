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

const origin='https://billyloops.com';
const week=origin+'/teachers/ai-literacy-challenge/';
const packs=origin+'/teachers/family-adventures/';
const slides=origin+'/teachers/present/?adventure=';
const days=['kaia','billy','kip','lumi','vega'];
const lessons=JSON.parse(readFileSync('teachers/family-adventures/lessons.json','utf8'));
const checklist='billyloops.classroom.week.v1';
const collector='https://billyloops-counts.billy-loops.workers.dev/event';
const opts={timeout:120000,skip:!chromium && 'Install Playwright for classroom browser checks'};

test('The five-day print sets add a log, separate the keys and link to the scheduled slides',()=>{
  for (const role of ['student','teacher']) {
    const pdf=readFileSync('teachers/ai-literacy-challenge/'+role+'-pack.pdf','latin1');
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length,6);
    assert.match(pdf,/\/FontFile2\b/);
    if (role==='student') assert.doesNotMatch(pdf,/\/URI\b/);
    else {
      assert.ok(pdf.includes(week));
      for (const id of days) {
        assert.equal(pdf.split(slides+id+'&week=1').length-1,2);
        assert.ok(pdf.includes(origin+'/passport/#'+lessons[id].badge));
      }
    }
  }
});

let browser;
test.before(async()=>{
  if (chromium) browser=await chromium.launch({channel:process.env.LAYOUT_CHANNEL||undefined});
});
test.after(async()=>browser?.close());

// Use the production origin to exercise the real consent rules, serving every
// request from the checkout. No counter, page or asset can reach the network.
async function classroom(t,options={}) {
  const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',...options});
  const errors=[];
  t.after(async()=>{await context.close();assert.deepEqual(errors,[]);});
  context.on('weberror',e=>errors.push(e.error().message));
  context.setDefaultTimeout(10000);
  await context.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());
    const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if (req.method()!=='GET' || url.origin!==origin || !file.startsWith(process.cwd()+sep)) {
      errors.push(req.method()+' '+url.pathname);
      return route.abort();
    }
    // The 12 existing guides have an independent page counter.
    if (url.pathname==='/assets/page-view.js') return route.fulfill({contentType:'text/javascript',body:''});
    return route.fulfill({path:file});
  });
  return context.newPage();
}

test('Voice scam guide to Kaia, five projector round trips and a reversible class checklist',opts,async t=>{
  const p=await classroom(t);
  await p.goto(origin+'/teachers/ai-voice-scams/');
  const bridge=p.locator('.learning-path');
  assert.match(await bridge.innerText(),/Kaia’s Scam Detective/);
  await bridge.locator('.primary').press('Enter');
  for (const [i,id] of days.entries()) {
    await p.waitForSelector('.rail .'+id+'[aria-current=step]');
    assert.equal(p.url(),week+'#'+id);
    const panel=p.locator('.case:visible');
    assert.equal(await panel.count(),1);
    assert.equal(await panel.getAttribute('id'),id);
    assert.equal(await panel.locator('.game').getAttribute('href'),'/passport/#'+lessons[id].badge);
    assert.equal(await p.innerText('#summary'),i+' of 5 complete');
    await panel.locator('.project').press('Enter');
    await p.waitForSelector('#activity:visible');
    assert.equal(p.url(),slides+id+'&week=1');
    assert.equal(await p.innerText('#title'),lessons[id].title);
    assert.ok(!(await p.innerText('#content')).includes(lessons[id].explanation));
    await p.click('[data-vote="1"]');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    assert.ok((await p.innerText('#content')).includes(lessons[id].explanation));
    await p.click('#exit');
    await p.waitForSelector('.rail .'+id+'[aria-current=step]');
    assert.equal(p.url(),week+'#'+id);
    await panel.locator('.mark').click();
    assert.equal(await p.innerText('#summary'),(i+1)+' of 5 complete');
    assert.ok(await p.isVisible('.rail .'+id+' .check'));
    await panel.locator('.advance').press('Enter');
  }
  await p.waitForURL(week+'#wrap');
  assert.ok(await p.isVisible('#wrap.complete'));
  assert.deepEqual(await p.evaluate(()=>[{...localStorage},sessionStorage.length]),[{[checklist]:'31'},0]);
  await p.goto(week);
  await p.reload();
  await p.waitForSelector('#vega:visible');
  assert.ok(await p.isVisible('#final-link'));
  await p.click('#vega .mark');
  assert.ok(await p.isHidden('#final-link'));
  await p.evaluate(()=>localStorage.setItem('other','keep'));
  p.once('dialog',d=>d.dismiss());
  await p.click('#reset');
  assert.equal(await p.innerText('#summary'),'4 of 5 complete');
  p.once('dialog',d=>d.accept());
  await p.click('#reset');
  await p.waitForSelector('#kaia:visible');
  assert.deepEqual(await p.evaluate(()=>({...localStorage})),{other:'keep'});
  assert.equal(await p.innerText('#summary'),'0 of 5 complete');
});

test('Each day fits phones and projection screens and has a paper fallback',opts,async t=>{
  const p=await classroom(t);
  await p.goto(week);
  await p.waitForSelector('.rail .kaia[aria-current]');
  await p.evaluate(()=>document.fonts.ready);
  for (const width of [320,375,390,720,768,855,856,1024,1280,1366]) {
    await p.setViewportSize({width,height:width===320 ? 640 : 768});
    for (const id of days) {
      await p.locator('.rail .'+id).press('Enter');
      await p.waitForSelector('#'+id+':visible');
      assert.deepEqual(await p.evaluate(()=>{
        const elements=[...document.querySelectorAll('header a,aside a,.rail a,.case:not([hidden]) :is(a,button)')];
        return elements.filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width<44 || r.height<44 || r.left<0 || r.right>innerWidth ||
            el.scrollWidth>el.clientWidth+1 || document.documentElement.scrollWidth>innerWidth;
        }).map(el=>el.textContent.trim());
      }),[],width+'px / '+id);
    }
  }
  await p.goto(slides+'unknown&week=1');
  await p.waitForSelector('#loading a');
  assert.equal(await p.getAttribute('#loading a','href'),'/teachers/ai-literacy-challenge/student-pack.pdf');
  assert.ok(await p.isHidden('#activity'));
  const paper=await classroom(t,{javaScriptEnabled:false});
  await paper.goto(week+'#kip');
  assert.equal(await paper.locator('.case:visible').count(),5);
  assert.equal(await paper.locator('.finish:visible').count(),0);
  assert.equal(await paper.locator('.case .links a:visible').count(),10);
  await paper.goto(slides+'kaia&week=1');
  assert.ok(await paper.isVisible('a[href="/teachers/ai-literacy-challenge/student-pack.pdf"]'));
});

test('Resume the next case, sync tabs and handle blocked or malformed storage',opts,async t=>{
  const p=await classroom(t);
  await p.goto(week);
  await p.evaluate(k=>localStorage.setItem(k,'999'),checklist);
  await p.reload();
  await p.waitForSelector('#kaia .mark');
  assert.equal(await p.innerText('#summary'),'0 of 5 complete');
  await p.click('#kaia .mark');
  const mirror=await p.context().newPage();
  await mirror.goto(week);
  await mirror.waitForSelector('#billy .mark');
  await mirror.click('#billy .mark');
  await p.waitForSelector('.rail .billy .check:visible');
  assert.equal(await p.innerText('#summary'),'2 of 5 complete');
  await p.click('#kaia .mark');
  await mirror.waitForSelector('.rail .kaia .check',{state:'hidden'});
  assert.equal(await mirror.innerText('#summary'),'1 of 5 complete');
  const blocked=await classroom(t);
  await blocked.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new Error('School policy');}});
  });
  await blocked.goto(week+'#lumi');
  await blocked.click('#lumi .mark');
  assert.match(await blocked.innerText('#storage'),/paper log/);
  assert.equal(await blocked.innerText('#summary'),'1 of 5 complete');
  await blocked.reload();
  await blocked.waitForSelector('#lumi .mark');
  assert.equal(await blocked.innerText('#summary'),'0 of 5 complete');
});


test('Projector and print clicks share only pooled resource counts with both opt-ins',opts,async t=>{
  const p=await classroom(t,{viewport:{width:390,height:844}});
  await p.addInitScript(()=>{
    window.sent=[];
    window.fetch=async(url,options)=>{
      window.sent.push({url,...options});
      return new Response(null,{status:204});
    };
    // Block link navigation after the document's normal click handler runs.
    window.addEventListener('click',e=>{if(e.target.closest('a')) e.preventDefault();});
  });
  const share='billyloops.activity.preference.v1';
  const learning='billyloops.learning.preference.v1';
  const pref=(key,value)=>p.evaluate(([k,v])=>localStorage.setItem(k,v),[key,value]);
  const clicks=()=>p.evaluate(()=>{
    for (const a of document.querySelectorAll('aside a,.case:not([hidden]) a,.lesson:not([hidden]) a,.set a')) a.click();
    for (const href of ['/teachers/unrelated/teacher-pack.pdf','https://elsewhere.invalid/teachers/present/']) {
      const link=document.createElement('a');
      link.href=href;
      document.body.append(link);
      link.click();
      link.remove();
    }
  });
  const sent=()=>p.evaluate(()=>window.sent);
  const request=body=>({url:collector,method:'POST',body,keepalive:true,
    credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
  await p.goto(week+'#vega');
  await p.waitForSelector('#vega .mark');
  await clicks();
  assert.deepEqual(await sent(),[]);
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await pref(learning,collector);
  await clicks();
  await pref(learning,'off');
  await pref(share,collector);
  await clicks();
  assert.deepEqual(await sent(),[]);
  await pref(learning,collector);
  await p.click('#vega .mark');
  await p.click('#vega .mark');
  assert.deepEqual(await sent(),[]);
  await clicks();
  const types=['sheet','key','project','sheet','key'];
  assert.deepEqual(await sent(),types.map(type=>request('compact/resources/'+type)));
  await p.setViewportSize({width:1200,height:800});
  await p.goto(packs+'#kaia');
  await p.waitForSelector('#kaia .project');
  assert.deepEqual(await sent(),[]);
  await clicks();
  const expected=types.map(type=>request('wide/resources/'+type));
  assert.deepEqual(await sent(),expected);
  await p.evaluate(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await clicks();
  assert.deepEqual(await sent(),expected);
  await pref(share,'off');
  await p.goto(week);
  await clicks();
  assert.deepEqual(await sent(),[]);
});
