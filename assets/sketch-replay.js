// Replay by distance, independent of the browser's pointer event rate.
// The final point of a segment moves continuously, even along a long line.
export function timeline(strokes) {
  let length = 0;
  const ends = strokes.map(path=>path.map(([x,y],i)=>{
    if(i) length += Math.hypot(path[i-1][0]-x, path[i-1][1]-y);
    return length;
  }));
  return {strokes, ends, length};
}

export function prefix({strokes, ends, length}, fraction) {
  if (fraction >= 1) return strokes;
  if (fraction <= 0) return [];
  const target = length*fraction, visible = [];
  for (const [s,path] of strokes.entries()) {
    const current = [];
    for (const [i,p] of path.entries()) {
      const end = ends[s][i];
      if (target >= end) current.push(p);
      else {
        if (i) {
          const from = ends[s][i-1], d = (target-from)/(end-from);
          current.push(p.map((v,j)=>path[i-1][j]*(1-d)+v*d));
        }
        if (current.length) visible.push(current);
        return visible;
      }
    }
    if (current.length) visible.push(current);
  }
  return visible;
}
