// The courier is drawn on the scene's native pixel grid. All motion is relative
// to the contact point between the boots, except for the loose box and icon.
const ink='#150e32', deep='#292451', joint='#504777', steel='#8986bd',
  lilac='#c0c2ec', ivory='#fff1dc', white='#fffef3', rust='#b6372e',
  orange='#fd691c', gold='#ffb626', lemon='#ffe778', red='#ff3941',
  berry='#b0163c', blush='#ff9180', glass='#0c1334', blue='#1366b0',
  cyan='#2bfcff', ice='#d3ffff';

const shells=[null,
  {[orange]:'#09c89b',[gold]:'#5cf9c3',[lemon]:'#c7ffdc',[rust]:'#006781',[lilac]:'#86ded7',[ivory]:'#7cffe3'},
  {[orange]:'#9150f4',[gold]:'#cb8dff',[lemon]:'#f5baff',[rust]:'#5132a7',[lilac]:'#a694f1',[ivory]:'#dcc2ff'},
  {[orange]:'#f73778',[gold]:'#ff80ad',[lemon]:'#ffc8ce',[rust]:'#a81c64',[lilac]:'#fba1bb',[ivory]:'#ffd5df'}
];

function pen(ctx,palette) {
  return (c,x,y,w=1,h=1)=>{ctx.fillStyle=palette?.[c]??c;ctx.fillRect(x,y,w,h);};
}

// A closed pizza carton, centred on (x, y). Its lid slopes down toward us.
function carton(p,x,y) {
  p(ink,x-9,y-6,18,12);
  p(ink,x-10,y-5,20,10);
  p(ink,x-11,y-3,22,7);
  p(rust,x-9,y-4,18,9);
  p(red,x-10,y-1,20,5);
  p(blush,x-10,y,20);
  p(white,x-9,y-4,18,4);
  p(ivory,x-10,y-2,20,2);
  p(red,x-8,y-5,16);
  p(orange,x-5,y-3,10,2);
  p(gold,x-4,y-4,8,3);
  p(rust,x-4,y-1,8);
  p(red,x-3,y-3,2);
  p(red,x,y-4,2);
  p(red,x+2,y-2,2);
  p(white,x-8,y+1,2,2);
  p(white,x-6,y+3,2);
  p(white,x+6,y+1,2,2);
  p(white,x+4,y+3,2);
  p(berry,x-3,y+1,6,3);
  p(ivory,x-2,y+1,4,2);
}

export function drawBox(ctx,x,y) {
  ctx.save();
  carton(pen(ctx),Math.round(x),Math.round(y));
  ctx.restore();
}

// Pepperoni slice for a 16 × 16 HUD slot.
const slice=[
  '.....######.....',
  '....#llgggg##...',
  '....#gooooggg#..',
  '....#orrrroog#..',
  '...#lgllglrrog#.',
  '...#lgppglglro#.',
  '...#lgppggggrg#.',
  '..#lgggggppgro#.',
  '..#lgppggppgo##.',
  '..#lgppgggor#...',
  '.#lgggggor##....',
  '.#ggggor##......',
  '.#ggor##........',
  '#gor##..........',
  '#gr#............',
  '.##.............'
];
const pigments={'#':ink,l:'#fff6ae',g:'#ffd245',o:orange,r:rust,p:'#ef2744'};
export function drawSlice(ctx,x,y) {
  ctx.save();
  const p=pen(ctx);
  x=Math.round(x);y=Math.round(y);
  for(let j=0;j<16;j++) for(let i=0;i<16;i++) {
    const c=pigments[slice[j][i]];
    if(c)p(c,x+i,y+j);
  }
  ctx.restore();
}

// x anchors the ankle and y is the bottom edge of the boot sole.
function boot(p,x,y,near) {
  p(ink,x-3,y-7,6,6);
  p(joint,x-2,y-6,4,3);
  p(near?lilac:steel,x-1,y-6,2,3);
  p(ink,x-4,y-5,8,5);
  p(ink,x-3,y-4,10,4);
  p(near?orange:rust,x-3,y-4,6,3);
  p(near?lemon:orange,x-2,y-4,4);
  p(near?ivory:lilac,x+2,y-3,3,2);
  p(near?lilac:steel,x+5,y-2);
  p(deep,x-3,y-1,9);
  p(steel,x+2,y-1,3);
}

function face(p,pose,t) {
  const sad=pose==='sad', happy=pose==='win';
  // Offset antenna and little red status light.
  p(ink,-9,-39,3,6); p(lilac,-8,-39,1,5);
  p(ink,-9,-41,4,5); p(ink,-10,-40,6,3);
  p(red,-9,-40,4,3); p(white,-8,-40,2); p(berry,-8,-38,3);

  // Porcelain shell with a warm racing stripe and shaded lower lip.
  p(ink,-10,-36,20,21); p(ink,-12,-35,24,19);
  p(ink,-13,-34,26,17); p(ink,-14,-32,28,14);
  p(lilac,-10,-35,20,19); p(lilac,-12,-33,24,16);
  p(lilac,-13,-32,26,12);
  p(ivory,-10,-35,20,17); p(ivory,-11,-34,22,15);
  p(ivory,-12,-32,24,11); p(ivory,11,-32,2,10);
  p(white,-8,-35,16); p(white,-11,-33,4,2);
  p(gold,-6,-35,5,6); p(orange,-7,-33,5,5); p(lemon,-5,-35,4);
  p(steel,-10,-18,4,2); p(steel,-12,-20,3,2);
  p(white,2,-17,7); p(ivory,9,-18,2);

  // The faceplate sits to the right of centre so the direction reads clearly.
  p(ink,-5,-32,15,15); p(ink,-7,-31,19,13);
  p(ink,-8,-30,21,11); p(ink,-8,-29,22,9);
  p(glass,-6,-30,17,11); p(glass,-7,-28,20,7);
  p(deep,-5,-31,15); p(joint,-5,-30,6);
  p(deep,-6,-29,5); p(deep,-7,-28,4);
  p(steel,-5,-30,2); p(joint,-6,-29,2);
  p('#193768',-4,-19,14); p(blue,6,-19,4);
  p('#585598',11,-29); p('#585598',12,-28);
  const blink=!sad && !happy && t%3.9>3.76;
  for(const x of [-2,7]) {
    if(happy || sad) {
      const dy=sad?-25:-23, sign=sad?-1:1;
      p(cyan,x-1,dy,1,2); p(cyan,x,dy-sign,1,2);
      p(ice,x+1,dy-2*sign,1,2);
      p(cyan,x+2,dy-sign,1,2); p(cyan,x+3,dy,1,2);
    } else if(blink) {
      p(cyan,x,-23,4);
    } else {
      p('#104976',x-1,-27,5,5); p(blue,x,-28,3,7);
      p(cyan,x,-27,3,5); p(ice,x+1,-27,2,2); p(white,x+1,-27);
    }
  }
  if(!sad) {p(cyan,2,-22);p(cyan,3,-21,2);p(cyan,5,-22);}
  else {p(cyan,3,-21,2);p(cyan,2,-20);p(cyan,5,-20);}
  p(blush,-4,-22,2); p(blush,10,-22,2);

  // Round ear housing and a tiny lit communication strip.
  p(ink,-15,-29,6,10); p(ink,-17,-27,9,6); p(ink,-16,-28,8,8);
  p(rust,-15,-27,6,6); p(orange,-16,-26,7,4);
  p(gold,-14,-28,4,7); p(lemon,-15,-27,5);
  p(rust,-14,-26,4,4); p(ink,-13,-26,3,4);
  p(cyan,-12,-25,1,2);
}

export function drawBot(ctx,x,y,opts={}) {
  const {time:t=0,pose='idle',cargo=true,turbo=false}=opts;
  const run=pose==='run', fly=pose==='jump'||pose==='fall';
  const cheer=pose==='win', sad=pose==='sad';
  const frame=Math.floor(Math.max(t,0)*14)%6;
  const stride=run?[-9,-4,4,9,4,-4][frame]:fly?-9:-5;
  const bob=run?[-1,0,-1,-1,0,-1][frame]:fly?0:cheer?-Math.round(3*Math.abs(Math.sin(7*t))):sad?1:-Math.round((1-Math.cos(t*3))/2);
  const px=Math.round(x),py=Math.round(y);
  ctx.save();
  ctx.translate(px,py);
  const p=pen(ctx,shells[opts.color]);
  // Opposite-foot gait, with one foot firmly planted during each stride.
  boot(p,-stride,fly?(pose==='fall'?0:-1):run?[0,0,0,-2,-3,-1][frame]:cheer?bob:0,false);
  boot(p,stride,fly?-4:run?[-2,-3,-1,0,0,0][frame]:cheer?bob:0,true);
  ctx.translate(0,bob);
  if(opts.jet){
    p(ink,-20,-22,8,16);p(gold,-19,-21,5,13);p(orange,-19,-16,5,7);
    p(ice,-18,-20,2,5);p(deep,-20,-10,7,3);
    if(fly){p(cyan,-19,-7,5,8+frame);p(ice,-18,-7,3,5+frame);}
  }
  if(turbo && (fly||run)) {
    const len=(fly?12:8)+(frame%3)*2;
    p(blue,-13-len,-13,len,4);
    p(cyan,-12-len,-12,len,2);
    p(ice,-12-len/2,-13,len/2,3);
    p(cyan,-13-len,-9,5);p(ice,-17-len,-11,3);
    p(blue,-9-len,-7,6);
  }
  // Jet pack, collar, suit and front control light.
  p(ink,-15,-16,8,10); p(ink,-16,-14,8,6);
  p(orange,-14,-15,6,8); p(gold,-15,-14,3,5);
  p(rust,-14,-9,6,2); p(lemon,-14,-14,3);
  p(ink,-10,-18,20,12); p(ink,-8,-9,16,4);
  p(deep,-8,-10,15,4); p(steel,-4,-7,7);
  p(orange,-8,-16,17,8); p(gold,-3,-14,11,6);
  p(lemon,-1,-14,9,2); p(ink,1,-13,5,4);
  p(cyan,2,-12,3,2); p(white,2,-12);
  p(berry,-8,-17,17,3); p(red,-6,-15,13);
  p(blush,3,-15,3);
  if(cargo) {
    p(ink,6,-9,15,4); p(lilac,7,-8,13,2);
    p(ink,-9,-13,7,6); p(ink,-7,-10,16,5);
    p(lilac,-8,-12,5,4); p(white,-7,-12,4,2);
    p(steel,-6,-9,12,3); p(ivory,-4,-9,8,2);
    p(ink,3,-10,8,6); p(lilac,4,-9,6,4); p(ivory,5,-9,5,3);
  } else {
    const reach=cheer?6:run?Math.round(stride/3):0;
    p(ink,8,-13-reach,6,5+Math.max(0,reach));p(lilac,9,-12-reach,4,3+Math.max(0,reach));
    p(ink,11,-13-reach,6,6);p(ivory,12,-12-reach,4,4);
    if(cheer) {
      p(ink,-18,-15,9,6); p(steel,-17,-14,7,4);
      p(ink,-19,-20,6,10); p(lilac,-18,-19,4,8);
      p(ink,-21,-23,7,7); p(lilac,-20,-22,5,5); p(white,-20,-22,4,3);
    } else {
      const hand=sad?-9:-12+reach;
      p(ink,-13,Math.min(hand,-14),8,6+Math.abs(hand+14));
      p(steel,-12,Math.min(hand,-14)+1,6,4+Math.abs(hand+14));
      p(ink,-15,hand,7,6);p(lilac,-14,hand+1,5,4);p(white,-13,hand+1,4,2);
    }
  }
  ctx.translate(run?1:0,sad?1:0);
  face(p,pose,t);
  if(cargo)carton(pen(ctx),run?15:16,sad?-14:-13);
  ctx.restore();
}
