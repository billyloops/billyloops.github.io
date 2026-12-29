import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  choosePart, dateLabel, missionFor, parts, released, robotShelf, stations, weekNumber,
} from '../family/mission/workshop.js?v=1';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const answerKey=item=>item.clues.map(([part])=>part);
const first=missionFor(0);

test('Family missions switch at local Monday midnight across year, DST and leap day boundaries',()=>{
  assert.equal(weekNumber(new Date(2026,11,27)),0);
  assert.equal(dateLabel(0),'Dec 28, 2026');
  assert.equal(dateLabel(1),'Jan 4, 2027');
  for (let n=0;n<158;n++) {
    const monday=new Date(2026,11,28+7*n);
    const sunday=new Date(2026,11,28+7*n+6,23,59,59,999);
    assert.equal(weekNumber(monday),n);
    assert.equal(weekNumber(sunday),n);
    assert.equal(weekNumber(new Date(+sunday+1)),n+1);
    assert.equal(dateLabel(n),monday.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}));
  }
  assert.equal(first.title,'Beacon Bay blackout');
  assert.deepEqual(answerKey(first),['floats','radio','lamp']);
  assert.deepEqual(first.suggestions,['tracks','radio','magnet']);
  assert.equal(missionFor(1).title,'The singing shell');
});

test('A full rotation has 52 distinct builds, three different hosts per mission and no future shelf cards',()=>{
  const ids=new Set(), names=new Set(), titles=new Set(), builds=new Set(), hosts=new Set();
  assert.deepEqual(released(0),[first]);
  for (let n=0;n<52;n++) {
    const item=missionFor(n);
    const cards=released(n);
    assert.equal(cards.length,n+1);
    assert.deepEqual(cards[0],item);
    assert.deepEqual(cards.at(-1),first);
    assert.ok(cards.every((card,i)=>card.number===n-i));
    assert.equal(new Set(item.hosts).size,3);
    item.hosts.forEach(name=>hosts.add(name));
    ids.add(item.id);
    names.add(item.name);
    titles.add(item.title);
    builds.add(answerKey(item).join(','));
    assert.ok(item.goal && item.ending && item.clues.length===3);
    // Only authored plain text can be interpolated into the cards.
    assert.doesNotMatch(JSON.stringify(item),/[<>]/);
  }
  for (const collection of [ids,names,titles,builds]) assert.equal(collection.size,52);
  for (const key of Object.keys(parts)) {
    assert.equal(released(51).filter(item=>answerKey(item).includes(key)).length,13,key);
  }
  assert.deepEqual([...hosts].sort(),['Billy','Kaia','Kip','Lumi','Vega']);
  const next=released(52);
  assert.equal(next.length,52);
  assert.equal(next[0].id,first.id);
  assert.equal(new Set(next.map(item=>item.id)).size,52);
});

test('Each turn has one matching part, usable hints, feedback and a drawable layer',()=>{
  const art=read('family/mission/rover.svg');
  for (const part of ['core',...Object.keys(parts)]) assert.ok(art.includes('id="'+part+'"'),part);
  for (let n=0;n<104;n++) {
    const item=missionFor(n);
    const agrees=[];
    for (const [i,{choices}] of stations.entries()) {
      const [answer,clue]=item.clues[i];
      assert.ok(clue.length>=20);
      assert.ok(choices.includes(item.suggestions[i]));
      assert.equal(choosePart(item,i,'invalid'),null);
      assert.equal(choosePart(item,i,stations[(i+1)%3].choices[0]),null);
      const results=choices.map(part=>choosePart(item,i,part));
      assert.deepEqual(results.filter(r=>r.correct).map(r=>r.part),[answer]);
      for (const result of results) {
        assert.equal(result.agrees,item.suggestions[i]===answer);
        assert.equal(result.tip,parts[answer][result.correct?3:2]);
        assert.ok(result.tip.length>15);
      }
      agrees.push(choosePart(item,i,item.suggestions[i]).correct);
    }
    assert.ok(agrees.includes(true) && agrees.includes(false),item.name);
    assert.equal(choosePart(item,3,'fan'),null);
  }
});

test('Shelf progress survives refresh, replays and stale tabs without saving guesses or other game data',()=>{
  const saved=new Map([['passport','untouched']]);
  const storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
  const shelf=robotShelf(storage), other=robotShelf(storage);
  assert.equal(shelf.read(first.id),0);
  for (const count of [0,4,1.5,'3',null]) shelf.save(first.id,count);
  assert.equal(saved.size,1);
  shelf.save(first.id,1);
  assert.equal(other.read(first.id),1);
  other.save(first.id,3);
  shelf.save(first.id,2);
  assert.equal(robotShelf(storage).read(first.id),3);
  assert.equal(shelf.read(missionFor(1).id),0);
  assert.deepEqual([...saved],[['passport','untouched'],['billyloops.family.robot.v1.0','3']]);
  for (const bad of ['NaN','2x','-1','4','00','<a>','2.9']) {
    saved.set('billyloops.family.robot.v1.0',bad);
    assert.equal(robotShelf(storage).read(0),0);
  }
});

test('The entire build still works in memory when storage is private, blocked or full',()=>{
  const denied=()=>{throw new Error('blocked');};
  for (const storage of [undefined,{getItem:denied,setItem:denied},{getItem:()=>null,setItem:denied}]) {
    const shelf=robotShelf(storage);
    for (const count of [1,2,3]) {
      shelf.save(first.id,count);
      assert.equal(shelf.read(first.id),count);
    }
    assert.equal(shelf.temporary,true);
    assert.equal(shelf.read(missionFor(1).id),0);
  }
});

test('Entry links, search and the canonical game page agree on the private family activity',()=>{
  const url='https://billyloops.com/family/mission/';
  for (const path of ['','family/','games/','passport/','parents/','game-night/weekly/','weekly/']) {
    assert.ok(read(path+'index.html').includes('href="/family/mission/"'),path);
  }
  const page=read('family/mission/index.html');
  assert.ok(page.includes('rel="canonical" href="'+url+'"'));
  assert.equal(JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]).url,url);
  assert.ok(read('sitemap.xml').includes('<loc>'+url+'</loc>'));
  assert.ok(read('assets/search-catalog.js').includes('/family/mission/'));
  for (const file of ['index.html','play.js','workshop.js','missions.js']) {
    const source=read('family/mission/'+file);
    assert.doesNotMatch(source,/sendBeacon|XMLHttpRequest|page-view\.js|engagement\.js/);
    assert.doesNotMatch(source.replace("fetch(artFile,{mode:'same-origin'})",''),/fetch\(/);
  }
});
