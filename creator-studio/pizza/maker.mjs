import {mechanics,conditions} from './hazards.mjs';
import {course} from './rules.mjs';

// Only the indices of these presets are read from storage. Never render saved text.
export const labels={
  world:['Sunset','Neon City','Moon Base'],
  color:['Amber','Mint','Violet','Rose'],
  power:['Steady','Jetpack','Shield','Classic'],
  speed:['Slow','Normal','Turbo'],
  jump:['Low','Medium','High'],
  gravity:['Light','Earth','Heavy'],
  roofs:['3','4','5'],
  gaps:['Short','Normal','Wide'],
  gates:['Off','Low','Tall'],
  base:['50','100','200'],bonus:['25','50','100'],hazard:['Off','Lifts','Drones','Wind','All']
};
export const defaultGame={world:1,color:1,power:0,speed:1,jump:1,gravity:1,roofs:0,gaps:1,gates:0,base:1,bonus:1,hazard:0};
export function clean(data){
  const game={...defaultGame};
  for(const key of Object.keys(game)){
    const v=data?.[key];
    if(Number.isInteger(v)&&v>=0&&v<labels[key].length)game[key]=v;
  }
  return game;
}

export function profile(d){
  // Distance above the line between the two landing points. The horizontal
  // velocity adapts to the gap, so a timed jump can always reach the next roof.
  const v=[145,181,214][d.jump], g=[340,440,560][d.gravity];
  const rate=[.77,1,1.35][d.speed];
  const classic=d.power===3;
  const height=classic?Math.round([32,53,67][d.jump]*[1.15,1,.74][d.gravity]):Math.round(v*v/(2*g))+(d.power===1?12:0);
  const gate=[0,29,48][d.gates];
  const window=(d.power===0?35:26)+(1-d.gaps)*6;
  const blocked=gate>=height&&d.power!==2;
  return {height,gate,blocked,window,rate,
    duration:(classic?[1.12,.88,.66][d.speed]*[.8,1,1.2][d.jump]*[1.15,1,.86][d.gravity]:(2*v)/(g*rate))*(1+.13*(d.gaps-1)),
    meter:classic&&d.speed===2?.95:.73*rate,boost:d.power===1,shield:d.power===2};
}
export function layout(d){
  const roofs=course(d.roofs+3);
  const trim=[-6,0,7][d.gaps];
  return roofs.map((r,i)=>{
    const left=i===0?0:trim,right=i===roofs.length-1?0:trim;
    const x=r.x+left,w=r.w-left-right;
    return {...r,x,w,cx:x+Math.floor(w/2)-3};
  });
}
export function jumpResult(d,position,assist){
  const {window,blocked}=profile(d);
  if(!assist&&Math.abs(position-.5)>window/100+1e-9)return 'miss';
  return blocked?'gate':'land';
}
export function tune(d){
  if(!profile(d).blocked)return {...d};
  // Change as few controls as possible. Never remove the player's gates.
  for(const patch of [{jump:2},{gravity:0},{jump:2,gravity:1}]){
    const choice={...d,...patch};
    if(!profile(choice).blocked)return choice;
  }
}
export function generate(random=Math.random){
  const d={};
  for(const [key,list] of Object.entries(labels))d[key]=Math.floor(random()*list.length);
  return tune(d);
}
export function rewards(d,delivered=true){
  const delivery=delivered?Number(labels.base[d.base]):0;
  const speed=delivered&&d.speed===2?Number(labels.bonus[d.bonus]):0;
  const gates=delivered&&d.gates?(d.roofs+2)*10:0;
  return {delivery,speed,gates,total:delivery+speed+gates};
}
export const powers=[
  'Steady makes the green timing zone wider.',
  'Jetpack adds 12 pixels of lift to every jump.',
  'Shield lets the bot pass through gates safely.',
  'Classic uses the original guided jump at Medium strength and Earth gravity.'
];
export function exportGame(d){
  const name=k=>labels[k][d[k]];
  const info=profile(d),w=Math.round(conditions(d,info.window,0,.5).radius*1000)/10;
  const towers=layout(d).map(r=>[r.x,r.y,r.w]);
  return [
    'Build a playable mobile game called Rooftop Pizza Run in a single HTML file. Draw an original pixel-art '+name('world')+' skyline. Draw the delivery robot in '+name('color')+', carrying a pizza. Give it the '+name('power')+' ability. '+powers[d.power],
    'Cross '+name('roofs')+' rooftops with '+name('gaps').toLowerCase()+' gaps to a checkered flag. Use a 400 × 234 canvas scaled for phones. Each roof is [left, top, width] in pixels. Use '+JSON.stringify(towers)+'. '+(info.gate?'Place a '+name('gates').toLowerCase()+' energy gate '+info.gate+' pixels high halfway across each gap, measured above the line joining the rooftops.':'Omit energy gates.'),
    'Set speed to '+name('speed')+', jump strength to '+name('jump')+' and gravity to '+name('gravity')+'. Tap or press Space when a bouncing marker is between '+(50-w)+'% and '+(50+w)+'% of a timing bar. Move it '+(info.meter*(d.hazard?.72:1)).toFixed(2)+' bar widths per second. Allow jump assist. A mistimed jump retries the same roof.',
    d.hazard?mechanics[d.hazard]+(d.hazard>=3?' Shift both timing bounds by −21 × sin(1.7 × seconds + 0.75) percentage points.':'')+' Freeze all hazards at takeoff. Jump assist aligns hazards automatically.':'',
    'Animate each jump for '+info.duration.toFixed(2)+' seconds. At fraction t of the jump, lift the robot 4 × '+info.height+' × t × (1 − t) pixels above the line between landings, including any jetpack boost. A gate at or above jump height blocks the bot unless shielded. Offer an editor to change physics and retry.'+(info.blocked?' This version is a debugging challenge. Start with the blocked jump, then let me tune it.':''),
    'Give '+name('base')+' points for delivering the pizza, '+name('bonus')+' extra for Turbo and 10 per gate passed. Apply every bonus only on delivery. Show '+rewards(d).total+' points for a successful run with these settings. A dropped pizza always earns 0. Include replay and edit buttons.'
  ].filter(Boolean).join('\n\n');
}
