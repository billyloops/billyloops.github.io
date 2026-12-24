/**
 * Wingman AI — Zero-Dependency WebGL2/WebGL 3D Neon Canyon Flight Renderer
 *
 * Features:
 * - Atmospheric aurora-horizon sky dome shader with starfield & horizon glow
 * - Procedural rushing neon energy-grid canyon floor shader with perspective speed rails
 * - Fresnel rim-lit 3D geometry shader with exponential distance fog
 * - Articulated 3D Hero Drone (spinning rotor rings + boost plasma plumes) & AI Wingman Drone
 * - Live 3D sensor laser rays from AI Wingman to gates & hazards
 * - Rotating beveled 3D neon gate hoops, skyline skyscrapers, wind gust ribbons, 3D trails & particle bursts
 */

/* ---------------- Compact 4x4 Matrix Math ---------------- */
function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const m = new Float32Array(16);
  m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
  m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
  m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}

function mat4Mul(a, b, out = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4TRS(tx, ty, tz, rx, ry, rz, sx, sy, sz, out = new Float32Array(16)) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + syr * sxr * szr;
  const r01 = cz * syr * sxr - cy * szr;
  const r02 = cx * syr;
  const r10 = cx * szr;
  const r11 = cx * cz;
  const r12 = -sxr;
  const r20 = cy * sxr * szr - cz * syr;
  const r21 = cy * cz * sxr + syr * szr;
  const r22 = cx * cy;

  out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
  out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
  out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
  out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
  return out;
}

/* ---------------- Procedural 3D Mesh Builders (pos3 + norm3) ---------------- */
function makeBoxGeometry() {
  const faces = [
    { n: [0, 0, 1],  v: [[-0.5,-0.5,0.5],[0.5,-0.5,0.5],[0.5,0.5,0.5],[-0.5,0.5,0.5]] },
    { n: [0, 0,-1],  v: [[0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5],[0.5,0.5,-0.5]] },
    { n: [0, 1, 0],  v: [[-0.5,0.5,0.5],[0.5,0.5,0.5],[0.5,0.5,-0.5],[-0.5,0.5,-0.5]] },
    { n: [0,-1, 0],  v: [[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,-0.5,0.5],[-0.5,-0.5,0.5]] },
    { n: [1, 0, 0],  v: [[0.5,-0.5,0.5],[0.5,-0.5,-0.5],[0.5,0.5,-0.5],[0.5,0.5,0.5]] },
    { n: [-1,0, 0],  v: [[-0.5,-0.5,-0.5],[-0.5,-0.5,0.5],[-0.5,0.5,0.5],[-0.5,0.5,-0.5]] },
  ];
  const data = [];
  for (const f of faces) {
    const idx = [0, 1, 2, 0, 2, 3];
    for (const i of idx) {
      data.push(f.v[i][0], f.v[i][1], f.v[i][2], f.n[0], f.n[1], f.n[2]);
    }
  }
  return new Float32Array(data);
}

function makeTorusRingGeometry(majorR = 1.0, minorR = 0.085, segs = 24, sides = 10) {
  const data = [];
  const pushVert = (u, v) => {
    const cu = Math.cos(u), su = Math.sin(u);
    const cv = Math.cos(v), sv = Math.sin(v);
    const r = majorR + minorR * cv;
    data.push(r * cu, r * su, minorR * sv, cv * cu, cv * su, sv);
  };
  for (let i = 0; i < segs; i++) {
    const u0 = (i / segs) * Math.PI * 2;
    const u1 = ((i + 1) / segs) * Math.PI * 2;
    for (let j = 0; j < sides; j++) {
      const v0 = (j / sides) * Math.PI * 2;
      const v1 = ((j + 1) / sides) * Math.PI * 2;
      pushVert(u0, v0); pushVert(u1, v0); pushVert(u1, v1);
      pushVert(u0, v0); pushVert(u1, v1); pushVert(u0, v1);
    }
  }
  return new Float32Array(data);
}

function makeOctaGeometry() {
  const pts = [
    [0, 0, 1.3],   // nose (+z forward)
    [0, 0, -1.0],  // tail
    [1.1, 0, -0.2],// right wing
    [-1.1, 0, -0.2],// left wing
    [0, 0.42, 0.0],// top ridge
    [0, -0.32, 0.0],// belly
  ];
  const tris = [
    [0, 4, 2], [0, 3, 4], [0, 2, 5], [0, 5, 3],
    [1, 2, 4], [1, 4, 3], [1, 5, 2], [1, 3, 5],
  ];
  const data = [];
  for (const [a, b, c] of tris) {
    const p0 = pts[a], p1 = pts[b], p2 = pts[c];
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    data.push(...p0, nx, ny, nz, ...p1, nx, ny, nz, ...p2, nx, ny, nz);
  }
  return new Float32Array(data);
}

function makeConeGeometry(segs = 12) {
  const data = [];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = Math.cos(a0) * 0.5, y0 = Math.sin(a0) * 0.5;
    const x1 = Math.cos(a1) * 0.5, y1 = Math.sin(a1) * 0.5;
    // Tip at z = -1, base at z = 0
    data.push(x0, y0, 0, x0, y0, 0.3, x1, y1, 0, x1, y1, 0.3, 0, 0, -1, 0, 0, -1);
  }
  return new Float32Array(data);
}

/* ---------------- GLSL Shaders ---------------- */
const SKY_VS = `
precision highp float;
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}`;

const SKY_FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uBoost;
uniform float uWind;
uniform float uAspect;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;
  // Deep twilight sky -> aurora magenta/violet -> electric cyan horizon
  vec3 zenith = vec3(0.024, 0.043, 0.105);
  vec3 midSky = vec3(0.055, 0.105, 0.245);
  vec3 horizon = vec3(0.09, 0.27, 0.44) + vec3(0.07, 0.03, 0.13) * (0.5 + 0.5 * sin(uTime * 0.4));
  float h = clamp((uv.y - 0.32) / 0.68, 0.0, 1.0);
  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.42, h));
  col = mix(col, zenith, smoothstep(0.35, 1.0, h));

  // Subtle aurora wave ribbons across upper sky
  float wave = sin(uv.x * 7.0 + uTime * 0.45) * 0.045 + cos(uv.x * 13.0 - uTime * 0.3) * 0.025;
  float aurora = exp(-pow((uv.y - 0.68 - wave) * 9.0, 2.0));
  col += vec3(0.08, 0.48, 0.62) * aurora * 0.36;
  float aurora2 = exp(-pow((uv.y - 0.60 + wave * 1.2) * 11.0, 2.0));
  col += vec3(0.58, 0.16, 0.62) * aurora2 * 0.28;

  // Distant cyber moon / horizon portal glow centered down canyon
  float dSun = length(vec2((uv.x - 0.5) * max(1.0, uAspect * 0.85), uv.y - 0.47));
  col += vec3(0.18, 0.72, 0.96) * exp(-dSun * 5.2) * (0.52 + uBoost * 0.22);
  col += vec3(0.85, 0.28, 0.68) * exp(-dSun * 9.0) * 0.32;

  // Crisp aspect-corrected pinpoint stars in upper sky
  vec2 starCoord = vec2(uv.x * max(0.5, uAspect), uv.y) * 42.0;
  vec2 cell = floor(starCoord);
  vec2 f = fract(starCoord);
  float r = hash(cell);
  if (r > 0.94 && uv.y > 0.50) {
    vec2 center = vec2(0.25 + 0.5 * fract(r * 19.3), 0.25 + 0.5 * fract(r * 47.7));
    float star = smoothstep(0.11, 0.015, length(f - center));
    float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + r * 90.0);
    col += vec3(0.78, 0.94, 1.0) * star * twinkle * smoothstep(0.50, 0.70, uv.y);
  }

  // Slight warm amber edge tint when inside strong crosswind
  float windGlow = abs(uWind) * 0.14;
  col += vec3(0.95, 0.55, 0.18) * windGlow * smoothstep(0.2, 0.9, abs(uv.x - 0.5) * 2.0);

  gl_FragColor = vec4(col, 1.0);
}`;

const FLOOR_VS = `
precision highp float;
attribute vec3 aPos;
uniform mat4 uViewProj;
uniform float uCamZ;
varying vec3 vWorld;
void main() {
  vec3 wp = vec3(aPos.x, 0.0, aPos.z + uCamZ);
  vWorld = wp;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

const FLOOR_FS = `
precision highp float;
varying vec3 vWorld;
uniform float uCamZ;
uniform float uTime;
uniform float uWind;

void main() {
  float dz = max(0.0, vWorld.z - uCamZ);
  // Perspective grid lines
  float gx = abs(fract(vWorld.x * 0.25 + 0.5) - 0.5);
  float gz = abs(fract(vWorld.z * 0.12 + 0.5) - 0.5);
  float lineX = 1.0 - smoothstep(0.0, 0.032, gx);
  float lineZ = 1.0 - smoothstep(0.0, 0.036, gz);
  float grid = max(lineX, lineZ);

  // Glowing canyon boundary rails at x = +/-10.5
  float rail = exp(-pow((abs(vWorld.x) - 10.6) * 2.2, 2.0));
  // Pulsing center energy channel
  float centerGlow = exp(-pow(vWorld.x * 0.26, 2.0)) * (0.6 + 0.4 * sin(vWorld.z * 0.18 - uTime * 5.0));

  vec3 base = vec3(0.032, 0.058, 0.125);
  vec3 cyan = vec3(0.13, 0.83, 0.93);
  vec3 magenta = vec3(0.92, 0.28, 0.62);
  vec3 col = base + cyan * grid * 0.26 + cyan * centerGlow * 0.22 + magenta * rail * 0.85;

  // Wind ripple streaks across floor when gusting
  if (abs(uWind) > 0.15) {
    float ripple = 0.5 + 0.5 * sin(vWorld.x * 1.4 - uTime * 12.0 * sign(uWind) + vWorld.z * 0.2);
    col += vec3(0.96, 0.64, 0.22) * ripple * abs(uWind) * 0.12;
  }

  // Distance fog fade into horizon
  vec3 fogCol = vec3(0.075, 0.18, 0.34);
  float fog = 1.0 - exp(-dz * 0.0085);
  col = mix(col, fogCol, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

const LIT_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uViewProj;
varying vec3 vNorm;
varying vec3 vWorld;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  gl_Position = uViewProj * wp;
}`;

const LIT_FS = `
precision highp float;
varying vec3 vNorm;
varying vec3 vWorld;
uniform vec3 uCamPos;
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform vec3 uRimColor;
uniform float uAlpha;
uniform float uFogDensity;

void main() {
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 L = normalize(vec3(0.35, 0.85, -0.45));
  float ndl = max(dot(N, L), 0.0);
  float hemi = 0.45 + 0.55 * N.y;
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.45;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

  vec3 col = uColor * (0.34 * hemi + 0.72 * ndl) + vec3(spec) + uRimColor * fresnel * 0.62 + uEmissive;

  float dist = length(vWorld - uCamPos);
  float fog = 1.0 - exp(-dist * uFogDensity);
  vec3 fogCol = vec3(0.075, 0.18, 0.34);
  col = mix(col, fogCol, clamp(fog, 0.0, 0.92));

  gl_FragColor = vec4(col, uAlpha);
}`;

const LINE_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec4 aCol;
uniform mat4 uViewProj;
varying vec4 vCol;
void main() {
  vCol = aCol;
  gl_Position = uViewProj * vec4(aPos, 1.0);
  gl_PointSize = 5.5;
}`;

const LINE_FS = `
precision highp float;
varying vec4 vCol;
void main() {
  gl_FragColor = vCol;
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

function createProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
  }
  return p;
}

export class WingmanRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
      || canvas.getContext('webgl', { antialias: true, alpha: false });
    this.isWebGL = Boolean(this.gl);
    this.ctx2d = this.isWebGL ? null : canvas.getContext('2d');
    this.particles = [];
    this.camPos = [0, 7.2, -11.5];
    this.camTarget = [0, 5.2, 22];
    this.fov = 58 * Math.PI / 180;
    this.shake = 0;

    // Generate deterministic neon canyon skyline buildings
    this.buildings = [];
    for (let i = 0; i < 64; i++) {
      const z = -10 + i * 11;
      for (const side of [-1, 1]) {
        const h1 = ((i * 73 + (side > 0 ? 19 : 7)) % 17) / 17;
        const h2 = ((i * 41 + (side > 0 ? 31 : 13)) % 13) / 13;
        const w = 3.2 + h2 * 3.8;
        const h = 11 + h1 * 26;
        const x = side * (13.4 + w * 0.5 + h2 * 2.8);
        const accent = (i + (side > 0 ? 1 : 0)) % 3;
        this.buildings.push({ x, z, w, h, d: 6.2 + h1 * 3.4, accent });
      }
    }

    if (this.isWebGL) this._initGL();
  }

  _initGL() {
    const gl = this.gl;
    this.progSky = createProgram(gl, SKY_VS, SKY_FS);
    this.progFloor = createProgram(gl, FLOOR_VS, FLOOR_FS);
    this.progLit = createProgram(gl, LIT_VS, LIT_FS);
    this.progLine = createProgram(gl, LINE_VS, LINE_FS);

    // Sky quad
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    // Floor plane spanning x=-70..70, z=-25..240
    this.floorBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.floorBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -70, 0, -25,  70, 0, -25,  -70, 0, 240,
       70, 0, -25,  70, 0, 240,  -70, 0, 240,
    ]), gl.STATIC_DRAW);

    // Reusable 3D meshes
    this.meshes = {
      box: this._uploadMesh(makeBoxGeometry()),
      ring: this._uploadMesh(makeTorusRingGeometry(1.0, 0.072, 24, 8)),
      rotor: this._uploadMesh(makeTorusRingGeometry(1.0, 0.14, 16, 6)),
      hull: this._uploadMesh(makeOctaGeometry()),
      cone: this._uploadMesh(makeConeGeometry(12)),
    };

    // Dynamic line/point buffer (trails, sensor rays, wind ribbons, particles)
    this.dynBuf = gl.createBuffer();
    this.modelMat = mat4Identity();
  }

  _uploadMesh(arr) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return { buf, count: arr.length / 6 };
  }

  resize(width, height, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.isWebGL) {
      this.gl.viewport(0, 0, w, h);
    }
  }

  burstGate(x, y, z, color = [0.22, 0.94, 0.78]) {
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 4.5 + Math.random() * 9.5;
      this.particles.push({
        x: x + Math.cos(ang) * 2.4,
        y: y + Math.sin(ang) * 2.4,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: (Math.random() - 0.3) * 8,
        life: 0.72 + Math.random() * 0.3,
        maxLife: 1.0,
        color,
      });
    }
  }

  addShake(amount) {
    this.shake = Math.min(0.65, this.shake + amount);
  }

  stepParticles(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.8);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _drawMesh(mesh, model, color, emissive, rim, alpha = 1.0, fogDensity = 0.0068) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    const aPos = gl.getAttribLocation(this.progLit, 'aPos');
    const aNorm = gl.getAttribLocation(this.progLit, 'aNorm');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 24, 12);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.progLit, 'uModel'), false, model);
    gl.uniform3fv(gl.getUniformLocation(this.progLit, 'uColor'), color);
    gl.uniform3fv(gl.getUniformLocation(this.progLit, 'uEmissive'), emissive);
    gl.uniform3fv(gl.getUniformLocation(this.progLit, 'uRimColor'), rim);
    gl.uniform1f(gl.getUniformLocation(this.progLit, 'uAlpha'), alpha);
    gl.uniform1f(gl.getUniformLocation(this.progLit, 'uFogDensity'), fogDensity);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  _drawDrone(drone, time, isAi) {
    const x = drone.x, y = drone.y, z = drone.z;
    const roll = drone.roll, pitch = drone.pitch;
    const primary = isAi ? [0.98, 0.72, 0.22] : [0.14, 0.78, 0.96];
    const accent = isAi ? [0.95, 0.28, 0.65] : [0.28, 0.48, 0.98];
    const hitMix = drone.hitFlash > 0 ? 0.85 : 0;
    const bodyCol = hitMix ? [0.95, 0.25, 0.35] : [0.09, 0.14, 0.26];
    const rim = hitMix ? [1.0, 0.3, 0.4] : primary;

    // Main angular fuselage
    const base = mat4TRS(x, y, z, pitch, 0, roll, 1.08, 0.88, 1.32);
    this._drawMesh(this.meshes.hull, base, bodyCol, [primary[0]*0.18, primary[1]*0.18, primary[2]*0.18], rim, 1.0, 0.002);

    // Sculpted X-frame strut arms connecting fuselage to the 4 rotor ducts
    for (const yaw of [0.58, -0.58]) {
      const arm = mat4TRS(x, y + 0.04, z - 0.04, pitch, yaw, roll, 2.35, 0.12, 0.18);
      this._drawMesh(this.meshes.box, arm, [0.06, 0.1, 0.2], [primary[0]*0.12, primary[1]*0.12, primary[2]*0.12], rim, 1.0, 0.002);
    }

    // Glowing infinity energy core crystal on top
    const core = mat4TRS(x, y + 0.30, z + 0.08, pitch, time * 1.4, roll, 0.38, 0.24, 0.52);
    this._drawMesh(this.meshes.hull, core, primary, [primary[0]*0.85, primary[1]*0.85, primary[2]*0.85], [1,1,1], 1.0, 0.001);

    // Four glowing rotor duct rings positioned around fuselage
    const cosR = Math.cos(roll), sinR = Math.sin(roll);
    const offsets = [
      [-1.12, 0.12, 0.52],
      [ 1.12, 0.12, 0.52],
      [-0.96, 0.08, -0.62],
      [ 0.96, 0.08, -0.62],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy, oz] = offsets[i];
      const rx = ox * cosR - oy * sinR;
      const ry = ox * sinR + oy * cosR;
      const ringM = mat4TRS(x + rx, y + ry, z + oz, Math.PI / 2 + pitch * 0.6, time * 10 * (i % 2 ? 1 : -1), roll, 0.42, 0.42, 0.42);
      this._drawMesh(this.meshes.rotor, ringM, accent, [primary[0]*0.65, primary[1]*0.65, primary[2]*0.65], [1,1,1], 1.0, 0.001);
    }

    // Dual plasma thruster cones at tail
    const thrustLen = drone.boosting ? 2.15 + Math.sin(time * 38) * 0.25 : 0.92 + Math.sin(time * 24) * 0.1;
    const thrustCol = drone.boosting ? [0.45, 0.95, 1.0] : primary;
    for (const side of [-0.36, 0.36]) {
      const rx = side * cosR;
      const ry = side * sinR;
      const coneM = mat4TRS(x + rx, y + ry - 0.05, z - 0.95, pitch, 0, roll, 0.26, 0.26, thrustLen);
      this._drawMesh(this.meshes.cone, coneM, thrustCol, thrustCol, [1,1,1], 0.88, 0.001);
    }
  }

  render(state) {
    if (!this.isWebGL) {
      this._render2DFallback(state);
      return;
    }

    const gl = this.gl;
    const {
      time,
      course,
      player,
      ai,
      focusDrone,
      windForce,
      reducedMotion,
      showSensorRays,
      nextGate,
      nearestObstacle,
    } = state;

    const focus = focusDrone || player || ai;
    const shakeMag = reducedMotion ? 0 : this.shake;
    const shakeX = shakeMag ? (Math.sin(time * 53) * shakeMag * 0.45) : 0;
    const shakeY = shakeMag ? (Math.cos(time * 47) * shakeMag * 0.35) : 0;

    // Smooth chase camera
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const portraitPad = aspect < 0.9 ? 2.4 : 0;
    const targetCamX = focus.x * 0.72 + shakeX;
    const targetCamY = focus.y + 2.35 + shakeY;
    const targetCamZ = focus.z - (focus.boosting ? 11.4 : 10.2) - portraitPad;
    this.camPos[0] += (targetCamX - this.camPos[0]) * 0.16;
    this.camPos[1] += (targetCamY - this.camPos[1]) * 0.16;
    this.camPos[2] = targetCamZ;

    this.camTarget[0] += (focus.x * 0.88 - this.camTarget[0]) * 0.22;
    this.camTarget[1] += (focus.y + 0.45 - this.camTarget[1]) * 0.22;
    this.camTarget[2] = focus.z + 28;

    const baseFov = aspect < 0.9 ? 68 : 58;
    const targetFov = (focus.boosting ? baseFov + 10 : baseFov) * Math.PI / 180;
    this.fov += (targetFov - this.fov) * 0.12;

    const proj = mat4Perspective(this.fov, aspect, 0.3, 280);
    const rollUp = reducedMotion ? 0 : -focus.roll * 0.16;
    const view = mat4LookAt(this.camPos, this.camTarget, [Math.sin(rollUp), Math.cos(rollUp), 0]);
    const viewProj = mat4Mul(proj, view);

    gl.clearColor(0.03, 0.05, 0.11, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Sky dome (no depth write)
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progSky);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    const skyPos = gl.getAttribLocation(this.progSky, 'aPos');
    gl.enableVertexAttribArray(skyPos);
    gl.vertexAttribPointer(skyPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(this.progSky, 'uTime'), time);
    gl.uniform1f(gl.getUniformLocation(this.progSky, 'uBoost'), focus.boosting ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.progSky, 'uWind'), (windForce || 0) / 8.0);
    gl.uniform1f(gl.getUniformLocation(this.progSky, 'uAspect'), aspect);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Neon canyon energy floor
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.progFloor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.floorBuf);
    const flPos = gl.getAttribLocation(this.progFloor, 'aPos');
    gl.enableVertexAttribArray(flPos);
    gl.vertexAttribPointer(flPos, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progFloor, 'uViewProj'), false, viewProj);
    gl.uniform1f(gl.getUniformLocation(this.progFloor, 'uCamZ'), this.camPos[2]);
    gl.uniform1f(gl.getUniformLocation(this.progFloor, 'uTime'), time);
    gl.uniform1f(gl.getUniformLocation(this.progFloor, 'uWind'), (windForce || 0) / 8.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 3. Lit 3D World Objects
    gl.useProgram(this.progLit);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progLit, 'uViewProj'), false, viewProj);
    gl.uniform3fv(gl.getUniformLocation(this.progLit, 'uCamPos'), this.camPos);

    // 3a. Cyber-Canyon Skyline Towers (loop seamlessly along z)
    const span = 64 * 11;
    const baseOffset = Math.floor(this.camPos[2] / span) * span;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      let bz = b.z + baseOffset;
      if (bz < this.camPos[2] - 20) bz += span;
      if (bz > this.camPos[2] + 225) continue;

      const bm = mat4TRS(b.x, b.h * 0.5, bz, 0, 0, 0, b.w, b.h, b.d);
      const rimCol = b.accent === 0 ? [0.13, 0.83, 0.93] : b.accent === 1 ? [0.92, 0.28, 0.65] : [0.35, 0.52, 0.98];
      this._drawMesh(this.meshes.box, bm, [0.055, 0.085, 0.175], [0.01, 0.02, 0.05], rimCol, 1.0, 0.0072);

      // Vertical neon light strip facing the canyon interior
      const stripX = b.x + (b.x > 0 ? -b.w * 0.51 : b.w * 0.51);
      const sm = mat4TRS(stripX, b.h * 0.52, bz, 0, 0, 0, 0.16, b.h * 0.72, 0.42);
      this._drawMesh(this.meshes.box, sm, rimCol, [rimCol[0]*0.85, rimCol[1]*0.85, rimCol[2]*0.85], rimCol, 1.0, 0.0072);
    }

    // 3b. Hazard Pylons (glowing crimson/amber energy columns)
    if (course) {
      for (let i = 0; i < course.obstacles.length; i++) {
        const o = course.obstacles[i];
        if (o.z < this.camPos[2] - 8 || o.z > this.camPos[2] + 210) continue;
        const pulse = 0.7 + 0.3 * Math.sin(time * 7 + i);
        const pm = mat4TRS(o.x, o.height * 0.5, o.z, 0, time * 0.8, 0, o.width * 0.72, o.height, o.width * 0.72);
        this._drawMesh(this.meshes.box, pm, [0.22, 0.06, 0.12], [0.52 * pulse, 0.09, 0.18], [1.0, 0.36, 0.45], 1.0, 0.0062);

        // Glowing warning collar rings
        for (const cy of [3.0, 6.2]) {
          const rm = mat4TRS(o.x, cy, o.z, Math.PI / 2, 0, 0, o.width * 0.68, o.width * 0.68, 0.85);
          this._drawMesh(this.meshes.ring, rm, [1.0, 0.35, 0.3], [0.95 * pulse, 0.25, 0.18], [1, 0.7, 0.4], 1.0, 0.005);
        }
      }

      // 3c. Glowing 3D Neon Ring Gates
      for (let i = 0; i < course.gates.length; i++) {
        const g = course.gates[i];
        if (g.z < this.camPos[2] - 12 || g.z > this.camPos[2] + 225) continue;
        const isNext = nextGate && g.index === nextGate.index;
        const passed = g.passedByPlayer || g.passedByAi;
        let col = [0.13, 0.83, 0.93];
        let em = [0.12, 0.72, 0.88];
        if (passed) {
          col = [0.2, 0.92, 0.62];
          em = [0.15, 0.85, 0.55];
        } else if (isNext) {
          const p = 0.8 + 0.2 * Math.sin(time * 8);
          col = [0.4, 0.96, 1.0];
          em = [0.28 * p, 0.86 * p, 1.0 * p];
        }
        const gm = mat4TRS(g.x, g.y, g.z, 0, 0, time * (isNext ? 0.85 : 0.42) + i, g.radius, g.radius, 1.25);
        this._drawMesh(this.meshes.ring, gm, col, em, [1, 1, 1], 1.0, 0.0052);

        // Outer accent chevron ring on the next gate
        if (isNext && !passed) {
          const outer = mat4TRS(g.x, g.y, g.z, 0, 0, -time * 1.1, g.radius * 1.16, g.radius * 1.16, 0.65);
          this._drawMesh(this.meshes.ring, outer, [0.95, 0.3, 0.65], [0.68, 0.18, 0.52], [1, 0.6, 0.9], 1.0, 0.0052);
        }
      }

      // 3d. Finish Line Archway
      const fz = course.finishZ;
      if (fz > this.camPos[2] - 10 && fz < this.camPos[2] + 230) {
        for (const sx of [-9.4, 9.4]) {
          const post = mat4TRS(sx, 6.0, fz, 0, 0, 0, 0.7, 12.0, 0.7);
          this._drawMesh(this.meshes.box, post, [0.2, 0.95, 0.72], [0.15, 0.85, 0.65], [1, 1, 1], 1.0, 0.004);
        }
        const beam = mat4TRS(0, 11.8, fz, 0, 0, 0, 19.6, 0.75, 0.85);
        this._drawMesh(this.meshes.box, beam, [0.98, 0.78, 0.25], [0.88, 0.62, 0.15], [1, 1, 1], 1.0, 0.004);
      }
    }

    // 3e. Drones (Hero + AI Wingman)
    if (ai) this._drawDrone(ai, time, true);
    if (player) this._drawDrone(player, time, false);

    // 4. Additive Neon Lines & Particles (Trails, AI Sensor Rays, Wind Gust Ribbons, Gate Bursts)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.useProgram(this.progLine);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progLine, 'uViewProj'), false, viewProj);

    const lineVerts = [];
    const pushSeg = (ax, ay, az, bx, by, bz, r, g, b, a1, a2) => {
      lineVerts.push(ax, ay, az, r, g, b, a1, bx, by, bz, r, g, b, a2);
    };

    // Drone flight trails
    const pushTrail = (drone, rgb) => {
      if (!drone || drone.trail.length < 2) return;
      for (let i = 1; i < drone.trail.length; i++) {
        const p0 = drone.trail[i - 1];
        const p1 = drone.trail[i];
        const t = i / drone.trail.length;
        for (const dx of [-0.36, 0.36]) {
          pushSeg(p0.x + dx, p0.y, p0.z, p1.x + dx, p1.y, p1.z, rgb[0], rgb[1], rgb[2], t * 0.55, t * 0.85);
        }
      }
    };
    pushTrail(player, [0.18, 0.88, 1.0]);
    pushTrail(ai, [1.0, 0.66, 0.22]);

    // Live 3D AI Wingman Sensor Rays (to next gate & nearest obstacle!)
    if (ai && showSensorRays) {
      if (nextGate) {
        const conf = ai.lastConfidence ?? 0.9;
        const r = conf < 0.62 ? 1.0 : 0.22;
        const g = conf < 0.62 ? 0.58 : 0.95;
        const b = conf < 0.62 ? 0.2 : 0.88;
        pushSeg(ai.x, ai.y, ai.z + 0.8, nextGate.x, nextGate.y, nextGate.z, r, g, b, 0.82, 0.18);
        // Side fan rays to gate edges
        pushSeg(ai.x, ai.y, ai.z + 0.8, nextGate.x - nextGate.radius * 0.8, nextGate.y, nextGate.z, r, g, b, 0.35, 0.06);
        pushSeg(ai.x, ai.y, ai.z + 0.8, nextGate.x + nextGate.radius * 0.8, nextGate.y, nextGate.z, r, g, b, 0.35, 0.06);
      }
      if (nearestObstacle && nearestObstacle.z - ai.z < 36 && nearestObstacle.z > ai.z - 1) {
        pushSeg(ai.x, ai.y, ai.z + 0.6, nearestObstacle.x, ai.y, nearestObstacle.z, 1.0, 0.3, 0.42, 0.9, 0.35);
      }
    }

    // 3D Wind Gust Ribbons inside active gust zones
    if (course) {
      for (let gi = 0; gi < course.gusts.length; gi++) {
        const gust = course.gusts[gi];
        if (gust.zEnd < this.camPos[2] || gust.zStart > this.camPos[2] + 185) continue;
        const dir = Math.sign(gust.force) || 1;
        for (let k = 0; k < 14; k++) {
          const z = gust.zStart + ((k + 0.5) / 14) * (gust.zEnd - gust.zStart);
          const y = 2.2 + ((k * 37) % 7) * 0.95;
          const phase = ((time * 18 * dir + k * 3.1) % 20 + 20) % 20 - 10;
          const x1 = phase;
          const x2 = phase + dir * 4.2;
          pushSeg(x1, y, z, x2, y + Math.sin(time * 5 + k) * 0.22, z, 1.0, 0.72, 0.28, 0.05, 0.65);
        }
      }
    }

    if (lineVerts.length) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineVerts), gl.STREAM_DRAW);
      const pLoc = gl.getAttribLocation(this.progLine, 'aPos');
      const cLoc = gl.getAttribLocation(this.progLine, 'aCol');
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(cLoc);
      gl.vertexAttribPointer(cLoc, 4, gl.FLOAT, false, 28, 12);
      gl.drawArrays(gl.LINES, 0, lineVerts.length / 7);
    }

    // 3D Spark Particles
    if (this.particles.length) {
      const pVerts = [];
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = Math.max(0, p.life / p.maxLife);
        pVerts.push(p.x, p.y, p.z, p.color[0], p.color[1], p.color[2], a);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pVerts), gl.STREAM_DRAW);
      const pLoc = gl.getAttribLocation(this.progLine, 'aPos');
      const cLoc = gl.getAttribLocation(this.progLine, 'aCol');
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(cLoc);
      gl.vertexAttribPointer(cLoc, 4, gl.FLOAT, false, 28, 12);
      gl.drawArrays(gl.POINTS, 0, pVerts.length / 7);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  _render2DFallback(state) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const { course, player, ai, focusDrone } = state;
    const focus = focusDrone || player || ai;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#070b18');
    grad.addColorStop(0.55, '#102446');
    grad.addColorStop(1, '#091124');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const project = (x, y, z) => {
      const dz = Math.max(1.5, z - (focus.z - 10));
      const scale = (h * 0.72) / dz;
      return {
        sx: w * 0.5 + (x - focus.x * 0.7) * scale,
        sy: h * 0.54 - (y - focus.y) * scale,
        scale,
      };
    };

    if (course) {
      for (const g of course.gates) {
        if (g.z < focus.z - 2 || g.z > focus.z + 180) continue;
        const p = project(g.x, g.y, g.z);
        ctx.strokeStyle = g.passedByPlayer || g.passedByAi ? '#34d399' : '#22d3ee';
        ctx.lineWidth = Math.max(2, p.scale * 0.16);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, g.radius * p.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const drawDot = (d, col) => {
      if (!d) return;
      const p = project(d.x, d.y, d.z);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(8, p.scale * 0.65), 0, Math.PI * 2);
      ctx.fill();
    };
    drawDot(ai, '#fbbf24');
    drawDot(player, '#22d3ee');
  }
}
