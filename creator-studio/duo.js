import {drawBot} from './pizza/courier.js'
import {labels} from './pizza/maker.mjs'
import {decode as pizza} from './pizza/links.mjs'
export function courier(canvas,t,color=0){
 const c=canvas.getContext('2d');c.clearRect(0,0,160,100);c.imageSmoothingEnabled=false
 c.save();c.scale(1.55,1.55);drawBot(c,54,55,{time:t,pose:'idle',cargo:true,color});c.restore()
}
export function pizzaRow(item,el){
 const d=pizza(item.rules)
 el.innerHTML='<div class="cover delivery scene'+d.world+'"><canvas width="160" height="100"></canvas></div><strong></strong><small></small><footer><button class="primary">Play</button><button>Edit</button></footer>'
 courier(el.querySelector('canvas'),0,d.color)
 el.querySelector('strong').textContent=item.name
 el.querySelector('small').textContent=['Rooftop Pizza Run',labels.world[d.world],(3+d.roofs)+' roofs',labels.speed[d.speed],d.hazard?labels.hazard[d.hazard]:'No hazards'].join(' · ')
 const [go,edit]=el.querySelectorAll('button')
 go.onclick=()=>location.assign('./pizza/?run='+item.rules+'&saved='+encodeURIComponent(item.id))
 edit.onclick=()=>location.assign('./pizza/?mode=creator&build='+item.rules+'&saved='+encodeURIComponent(item.id))
}
