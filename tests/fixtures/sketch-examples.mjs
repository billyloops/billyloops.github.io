// Independent synthetic QA fixtures. All knots were specified by hand in a
// 100 x 100 pad. Curved paths pass through the knots, including near misses
// and overlaps at the end of a stroke. These are not human test results.
const examples = [];
function add(label, style, ...paths) {
  const strokes = paths.map(path => path.map(([x,y]) => [x / 100, y / 100]));
  examples.push({label, strokes, style});
}
function p(...a) {
  if (a.length % 2) throw Error('unpaired coordinate');
  return Array.from({ length: a.length / 2 }, (_,i) => a.slice(2*i,2*i+2));
}
function pen(...a) {
  const path=p(...a), out=[];
  for (let j=1;j<path.length;j++) {
    const from=path[j-1],to=path[j],left=path[j-2]??from,right=path[j+1]??to;
    const n=Math.ceil(Math.hypot(to[0]-from[0], to[1]-from[1])/2.3);
    for (let i=0;i<n;i++) {
      const t=i/n;
      out.push([0,1].map(d=>{
        const b=from[d], c=to[d];
        return b + (c-b)*t*t*(3-2*t) + .5*t*(1-t)*((c-left[d])*(1-t)-(right[d]-b)*t);
      }));
    }
  }
  return [...out,path.at(-1)];
}
function rays(...coords) {
  const a=[];
  for (let i=0;i<coords.length;i+=4) a.push(p(...coords.slice(i,i+4)));
  return a;
}

add('Circle','Counterclockwise with a small overlap',
  pen(55,15,40,16,25,24,17,37,14,52,20,68,29,78,45,84,62,83,77,75,84,61,85,45,80,30,67,20,54,16,44,17));
add('Circle','Quick clockwise loop with a gap',
  pen(22,32,30,24,41,18,59,19,71,23,81,35,82,53,74,71,59,78,39,77,27,67,20,52,19,38));
add('Circle','Tiny round doodle in the bottom corner',
  pen(77,66,70,64,63,66,57,74,59,85,66,89,76,88,82,81,81,72,76,66));
add('Circle','Lopsided outline with a flat bottom',
  pen(62,16,74,23,79,40,78,58,72,72,60,80,38,80,25,75,19,64,16,47,19,33,27,22,42,14,57,15,66,20));
add('Circle','Left and right semicircles drawn separately',
  pen(50,8,36,11,21,23,14,39,14,55,20,71,28,81,43,88,51,88),
  pen(49,10,67,15,75,23,81,38,83,50,80,67,72,79,60,85,50,87));
add('Circle','Large uneven ring with a hook at the seam',
  pen(85,38,76,21,61,10,43,9,30,14,14,26,9,44,10,65,20,82,39,90,56,90,74,82,86,66,90,49,84,32,81,32));
add('Circle','A stretched oval',
  pen(71,25,49,23,26,29,13,40,12,58,27,70,46,74,67,70,80,64,89,52,86,39,77,29,65,24));
add('Circle','Double traced in one gesture',
  pen(53,13,68,19,77,30,82,49,77,70,65,82,48,86,29,79,19,65,17,43,26,26,42,17,57,16,72,24,83,41,82,58,73,73,55,83,37,82,20,68,13,47,21,28,35,18,52,15));

add('Sun','Round sun with eight separated rays',
  pen(54,28,39,30,28,44,30,60,43,71,58,70,69,59,71,44,63,33,52,28),
  ...rays(48,21,47,7, 70,27,79,16, 79,48,92,47, 73,69,84,80, 53,78,51,94, 31,74,20,85, 21,51,7,53, 26,30,15,20));
add('Sun','Small center with long uneven spikes',
  pen(45,35,37,44,37,56,46,63,58,62,65,55,64,42,54,35,46,36),
  ...rays(50,32,53,8, 66,36,82,18, 73,49,97,46, 64,62,81,80, 51,68,48,94, 34,61,15,76, 30,48,5,45, 35,33,15,13));
add('Sun','Quick six ray sun',
  pen(52,25,34,30,24,49,33,68,50,73,68,66,75,47,67,32,53,26),
  ...rays(49,19,48,8, 76,31,89,24, 80,61,93,67, 50,79,52,91, 21,63,9,72, 23,31,11,21));
add('Sun','Rays joined to the center',
  pen(20,49,28,34,41,26,56,25,70,33,77,46,73,63,61,74,42,76,25,66,20,51),
  ...rays(20,49,4,48, 28,34,15,21, 42,26,39,11, 56,25,62,9, 70,33,82,22, 77,46,94,44, 73,63,88,69, 61,74,67,90, 42,76,37,93, 25,66,12,78));
add('Sun','Wonky small sun in the upper left',
  pen(28,14,21,15,15,20,14,27,18,36,26,39,33,36,37,29,35,20,28,14),
  ...rays(24,10,23,4, 37,15,42,9, 40,24,46,23, 39,36,46,41, 30,41,31,49, 16,40,13,46, 11,32,3,34, 12,17,6,11));
add('Sun','Many short rays',
  pen(65,23,44,21,27,32,20,48,24,64,37,75,56,78,73,67,79,52,76,36,63,23),
  ...rays(46,15,44,5, 58,15,61,8, 72,21,77,14, 82,30,89,25, 84,42,93,39, 85,55,94,57, 79,68,87,74, 69,77,74,86, 57,83,60,92, 44,83,44,94, 32,79,27,89, 21,70,15,76, 14,58,6,59, 14,44,6,42, 20,32,13,26, 30,22,25,13));
add('Sun','Smiley face with eight rays',
  pen(46,26,31,36,26,50,33,66,50,73,68,67,74,50,67,32,48,26),
  ...rays(51,18,50,5, 75,28,85,16, 81,48,95,49, 74,71,85,81, 50,80,48,94, 25,71,13,85, 19,52,4,54, 25,29,16,18),
  p(42,43,42,47),p(58,42,58,46),pen(39,55,44,60,52,61,60,56));
add('Sun','Ring surrounded by joined zigzag rays',
  pen(49,32,36,38,31,52,38,65,53,69,66,61,69,45,62,35,50,32),
  p(50,6,58,26,80,16,74,37,94,44,75,56,88,76,64,72,58,94,45,76,26,87,28,65,7,58,25,44,10,28,35,30,38,10,48,25,50,6));

add('Star','Classic single stroke pentagram',
  p(16,82,32,47,48,10,64,45,81,83,45,58,10,37,49,38,90,35,56,57,16,82));
add('Star','Five pointed outline',
  p(50,8,61,35,91,37,69,57,77,86,51,70,23,86,31,56,8,37,39,35,50,9));
add('Star','Lopsided pentagram drawn from the left',
  p(9,42,49,39,91,36,62,60,26,89,34,53,46,14,65,48,82,79,42,59,11,43));
add('Star','Loose round corners',
  pen(54,10,62,30,65,35,90,40,72,57,69,61,74,86,48,72,24,82,30,58,11,36,39,34,54,11));
add('Star','Five separate lines leaving small gaps',
  p(17,80,49,12),p(50,10,81,82),p(79,81,9,38),p(11,39,89,38),p(91,39,19,83));
add('Star','Small tilted outline',
  p(26,41,34,56,52,54,40,66,46,81,30,75,17,86,19,68,4,60,21,58,26,40));
add('Star','Four point sparkle',
  p(50,6,58,39,89,47,58,58,48,92,39,60,8,51,40,39,49,7));
add('Star','Two overlapping triangles',
  p(50,11,14,73,86,71,51,10),p(13,30,49,91,87,28,14,31));

add('Heart','Round hand drawn lobes',
  pen(50,33,40,20,26,18,14,26,13,41,24,59,39,74,50,85),
  pen(50,33,61,20,77,18,87,32,84,48,69,65,51,85));
add('Heart','Single sweeping stroke from bottom',
  pen(52,88,29,66,15,45,15,29,23,19,36,18,48,31,59,18,71,14,83,21,88,36,81,53,67,72,51,87));
add('Heart','Unequal lobes with a tilt',
  pen(43,34,29,23,18,24,10,37,16,56,37,70,61,87),
  pen(61,87,76,63,85,35,80,20,66,14,54,18,43,35));
add('Heart','Soft v and a shallow notch',
  pen(47,28,34,19,19,20,9,35,14,52,31,69,49,80,67,70,86,50,88,34,79,20,63,18,47,28));
add('Heart','Small quick sketch from the center',
  pen(70,26,76,19,84,19,88,25,86,34,79,43,70,51,59,39,54,30,56,22,63,20,70,27));
add('Heart','Long narrow valentine',
  pen(49,34,43,17,30,10,20,23,23,45,34,65,47,94),
  pen(50,33,59,14,72,13,80,28,72,53,58,76,48,93));
add('Heart','Faceted outline',
  p(50,37,34,19,21,18,10,31,15,51,48,86,84,50,88,35,79,20,65,18,49,36));
add('Heart','An open heart with a small flourish at the tip',
  pen(46,30,33,17,18,22,12,38,19,56,39,72,52,85,63,70,80,49,82,28,69,18,57,23,52,31),
  pen(52,85,47,89,50,92,57,88));

add('Bolt','Jagged outlined lightning',
  p(54,7,22,55,47,53,35,94,82,39,56,42,73,8,54,7));
add('Bolt','Simple three stroke zigzag in one pass',
  p(68,10,29,49,73,46,34,90));
add('Bolt','Thick slanted flash',
  p(49,13,80,12,56,43,81,40,24,93,42,57,17,58,49,14));
add('Bolt','Long narrow outlined flash',
  p(52,6,28,53,51,51,38,94,76,36,55,40,67,5,51,7));
add('Bolt','Two sides sketched separately',
  p(72,9,17,57,47,54,31,88), p(31,88,82,38,54,39,73,10));
add('Bolt','Wobbly open lightning line',
  p(60,8,42,30,27,50,46,49,66,47,55,65,31,91));
add('Bolt','A short tilted zigzag',
  p(46,13,29,32,51,28,31,55));
add('Bolt','Double bend lightning',
  p(68,6,33,36,55,34,26,60,50,57,28,94,80,45,59,47,82,24,61,26,82,5,68,6));

add('Loop','Infinity gesture with a small gap',
  pen(48,48,32,34,18,31,8,42,10,58,23,66,36,61,52,47,66,34,80,31,91,43,90,57,80,66,66,63,54,53));
add('Loop','One stroke starting on the left',
  pen(10,49,17,36,29,34,44,44,63,62,76,68,87,59,91,47,84,35,72,34,60,42,42,59,29,65,17,63,10,51));
add('Loop','Broad low infinity',
  pen(51,50,33,39,18,37,6,44,7,55,16,61,31,60,50,50,69,39,84,37,93,44,94,53,84,61,72,60,48,49));
add('Loop','Tilted infinity',
  pen(47,51,25,40,13,46,9,60,16,75,29,78,42,65,54,43,63,28,74,24,87,31,88,46,78,56,66,56,49,51));
add('Loop','Two loops drawn separately',
  pen(50,49,35,34,22,31,10,43,13,59,23,67,36,63,50,49),
  pen(50,49,64,32,80,31,90,46,85,63,73,69,61,61,50,50));
add('Loop','Narrow and high infinity',
  pen(52,49,35,25,21,21,10,33,12,62,23,76,38,68,51,48,66,27,80,25,89,42,86,64,73,75,61,66,49,48));
add('Loop','One large loop and one small loop',
  pen(61,52,47,34,26,25,10,34,7,56,21,72,37,71,55,58,70,43,82,39,92,48,89,61,77,64,61,51));
add('Loop','Tiny fast scribble',
  pen(23,74,15,68,7,69,5,76,11,82,21,76,30,68,39,67,43,73,40,80,33,81,24,74,19,70));

export default examples;
