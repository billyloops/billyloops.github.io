import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read, existsSync} from 'node:fs'
import {gamePaths} from '../assets/game-coverage.js'
const home=read('index.html','utf8')
test('Homepage offers the lab and three playable episodes without losing the other challenges',()=>{
  const routes=['/ai-news-lab/',gamePaths.labagent,gamePaths.labmoney,gamePaths.labdetective]
  assert.deepEqual(routes,['/ai-news-lab/','/ai-news-lab/agent/','/ai-news-lab/challenge/','/ai-news-lab/detective/'])
  assert.equal(gamePaths.news,'/play-the-news/')
  assert.equal(home.split('id="news-lab"').length,2)
  const feature=home.split('id="news-lab"')[1].split('</section>')[0]
  assert.deepEqual([...feature.matchAll(/<a [^>]*href="([^"]+)"[^>]*data-episode="(\d)"/g)].map(m=>[m[1],Number(m[2])]),routes.map((s,i)=>[s,[0,3,1,2][i]]))
  for(const [,src] of feature.matchAll(/src(?:set)?="([^"]+)"/g))assert.ok(existsSync(src.slice(1)),src)
  for(const url of routes){
    const html=read(url.slice(1)+'index.html','utf8')
    assert.ok(html.includes('href="https://billyloops.com'+url+'"'),url)
    assert.match(html,/href="\/page-privacy\/"/)
    assert.ok(read('sitemap.xml','utf8').includes('https://billyloops.com'+url+'</loc>'))
  }
  assert.match(read('ai-news-lab/index.html','utf8'),/href="\/#news-lab"/)
  for(const path of ['games/loophole-bot/','games/fix-the-prompt/','/creator-studio/run/','/creator-studio/#challenges','/red-team/','/vision-lab/'])assert.ok(home.includes(path),path)
})
