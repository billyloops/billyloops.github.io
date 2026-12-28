export const speeds=['Slow','Normal','Fast']
export const choices={pilot:['Robot','Rocket','Alien'],world:['Galaxy','Mars','Aurora'],power:['None','Shield','Magnet','Boost']}
const basic={pilot:0,world:0,power:0}
export const presets=[{...basic,goal:5,rocks:false,speed:0},{...basic,goal:10,rocks:true,speed:1},{...basic,goal:15,rocks:true,speed:2}]
export function sentence({pilot,world,power,goal,rocks,speed}){
 return 'Fly '+['a robot','a rocket','an alien'][pilot]+' '+['through the galaxy','over Mars','under the aurora'][world]+' at '+speeds[speed].toLowerCase()+' speed. Collect '+goal+(goal===1?' star':' stars')+(rocks?' and dodge asteroids.':' with no asteroids.')+[' No power-up.',' Add a shield.',' Add a magnet.',' Add a speed boost.'][power]
}
export function parse(text,current){
 let r={...basic,...current},t=text.toLowerCase(),found=0
 const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
 t=t.replace(/twenty[- ](one|two|three|four|five|six|seven|eight|nine)/g,(_,w)=>20+words.indexOf(w)).replace(/\bthirty\b/g,'30').replace(/\b[a-z]+\b/g,w=>words.includes(w)?words.indexOf(w):w)
 const goal=t.match(/(-?\d+(?:\.\d+)?)\s*(?:gold(?:en)?\s+)?stars?\b/)||t.match(/(?:collect|gather|goal|catch)\s*:?\s*(-?\d+)/)
 if(goal){if(!Number.isInteger(+goal[1])||goal[1]<1||goal[1]>30)return {error:'Choose a goal from 1 to 30 stars.'};r.goal=+goal[1];found++}
 if(/\b(asteroids?|rocks?|meteors?)\b/.test(t)){
 r.rocks=!/(?:no|without|remove|disable|zero|0|turn off)\s+(?:any |the )?(?:asteroids?|rocks?|meteors?)|(?:asteroids?|rocks?|meteors?) (?:off|disabled)/.test(t);found++}
 let speed=t.match(/\b(slow(?:ly|er)?|easy|normal|medium|fast(?:er)?|quick(?:ly)?|turbo)\b/g)?.at(-1)
 if(speed){r.speed=/slow|easy/.test(speed)?0:/normal|medium/.test(speed)?1:2;found++}
 for(let m of t.matchAll(/\b(robot|bot|rocket|spaceship|ship|alien|ufo|galaxy|outer space|mars|red planet|ice planet|aurora|northern lights|(?:no|without|remove|disable) (?:a |the )?(?:power[ -]?ups?|shield|magnet|boost)|shield|magnet|boost)\b/g)){
 let w=m[0];found++
 if(/^(robot|bot|rocket|spaceship|ship|alien|ufo)$/.test(w))r.pilot=/alien|ufo/.test(w)?2:/bot/.test(w)?0:1
 else if(/^(galaxy|outer space|mars|red planet|ice planet|aurora|northern lights)$/.test(w))r.world=/galaxy|outer/.test(w)?0:/mars|red/.test(w)?1:2
 else r.power=['','shield','magnet','boost'].indexOf(w)>0?['','shield','magnet','boost'].indexOf(w):0
 }
 return found?{rules:r}:{error:'Try “Fly an alien over Mars with a magnet.”'}
}
export function code(r){return [r.goal,+r.rocks,r.speed,r.pilot,r.world,r.power].join('-')}
export function decode(value){if(!/^(?:[1-9]|[12]\d|30)-[01]-[012](?:-[012]-[012]-[0-3])?$/.test(value))return null;let [goal,a,speed,pilot=0,world=0,power=0]=value.split('-').map(Number);return {goal,rocks:!!a,speed,pilot,world,power}}
export function pull(o,p,dt){let l=Math.hypot(p.x-o.x,p.y-o.y);if(l>0&&l<100){let f=Math.min(1,dt*190/l);o.x+=(p.x-o.x)*f;o.y+=(p.y-o.y)*f}}
