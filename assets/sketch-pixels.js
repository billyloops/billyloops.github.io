// Coordinates are fractions of the square drawing pad. Ignore brush speed,
// direction and screen resolution. One continuous stroke can cross many cells.
export const labels = ['Circle', 'Sun', 'Star', 'Heart', 'Bolt', 'Loop'];
export const SIZE = 16, INPUTS = SIZE * SIZE, UNITS = 32, CLASSES = labels.length;

export function toPixels(paths) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const path of paths) for (const [x,y] of path) {
    left = Math.min(left,x);
    right = Math.max(right,x);
    top = Math.min(top,y);
    bottom = Math.max(bottom,y);
  }
  const span = Math.max(right - left, bottom - top);
  if (!Number.isFinite(span) || span < .045) return null;
  const scale = 12 / span;
  const ox = 7.5 - scale * (right + left) / 2, oy = 7.5 - scale * (bottom + top) / 2;
  const pixels = new Float32Array(INPUTS);
  // Use nearest segment distance so tracing the same line twice does not
  // double its intensity. The soft edge keeps subpixel motion continuous.
  for (const path of paths) {
    let ax, ay;
    for (const [u,v] of path) {
      const x = u * scale + ox, y = v * scale + oy;
      if (ax === undefined) { ax = x; ay = y; }
      const dx = x-ax, dy = y-ay, d = dx*dx + dy*dy;
      const x0 = Math.max(0, Math.ceil(Math.min(ax,x)-1.6)), x1 = Math.min(15,Math.max(ax,x)+1.6);
      const y0 = Math.max(0, Math.ceil(Math.min(ay,y)-1.6)), y1 = Math.min(15,Math.max(ay,y)+1.6);
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const p = i-ax, q = j-ay;
        const t = d ? Math.max(0,Math.min(1,(p*dx+q*dy)/d)) : 0;
        const ex = p - t*dx, ey = q - t*dy;
        const value = Math.max(0, 1 - (ex*ex+ey*ey)/2.56);
        const k = j*SIZE+i;
        pixels[k] = Math.max(pixels[k], value*value);
      }
      ax = x; ay = y;
    }
  }
  return pixels;
}

// A deterministic collection of example paths for tracing or keyboard play.
// These shapes are inputs to the same rasterizer and classifier as freehand ink.
export function example(label) {
  const turn = Math.PI*2, {cos, sin} = Math;
  const line = (n, point) => Array.from({length:n+1}, (_,i)=>point(i/n*turn));
  const point = (a,r) => [.5 + r*cos(a),.5 + r*sin(a)];
  switch (label) {
    case 'Circle': return [line(64, t => point(t - Math.PI/2,.213))];
    case 'Sun': return [...example('Circle'), ...Array.from({length:8},(_,i)=>
      [point(i*turn/8,.276),point(i*turn/8,.386)])];
    case 'Star': return [line(5, t => point(2*t - Math.PI/2,.37))];
    // The trainer only generated five-pointed stars. This alternative tests
    // how poorly a strong score can transfer to a different drawing style.
    case 'Spark': return [0,1].map(side=>
      line(3, t=>point(t - Math.PI/2 + side*Math.PI,.355)));
    case 'Heart': return [line(76, t=>[.5+.36*sin(t)**3,
      .439-.023*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))])];
    case 'Bolt': return [[[.6,.117],[.24,.55],[.49,.55],[.378,.89],[.77,.408],[.516,.408],[.6,.117]]];
    case 'Loop': return [line(80, t=>[.5+.39*cos(t),.5+.192*sin(2*t)])];
    default: return [];
  }
}
