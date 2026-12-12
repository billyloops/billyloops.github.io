import { fingers, thumb } from './hand-rig.js?v=palm1';

// Pairs of opposite edges surveyed on the original hand. These are sections
// through individual casings, from which we build convex metal shells.
const arm = [
  [1120, 752, 1120, 851],
  [1140, 717, 1140, 926],
  [1180, 684, 1180, 948],
  [1206, 681, 1206, 955],
  [1235, 692, 1235, 957],
  [1261, 682, 1261, 965],
  [1291, 676, 1291, 968],
  [1323, 684, 1323, 969],
  [1360, 675, 1360, 977],
  [1415, 663, 1415, 989],
  [1484, 649, 1484, 1003],
  [1538, 638, 1538, 1016],
  [1596, 627, 1596, 1030],
];
const palm = [
  [627, 756, 627, 840],
  [641, 724, 641, 889],
  [661, 708, 661, 910],
  [680, 680, 680, 916],
  [717, 674, 717, 921],
  [740, 673, 740, 921],
  [761, 678, 761, 917],
  [781, 672, 781, 925],
  [823, 671, 823, 931],
  [859, 669, 859, 932],
  [886, 667, 886, 932],
  [922, 657, 922, 929],
  [956, 642, 956, 922],
  [966, 631, 966, 920],
  [988, 624, 988, 918],
  [1004, 617, 1004, 916],
  [1031, 612, 1031, 914],
  [1055, 611, 1055, 914],
  [1082, 615, 1082, 916],
  [1108, 622, 1108, 920],
  [1130, 634, 1130, 906],
  [1153, 652, 1153, 891],
  [1170, 679, 1170, 873],
  [1180, 708, 1180, 853],
  [1193, 762, 1193, 832],
];
const thumbBase = [
  [1105, 689, 1125, 692],
  [1093, 659, 1163, 682],
  [1043, 636, 1156, 644],
  [1014, 617, 1151, 593],
  [1000, 608, 1130, 570],
  [990, 589, 1110, 553],
  [968, 567, 1062, 522],
  [970, 552, 1024, 496],
  [981, 533, 1011, 490],
  [992, 513, 1002, 493],
];
const thumbPad = [
  [943, 560, 983, 479],
  [922, 553, 972, 475],
  [900, 545, 940, 469],
  [874, 536, 902, 460],
  [850, 523, 878, 453],
  [832, 508, 857, 447],
  [823, 493, 839, 447],
  [821, 484, 829, 452],
  [820, 476, 823, 461],
  [820, 471, 820, 470],
];
const nearPad = [
  [486, 724, 518, 681],
  [470, 727, 520, 668],
  [465, 720, 510, 648],
  [455, 703, 496, 630],
  [441, 675, 478, 613],
  [423, 646, 459, 600],
  [414, 628, 441, 595],
  [411, 618, 429, 595],
  [413, 611, 419, 600],
  [415, 605, 416, 604],
];
const middlePad = [
  [342, 691, 381, 626],
  [324, 691, 382, 617],
  [312, 682, 374, 591],
  [305, 666, 361, 571],
  [293, 632, 343, 551],
  [279, 593, 325, 538],
  [270, 566, 307, 531],
  [267, 551, 292, 529],
  [271, 544, 282, 533],
  [274, 540, 275, 539],
];
const farPad = [
  [191, 633, 234, 568],
  [179, 631, 237, 560],
  [170, 619, 228, 542],
  [162, 595, 215, 524],
  [149, 560, 198, 508],
  [135, 530, 177, 495],
  [129, 515, 160, 489],
  [128, 506, 147, 490],
  [132, 501, 139, 495],
  [135, 499, 136, 498],
];
// Articulated knuckle-to-knuckle links. Inner copper tendons sit behind the
// shell lips and are carried under the circular joint seals.
const baseLink = [
  [753, 846, 756, 830],
  [747, 866, 747, 811],
  [724, 872, 731, 792],
  [688, 879, 714, 777],
  [658, 866, 675, 762],
  [624, 852, 646, 754],
  [618, 846, 634, 751],
  [606, 837, 624, 761],
  [603, 830, 614, 775],
  [603, 820, 612, 779],
  [608, 800, 613, 786],
];
const nearLink = [
  [590, 813, 608, 781],
  [577, 819, 604, 766],
  [549, 824, 604, 747],
  [534, 809, 577, 733],
  [513, 783, 550, 714],
  [495, 757, 540, 689],
  [488, 743, 528, 689],
  [495, 730, 520, 705],
];
const middleLink = [
  [416, 800, 465, 757],
  [400, 802, 454, 724],
  [392, 795, 451, 715],
  [377, 769, 439, 700],
  [360, 744, 420, 680],
  [341, 723, 405, 656],
  [335, 710, 391, 649],
  [350, 700, 376, 673],
];
const farLink = [
  [278, 742, 311, 687],
  [264, 729, 299, 672],
  [244, 706, 290, 641],
  [221, 675, 275, 614],
  [200, 657, 258, 604],
  [200, 642, 248, 605],
  [212, 638, 231, 619],
];

// Missing faces behind the nearer fingers use the same manufactured link,
// placed between a different pair of rest-space pivots.
function fit([x1, y1], [x2, y2], [u1, v1], [u2, v2]) {
  const a = x2 - x1,
    b = y2 - y1,
    u = u2 - u1,
    v = v2 - v1,
    d = a * a + b * b;
  const c = (a * u + b * v) / d,
    s = (a * v - b * u) / d;
  return (x, y) => [u1 + c * (x - x1) - s * (y - y1), v1 + s * (x - x1) + c * (y - y1)];
}

export function geometry() {
  const data = [];
  const connect = (a, b) => {
    for (let j = 1; j < b.length; j++) data.push(...a[j - 1], ...b[j - 1], ...b[j], ...a[j - 1], ...b[j], ...a[j]);
  };
  // Two strips close each casing. The back is dark metal when seen edge on.
  function shell(bone, edges, z, radius, kind = 1, place = (x, y) => [x, y]) {
    const n = 10;
    const length = Math.max(...edges.map(([x, y, u, v]) => Math.hypot(u - x, v - y)));
    for (const side of [1, -1]) {
      let prev;
      for (const [x, y, u, v] of edges) {
        const [ax, ay] = place(x, y),
          [bx, by] = place(u, v);
        const dx = bx - ax,
          dy = by - ay,
          len = Math.hypot(dx, dy) || 1;
        const depth = radius * Math.min(1, (1.16 * Math.hypot(u - x, v - y)) / length);
        const row = [];
        for (let j = 0; j <= n; j++) {
          const a = (j * Math.PI) / n,
            l = -Math.cos(a),
            h = Math.sin(a) * side,
            f = (l + 1) / 2;
          row.push([
            ax + f * dx,
            ay + f * dy,
            z + depth * h,
            bone,
            (dx / len) * l,
            (dy / len) * l,
            h,
            side > 0 ? kind : 4,
            x + f * (u - x),
            y + f * (v - y),
            l,
            0,
          ]);
        }
        if (prev) connect(prev, row);
        prev = row;
      }
    }
  }

  function bearing(bone, [x, y, z], r, tilt = 0.84) {
    // Turned metal hub: inner axle, inset annulus, retaining rim and gasket.
    let prev;
    for (const [k, d] of [
      [0, 1.055],
      [0.32, 1.04],
      [0.42, 1.18],
      [0.56, 1.19],
      [0.63, 1.1],
      [0.72, 1.09],
      [0.77, 1.13],
      [0.87, 0.98],
      [0.95, 0.8],
      [1, 0.36],
      [1, -0.6],
    ]) {
      const row = [];
      for (let j = 0; j <= 24; j++) {
        const a = (j * Math.PI) / 12,
          u = Math.cos(a),
          v = Math.sin(a);
        row.push([
          x + r * k * u * tilt,
          y + r * k * v,
          z + d * r,
          bone,
          k * u,
          k * v,
          Math.sqrt(1 - k * k),
          3,
          454 + 25 * k * u,
          781 + 29 * k * v,
          k * u,
          k * v,
        ]);
      }
      if (prev) connect(prev, row);
      prev = row;
    }
  }
  // Tapered drive shafts under the shell cutouts and behind the bearings.
  // Each is attached to the same parent as its rigid link.
  function shaft(bone, [x, y, z], [u, v], r) {
    const len = Math.hypot(u - x, v - y);
    const nx = (y - v) / len,
      ny = (u - x) / len;
    let prev;
    const pad = bone % 3 === 2 || bone === 16;
    const profile = pad
      ? [
          [0, 0.78],
          [0.2, 1],
          [0.46, 0.69],
          [0.64, 0.12],
        ]
      : [
          [0, 0.68],
          [0.2, 1],
          [0.75, 0.94],
          [1, 0.6],
        ];
    for (const [t, k] of profile) {
      const row = [];
      for (let j = 0; j <= 12; j++) {
        const a = (j * Math.PI) / 12,
          c = Math.cos(a),
          s = Math.sin(a);
        row.push([
          x + (u - x) * t + r * nx * c * k,
          y + (v - y) * t + r * ny * c * k,
          z - 7 + s * r * k,
          bone,
          nx * c,
          ny * c,
          s,
          5,
          x + t * (u - x),
          y + t * (v - y),
          t,
          c,
        ]);
      }
      if (prev) connect(prev, row);
      prev = row;
    }
  }
  // The boot is a skinned sleeve between the palm casting and fixed cuff.
  function sleeve() {
    let prev;
    for(let i=0;i<=48;i++) {
      const t=i/48,a=2*Math.PI*6*t,k=.5+.5*Math.cos(a),row=[];
      for(let j=0;j<=36;j++) {
        const p=Math.PI*j/18,c=Math.cos(p),s=Math.sin(p);
        row.push([1097+137*t,789+31*t+(102+6*t+4*k)*c,(112+4*t+5*k)*s,1,
          .72*Math.sin(a),c,s,6,t,k,c,s]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  // Solid fork with a crowned, beveled top. The root dives under the cuff.
  function clevis() {
    let prev;
    for(const [x,y,w,z] of [[1072,790,23,95],[1095,799,37,116],[1119,801,46,143],
          [1162,805,67,161],[1192,808,57,158],[1220,811,48,151],[1245,814,45,137],[1261,816,41,118],[1276,817,35,86]]) {
      const row=[];
      for(const [k,h,ny,nz] of [[-1,-118,-1,0],[-1,-11,-1,.14],[-.97,-5,-.73,.65],[-.90,-1,-.36,.89],
        [-.86,0,-.13,1],[0,3,0,1],[.86,0,.13,1],[.9,-1,.36,.89],[.97,-5,.73,.65],[1,-11,1,.14],[1,-118,1,0]]) {
        row.push([x,y+w*k,z+h,1,(x-1160)*.003,ny,nz,7,x,k,h,0]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  // The flange and its central driven cap share one axis but rotate separately.
  function turn(profile,bone,id) {
    let prev;
    for(const [r,h,n,d] of profile) {
      const row=[];
      for(let j=0;j<=64;j++) {
        const a=Math.PI*j/32,u=Math.cos(a),v=Math.sin(a);
        row.push([1159+.88*r*u,804+r*v,146+h,bone,n*u,n*v,d,8,.015625*r*u,.015625*r*v,id,h]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  function coupling(){
    sleeve();clevis();
    turn([[72,-70,1,0],[72,2,1,.1],[70,9,.83,.45],[66,15,.45,.86],[62,17,.1,1],
        [59,17,0,1],[58,19,1,.4],[56,21,.35,.94],[44,21,0,1],[42,19,-.73,.66],
        [40,13,-.95,.25],[40,11,-1,0],[0,11,0,1]],1,0);
    turn([[38,10,1,0],[38,23,1,.12],[35,26,.5,.86],[29,27,.15,1],[27,26,-.75,.66],
        [26,24,-1,0],[24,24,.12,1],[22,28,.82,.52],[19,29,.3,.95],[0,29,0,1]],2,1);
  }
  // Circular cable cross sections. End crimps are part of the same sweep.
  function hose(a,b,bow,rz,r,id,mat) {
    let prev;
    const outer=id>=4;
    const profile=outer?[[0,1.4],[.022,1.54],[.074,1.54],[.09,1.26],[.11,1.2],[.12,1]]:
      [[0,1.86],[.04,1.95],[.08,1.97],[.092,1.67],[.11,1.67],[.13,1.75],[.154,1.75],[.166,1.23],[.18,1.23],[.193,1]];
    const ts=profile.concat(Array.from({length:24},(_,i)=>[(outer?.12:.193)+(i+1)*(outer?.88:.614)/24,1]));
    if(!outer)ts.push(...profile.slice(0,-1).reverse().map(([t,s])=>[1-t,s]));
    for(const [t,s] of ts) {
      const row=[], f=t*t*(3-2*t), arch=16*t*t*(1-t)*(1-t);
      const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*f+bow*arch,z=a[2]+(b[2]-a[2])*f+rz*arch;
      const slope=(6*t*(1-t)*(b[1]-a[1])+bow*32*t*(1-t)*(1-2*t))/(b[0]-a[0]);
      for(let j=0;j<=12;j++){
        const p=Math.PI*j/6,c=Math.cos(p),sn=Math.sin(p);
        row.push([x,y+r*s*c,z+r*s*sn,1,-slope*c,c,sn,9+mat,t,p,id,s]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  // Low-profile cable saddles and a load-bearing tongue on the palm side.
  // The inboard end of each casting sits below the existing bodywork.
  function mount(bone,x,y,z,w,len,dir,style=0) {
    let prev;
    for(const [t,k,d] of [[0,.48,-55],[.14,.65,-12],[.45,.87,-1],[.76,1,1],[.90,1,0],[.98,.96,-2],[1,.91,-5],[1,.9,-49]]) {
      const row=[];
      for(let j=0;j<=20;j++){
        const a=Math.PI*j/20,c=Math.cos(a),s=Math.sin(a);
        const u=Math.sign(c)*Math.pow(Math.abs(c),.64), v=Math.pow(s,.7);
        row.push([x+dir*(t-1)*len,y+w*k*u,z+d+25*(v-1)-(style===1?24*Math.max(0,t-.52)*2.08:15*(1-t)),bone,
         dir*(t>=.98?1.4:t>.48?.05:-.3),c*c*c,s*s,12,t,u,style,d]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  mount(2,1136,804,163,43,129,1,1);
  mount(2,1110,722,165,26,64,1);
  mount(2,1100,882,134,25,63,1);
  mount(1,1238,747,128,26,43,-1);
  mount(1,1240,888,131,25,44,-1);
  mount(1,1406,848,145,32,48,1);
  coupling();
  hose([1093,712,141],[1254,737,95],-16,43,7,0,1);
  hose([1093,733,143],[1254,758,94],-13,46,6,1,0);
  hose([1084,872,107],[1257,878,98],17,43,7,2,0);
  hose([1084,892,104],[1257,899,95],15,45,6,3,1);
  hose([1391,851,121],[1630,768,126],-9,9,8.4,4,0);
  hose([1392,865,122],[1630,802,128],-11,12,6,5,0);
  hose([1391,833,124],[1630,735,122],-12,10,7.5,6,2);

  // Rigid tail section behind the existing cuff. Overlap the old cut edge
  // so the harness disappears beneath the new clamp during extension.
  function extension(){
    let prev;
    for(const [x,r,z,n] of [[1513,169,112,-.52],[1528,188,131,-.72],[1534,194,142,-.8],[1542,196,145,-.34],
      [1553,197,146,0],[1557,193,142,.6],[1564,192,141,0],[1570,197,146,-.8],
      [1581,198,147,0],[1590,191,142,.46],[1600,190,141,0],[1638,184,137,.09],
      [1705,173,132,.09],[1800,164,126,.09]]){
      const row=[];
      for(let j=0;j<=48;j++){
        const a=j*Math.PI/24,c=Math.cos(a),s=Math.sin(a);
        row.push([x,828+r*c,z*s,1,n,c,s,13,x,a,c,s]);
      }
      if(prev)connect(prev,row);prev=row;
    }
  }
  extension();

  shell(1, arm, 0, 132);
  shell(2, palm, 0, 157);
  // Heel of the palm carries all four sockets, including the two on the far side.
  shell(
    2,
    [
      [548, 762, 548, 790],
      [567, 735, 567, 815],
      [604, 718, 604, 837],
      [651, 697, 651, 878],
      [698, 710, 698, 860],
      [748, 774, 748, 828],
    ],
    -50,
    70
  );
  const main = fingers[3];
  fingers.forEach(([root, pip, dip, pad], i) => {
    const b = 3 + i * 3,
      z = root[2];
    shaft(b, root, pip, 42);
    shaft(b + 1, pip, dip, 40);
    shaft(b + 2, dip, pad, 23);
    shell(b, baseLink, z, 43, 1, fit(main[0], main[1], root, pip));
    if (i === 0) shell(b + 1, baseLink, z, 39, 1, fit(main[0], main[1], pip, dip));
    else shell(b + 1, [null, farLink, middleLink, nearLink][i], z, 40);
    if (i === 0) shell(b + 2, farPad, z, 38, 2, fit(fingers[1][2], fingers[1][3], dip, pad));
    else shell(b + 2, [null, farPad, middlePad, nearPad][i], z, 43, 2);
    bearing(b, root, i === 3 ? 47 : 46, 0.71);
    bearing(b + 1, pip, i === 1 ? 46 : 42, 0.82);
    bearing(b + 2, dip, i === 1 ? 36 : 39, 0.79);
  });
  shaft(15, thumb[0], thumb[1], 44);
  shaft(16, thumb[1], thumb[2], 23);
  bearing(2,[1050,633,-153],76,1.06);
  shell(15, thumbBase, -135, 66);
  shell(16, thumbPad, -135, 49, 2);
  bearing(16, thumb[1], 36, 0.91);
  return new Float32Array(data);
}
