import {move,phase,gesture,blend,windowAt,ease,gripUniform} from './hand-gesture.js?v=palm1';
// The camera looks along -Z. One unit is one texel in the 1536 × 1024 rest pose.
// Casings are rigid. The vertex shader blends the sleeve and cable anchors.
const { sin, cos, PI, exp } = Math;
const rad = PI / 180;
export const jointCount = 17;
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Metacarpal, middle hinge, distal hinge and end of the pad, back to front.
export const fingers = [
  [
    [672, 709, -174],
    [517, 683, -174],
    [356, 635, -174],
    [208, 527, -174],
  ],
  [
    [562, 768, -58],
    [325, 733, -58],
    [222, 622, -58],
    [134, 499, -58],
  ],
  [
    [642, 857, 58],
    [453, 781, 58],
    [370, 678, 58],
    [277, 533, 58],
  ],
  [
    [773, 851, 174],
    [618, 787, 174],
    [522, 707, 174],
    [414, 608, 174],
  ],
];
export const thumb = [
  [1063, 610, -135],
  [986, 510, -135],
  [826, 466, -135],
];
export const wrist = [1159,804,146];

// Column-major: parent · T(pivot) · Rz(curl) · Ry(splay) · Rx(roll) · T(-pivot).
function hinge(out, i, parent, pivot, curl, splay = 0, roll = 0) {
  const [x, y, z] = pivot,
    a = curl * rad,
    b = splay * rad,
    c = roll * rad;
  const A = cos(a),
    B = cos(b),
    C = cos(c),
    u = sin(a),
    v = sin(b),
    w = sin(c);
  const to = i * 16,
    from = parent * 16;
  for (let k = 0; k < 3; k++) {
    const p = out[from + k],
      q = out[from + 4 + k],
      r = out[from + 8 + k];
    const h = A * p + u * q,
      l = A * q - u * p,
      m = v * h + B * r;
    const dx = B * h - v * r,
      dy = C * l + w * m,
      dz = C * m - w * l;
    out[to + k] = dx;
    out[to + 4 + k] = dy;
    out[to + 8 + k] = dz;
    out[to + 12 + k] = out[from + 12 + k] + (p - dx) * x + (q - dy) * y + (r - dz) * z;
  }
  out[to + 15] = 1;
}

// Slow presentation, release, then a shorter catch. Continuous periodic curves
// keep velocity smooth through every turnaround. Joints close in succession.
export const period = 9.6;
const beat = (2 * PI) / period;
function curlAt(t) {
  return 0.67 * sin(t) + 0.265 * sin(2 * t - 0.55) - 0.145 * cos(3 * t + 0.12);
}
// The forearm leads. The wrist bends later and partially counter-rotates
// on the return so the open palm stays facing the viewer.
function armPose(out,t,[x,y],reach,idle=false) {
  out.set(identity);
  const m=idle?still:move;
  // The root is the forearm drive. Translation is applied once so the
  // coupling, all cable sockets and each finger inherit the same travel.
  out[12]=19*m.scoop-69*m.arm-71*m.reach+22*m.grip-40*m.pop;
  // Extend a little less when the longest digit starts fully straight.
  out[12]+=36*m.open*ease(.02,.72,-curlAt(t-.245));
  out[13]=25*m.scoop-33*m.arm-68*m.reach+21*m.impact+20*m.grip-53*m.pop;
  out[14]=36*m.arm+30*m.reach;
  hinge(out,1,0,[1630,820,0],
    blend(1.75*sin(t+.54)+.64*sin(2*t),3.3+1.75*m.reach+1.8*m.pop-1.8*m.grip,m.arm),
    blend(3.4*sin(t-.53)+1.7*x,-3+4*m.grip,m.arm),
    blend(14*sin(t+.62)+4*sin(2*t-.4)+3*x,9-18*m.grip-4*m.reach+4*m.pop,m.arm));
  hinge(out,2,1,wrist,
    blend(3.2*sin(t-1.2)-1.35*y+.9*reach,-2.8+9.6*m.grip-2.25*m.impact+5*m.pop+.8*sin(2*t),m.arm)-1.45*m.scoop,
    blend(5.4*sin(t+.28)-3*x,2+2*m.reach-5*m.grip,m.arm),
    blend(-8.8*cos(t-.34)+3.5*sin(2*t-1)+2*x+reach,-9+13*m.grip+2*sin(2*t),m.arm));
}
const still=gesture(-1);

export function pose(out, seconds, point = [0, 0], energy = 0, reach = 0) {
  const t = seconds * beat,
    [x, y] = point;
  armPose(out, t, point, reach);
  for (let i = 0; i < 4; i++) {
    const [root, pip, dip] = fingers[i],
      id = 3 + i * 3;
    const a = t - i * 0.245,
      follow = 2.1 * reach + 0.8 * energy - 1.25 * y;
    const flex = curlAt(a),
      offset = 0.82 + 0.065 * i;
    // A small independent flex travels along the fingertips between larger gestures.
    const ripple = exp(5.2 * (cos(2 * a + 1.2 - i * 0.55) - 1));
    const pluck = exp(10 * (cos(t - 3.15 - i * 0.28) - 1));
    // Wind up, scoop, wrap. Proximal joints lead and the pads close last.
    const lag=.041*i;
    const closed=[[31,80,76],[39,62,56],[24,42,58],[15,35,73]][i];
    const pre=[[13,15,9],[16,13,8],[11,13,8],[10,12,7]][i];
    const curl=(idle,j)=>{
      const delay=lag+.078*j;
      const cradle=windowAt(.32+delay*.45,.83+delay*.45,2.30,2.94,phase);
      const grip=windowAt(.705+delay,1.17+delay,2.02+.16-delay*.52,2.47+.16-delay*.52,phase);
      const a=blend(idle,pre[j],cradle)-move.open*(j===0?6:3);
      return blend(a,closed[j]+move.squeeze*(j===0?.55:2.2),grip)-move.pop*(j===0?4.5:3.3);
    };
    const quiet=1-move.arm*.97;
    hinge(out,id,2,root,curl(offset*(5.1*flex-.75)+follow+ripple,0),
      (i-1.6)*(1.65*sin(a-.7)+1.2*x)*quiet+(1.5-i)*3*move.grip,1.2*sin(a)*quiet);
    hinge(out,id+1,id,pip,curl(offset*(10.4*curlAt(a-.105)-1.8)+follow*1.4+ripple*3.8+6.5*pluck,1),
      2.7*sin(a-.2)*quiet,1.5*cos(a+.7)*quiet);
    hinge(out,id+2,id+1,dip,curl(8.5*curlAt(a-.16)+2.5*ripple+2.4*reach+7*pluck,2),
      3.5*cos(a+.55)*quiet,2*sin(a-.6)*quiet);
  }
  const open=.5+.5*cos(t+.7), hold=windowAt(.81,1.395,2.025,2.475,phase);
  hinge(out,15,2,thumb[0],blend(-7*sin(t-.84)-3*reach+1.5*x-4-12*open*open,-17,hold)+move.open*8,
    blend(4*cos(t),23,hold),-4*sin(t));
  hinge(out,16,15,thumb[1],blend(-10*curlAt(t-.46)-3.5+2.2*y-4*reach,-34-move.squeeze*2,hold),
    blend(4*sin(t),30,hold),2*cos(t));

  return out;
}

// Project the socket in the palm to the ribbon's 900 × 600 coordinate space.
// Hover vertically over this point, even when the wrist tips or the pointer moves.
const toCanvas = 900 / 1536;
const base = new Float32Array(3 * 16),virtualRest=new Float32Array(3*16);
export function palmFrame(seconds, point = [0, 0], energy = 0, reach = 0) {
  const t = seconds * beat;
  armPose(base, t, point, reach);
  const project = (k) => (782 * base[k] + 674 * base[k + 4] + 30 * base[k + 8] + base[k + 12]) * toCanvas;
  const palmY=project(33),hoverX=project(32);
  // Hover and contact have distinct spaces. The ribbon stays aloft until
  // the drive has extended, then sinks down onto the moving palm seat.
  const rest=virtualRest;
  armPose(rest,t,point,reach,true);
  const free=k=>(782*rest[k]+674*rest[k+4]+30*rest[k+8]+rest[k+12])*toCanvas;
  const hoverY=free(33)-193-3*sin(2*t-.42)-2*energy-3*reach;
  const grip=k=>(792*base[k]+(623+7*move.impact+6*move.squeeze)*base[k+4]+83*base[k+8]+base[k+12]);
  const x=blend(free(32),grip(32)*toCanvas,move.float);
  const y=blend(hoverY,grip(33)*toCanvas,move.float)-move.rebound*17;
  gripUniform.set([x/toCanvas,y/toCanvas,grip(34),move.float]);
  return {x,y,palmY,hoverX,roll:Math.atan2(base[33],base[32]),pitch:Math.atan2(base[38],base[42])};

}

export function lighting(seconds, point, energy, reach) {
  const t = seconds * beat;
  const { x, y } = palmFrame(seconds, point, energy, reach);
  return [x / toCanvas, y / toCanvas, 2 * t, energy+reach*.39+.15*move.float+.25*move.flash];
}

// Project the same joints used for drawing. Each link is a padded capsule
// so a fingertip tap still lands when the hand moves by a frame.
export function hitsHand(x,y,pad,t,drift,reach){
 const m=pose(new Float32Array(272),t,drift,0,reach);
 function project(i,[a,b,c]){
   const k=16*i;
   return [a*m[k]+b*m[k+4]+c*m[k+8]+m[k+12],a*m[k+1]+b*m[k+5]+c*m[k+9]+m[k+13]];
 }
 function link(i,a,b,r){
   const [ax,ay]=project(i,a),[bx,by]=project(i,b),dx=bx-ax,dy=by-ay;
   const s=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
   return Math.hypot(x-ax-dx*s,y-ay-dy*s)<=r+pad;
 }
 if(link(1,[1180,820,0],[1760,825,0],159)||link(2,[671,799,0],[1082,769,0],145))return true;
 for(let i=0;i<5;i++){
   const row=i===4?thumb:fingers[i];
   for(let j=0;j<row.length-1;j++){
     if(link(3+3*i+j,row[j],row[j+1],i===4?59:51))return true;
   }
 }
 return false;
}
