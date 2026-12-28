import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recentMissions, readMission, watchMissionLinks} from '../assets/missions.js';
import {drawMission} from '../assets/mission-art.js';
import {MISSION_PATHS} from '../assets/routes.js';

test('mission links accept just the twelve public lesson IDs', () => {
  assert.equal(readMission('#mission=hand'), 'hand');
  assert.equal(readMission('#mission=racing'), 'racing');
  for(const id of ['sketch','walk','playground','duel','loophole','sculptor','pixel','mountain','compass','forger']) assert.equal(readMission('#mission='+id), id);
  for (const bad of ['#mission=sketch&drawing=binary','#mission=hand&data=wrong','#mission=__proto__','#mission=constructor',
     '#mission=', '#lab=evolve', '#challenge=swarm-v1.0.46', '#mission=Racing']) {
    assert.equal(readMission(bad), null);
  }
});

test('notebook rejects corrupt values, preserves order and bounds local storage', () => {
  const logs = Array.from({length: 40}, (_,i) => ({id:'racing', summary:'Lap '+i}));
  assert.deepEqual(recentMissions(null), []);
  const sketch = {id:'sketch',summary:'Circle became sun'};
  assert.deepEqual(recentMissions([sketch, ...logs]), [sketch, ...logs.slice(0,29)]);
  const result = recentMissions([null, [], {}, {id:'other',summary:'hi'}, {id:'constructor',summary:'hi'},
    {id:'hand',summary:' '}, {id:'hand',summary:'x'.repeat(501)}, ...logs]);
  assert.deepEqual(result, logs.slice(0,30));
});

test('Loophole Bot enters the game page while sandbox and keyboard destinations remain available',()=>{
  const html = readFileSync(new URL('../index.html', import.meta.url),'utf8');
  const palette = readFileSync(new URL('../assets/cmd-palette.js',import.meta.url),'utf8');
  for (const page of [html,readFileSync(new URL('../game-night/index.html',import.meta.url),'utf8')]) {
    assert.ok(page.includes('class="pill primary" href="games/loophole-bot/"'));
    assert.ok(page.includes('class="mission-card" href="games/loophole-bot/" data-mission="loophole"'));
  }
  assert.ok(html.includes('href="#mission=loophole" data-mission="loophole" aria-haspopup="dialog">Open the sandbox'));

  for (const id of ['hand','racing','sketch','walk','playground','duel','loophole','sculptor','pixel','mountain','compass','forger']) {
    assert.ok(palette.includes("launchMission('" + id + "')"));
    const relPath = MISSION_PATHS[id].slice(1);
    assert.ok(html.includes('class="mission-card" href="' + relPath + '" data-mission="' + id + '"'), id);
  }
  assert.equal((html.match(/aria-controls="missionBody"/g)||[]).length,3);
  assert.match(html,/id="missionBody" role="tabpanel" aria-labelledby="view-play"/);
});

test('mission illustrations keep finite coordinates during an idle frame and after motion',()=>{
  const calls = [];
  const c = new Proxy({canvas: {width: 960, height:420}}, {
    get(target,k) {
      if (k in target) return target[k];
      return (...args) => {
        for (const value of args) if (typeof value==='number') assert.ok(Number.isFinite(value),k);
        calls.push(k);
        return {addColorStop(){}};
      };
    }
  });
  for (const id of ['hand','racing','sketch','walk','playground','duel','loophole','sculptor','pixel','mountain','compass','forger']) for(const t of [0,.3,7,456.33]) {
    calls.length=0;
    drawMission(c,id,t);
    assert.ok(calls.includes('stroke') && calls.includes('createRadialGradient'));
    assert.equal(c.globalCompositeOperation,'source-over');
  }
});

test('homepage and game night watch full mission links without counting guided tutorials',()=>{
  for (const page of ['index.html','game-night/index.html']) {
    const html = readFileSync(new URL('../'+page, import.meta.url),'utf8');
    const links = Array.from(html.matchAll(/<a\b[^>]*\bdata-mission="(\w+)"[^>]*>/g), ([tag,mission])=>{
      const href = tag.match(/href="([^"]+)"/)[1];
      return {dataset:{mission},getAttribute:()=>href,pathname:new URL(href,'https://billyloops.com/').pathname};
    });
    const observed = [];
    watchMissionLinks(links,(id,link)=>{
      assert.equal(id,link.dataset.mission);
      observed.push(id);
    });
    const guided = page === 'index.html' ? 'racing' : 'loophole';
    const expected = Object.keys(MISSION_PATHS).filter(id=>id !== guided);
    assert.deepEqual(observed.sort(), expected.sort());
  }
});
