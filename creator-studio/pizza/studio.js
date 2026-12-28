import {intro} from './hazards.mjs';
import {clean,defaultGame,labels,powers,tune,profile,generate} from './maker.mjs';

const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const groups={world:['World','planet'],bot:['Bot','robot'],motion:['Physics','orbit'],level:['Course','flag'],score:['Points','star']};
const names={hazard:'Hazards',color:'Paint',power:'Ability',speed:'Speed',jump:'Jump',gravity:'Gravity',roofs:'Roofs',gaps:'Gaps',gates:'Gates',base:'Pizza',bonus:'Turbo'};
const storageKey='billy.rooftop.studio.v1';
function read(){
  try{return JSON.parse(localStorage.getItem(storageKey))||{};}catch{return {};}
}
const saved=read();
export const studio={game:clean(saved.game),tab:'world',persistent:true};
const counters={creations:0,finished:0,replays:0,copies:0};
for(const key of Object.keys(counters)){
  const n=saved.stats?.[key];
  if(Number.isSafeInteger(n)&&n>=0)counters[key]=n;
}
let lastBuild=typeof saved.last==='string'?saved.last:'';
export function save(){
  if(studio.challenge)return;
  try{
    localStorage.setItem(storageKey,JSON.stringify({game:studio.draft?clean(saved.game):studio.game,stats:counters,last:lastBuild}));
    studio.persistent=true;
  }catch{studio.persistent=false;}
}
export function record(key){
  if(!studio.canCount?.())return;
  if(key==='play'){
    const build=JSON.stringify(studio.game);
    key=build===lastBuild?'replays':'creations';
    lastBuild=build;
  }
  counters[key]++;save();return key;
}
export function showStats(){
  if(!studio.canCount?.())return '<p>Play stats are off.</p>';
  const titles={creations:'Builds tried',finished:'Deliveries',replays:'Replays',copies:'Prompts copied'};
  return Object.entries(counters).map(([key,n])=>'<div class="outcome"><b>'+n+'</b>'+titles[key]+'</div>').join('');
}
export function modify(key,value){
  if(key==='tune')studio.game=tune(studio.game);
  else if(key==='reset')studio.game={...defaultGame};
  else if(key==='mix')studio.game=generate();
  else if(key==='tab'){studio.tab=value;return;}
  else if(Object.hasOwn(labels,key))studio.game[key]=value;
  if(studio.draft){
    studio.draft=false;
    history.replaceState(null,'','?mode=creator');
    document.querySelector('#save-note').textContent='Your design saves in this browser. Counts stay on this device.';
  }
  save();
}
const hints={
  world:['I love a sunset delivery. Try changing your bot’s paint next!','Next stop, Neon City! Try Turbo speed to earn a delivery bonus.','Want a moon bounce? Try Light gravity under Physics.'],
  speed:['Slow gives you more time to hit green.','Normal speed is a good way to learn the route.','Turbo speeds up the meter. Deliver the pizza to earn a bonus!'],
  gravity:['Light gravity keeps you in the air longer. See the higher arc?','Earth gravity gives a medium pull. Compare the arc on Light.','Heavy gravity pulls your bot down sooner. Try a stronger jump.'],
  jump:['A low jump means less time in the air. Watch for gates!','Medium lift works for most low gates. Try a tall one.','A high jump gives you more room above the gates.'],
  gaps:['Short gaps make the green zone wider.','Normal gaps give you a little room to miss the center.','Wide gaps need better timing. Aim for the center of the green.'],
  gates:['No gates. Try Low to add a new obstacle.','Each gate is worth 10 points if you deliver.','Tall gates need a high arc. A shield also works.']
};
export function tip(key){
  const d=studio.game,p=profile(d);
  if(p.blocked)return 'The red path hits a gate. Try a higher jump, lighter gravity or Shield.';
  if(key==='mix')return 'I mixed up the settings. See if you can deliver on this new route!';
  if(key==='tune')return 'Try '+labels.jump[d.jump]+' jump and '+labels.gravity[d.gravity]+' gravity. Your new path clears the gates!';
  if(key==='color')return labels.color[d.color]+' looks good! Pick an ability for your bot.';
  if(key==='bot')return 'Pick a paint color and one ability. Watch the bot on the first roof.';
  if(['score','base','bonus'].includes(key))return 'Set the delivery reward and Turbo bonus. No pizza still means zero points!';
  if(key==='power')return ['Try wide gaps with Steady. You’ll have more time to tap Jump.','Watch the dotted path lift. Can you clear a tall gate now?','The mint bubble protects your pizza. Try it on a low jump.','Try the jump from the guided challenge.'][d.power];
  if(key==='roofs')return 'Your bot needs '+(d.roofs+2)+' jumps now. See how the route changes?';
  if(key==='motion')return 'Change one setting at a time. Watch the dotted jump path.';
  if(key==='level'||key==='hazard')return intro[d.hazard]||'Try moving lifts, drones, wind or all three. Red dots mean a gate blocks the jump.';
  if(key==='welcome'||key==='reset')return 'Make it yours! Pick a world, tune your bot, then play your game.';
  return hints[key]?.[d[key]]||hints.world[d.world];
}
function row(key){
  const d=studio.game;
  const options=labels[key].map((label,i)=>{
    const content=key==='color'?'<span class="paint paint-'+i+'"></span><span class="sr">'+label+'</span>':label;
    return '<button data-set="'+key+'" data-value="'+i+'" aria-pressed="'+(d[key]===i)+'" title="'+label+'">'+content+'</button>';
  }).join('');
  return '<div class="setting" role="group" aria-label="'+names[key]+'"><b>'+names[key]+'</b><div class="seg '+key+'">'+options+'</div></div>';
}
export function toolbox(){
  const d=studio.game,tab=studio.tab;
  const tabs=Object.entries(groups).map(([id,[title,glyph]])=>
    '<button data-tool="'+id+'" aria-pressed="'+(id===tab)+'">'+icon(glyph)+title+'</button>').join('');
  let options='';
  if(tab==='world'){
    options='<div class="worlds">'+labels.world.map((name,i)=>
      '<button aria-pressed="'+(i===d.world)+'" data-set="world" data-value="'+i+'"><span class="poster scene-'+i+'"></span>'+
      '<span>'+name+'</span>'+icon('check')+'</button>').join('')+'</div>';
  }else if(tab==='bot'){
    options=row('color')+row('power')+'<div class="detail">'+icon(['target','bolt','shield','game'][d.power])+powers[d.power]+'</div>';
  }else if(tab==='score'){
    options=row('base')+row('bonus')+'<div class="detail">'+icon('star')+(d.speed===2?'Turbo is on.':'Choose Turbo in Physics for the bonus.')+' Each gate adds 10.</div>';
  }else{
    options=(tab==='motion'?['speed','jump','gravity']:['roofs','gaps','gates','hazard']).map(row).join('');
  }
  return '<div class="toolbox"><div class="tabs" role="group" aria-label="Creator tools">'+tabs+'</div><div class="settings">'+options+'</div></div>';
}
