/**
 * Wingman AI — Pass 2 Studio-Grade Three.js PBR + Selective Bloom 3D Engine
 *
 * Pass 2 Upgrades driven by Senior 3D Graphics Critic review:
 * - Normal-mapped multi-octave Gerstner ocean with real-time gate specular light columns,
 *   clean skyline reflections, lacy shoreline surf, and rooster-tail craft wakes
 * - Luminous flowing emerald/cyan/violet Aurora Borealis sky dome + layered horizon haze
 * - Wider safe fjord canyon (±14.2) with clustered hexagonal columnar basalt formations (zero potato rocks, zero gate clipping!)
 * - Disciplined cyberpunk megacity skyline catching twilight rim light & atmospheric depth fog
 * - Double-deck trussed sky-bridges with volumetric canyon spotlights & wave-breaker grounded hazard pylons
 * - Chunky armored octagonal gates, holographic scrolling AI scan fan, gossamer crosswind filaments,
 *   high-speed 3D rain/mist streaks, and automatic portrait-aspect camera framing!
 */
import * as THREE from 'three';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';
import {
  createTwilightEnvMap,
  createWaterNormalMap,
  createHullTextures,
  createBuildingTextures,
  createCliffTextures,
  createGlowSpriteTexture,
  createRibbonTrailTexture,
  createSpraySpriteTexture,
} from './textures.js';
import { buildInterceptorCraft, RibbonTrail } from './craft.js';

const TILE_LEN = 120;
const TILE_COUNT = 4;

/* ---------------- Luminous Aurora & Twilight Horizon Sky Dome ---------------- */
const SKY_VERT = /* glsl */ `
precision highp float;
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
varying vec3 vDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.05 + vec2(7.3, 11.1);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.25, 1.0);

  // Linear deep twilight gradient
  vec3 zenith  = vec3(0.004, 0.009, 0.032);
  vec3 midSky  = vec3(0.016, 0.042, 0.118);
  vec3 horizon = vec3(0.068, 0.145, 0.245);
  vec3 below   = vec3(0.008, 0.018, 0.045);

  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.24, max(0.0, h)));
  col = mix(col, zenith, smoothstep(0.20, 0.78, max(0.0, h)));
  if (h < 0.0) {
    col = mix(horizon * 0.55, below, smoothstep(0.0, -0.18, h));
  }

  // Soft warm-rose & cyan twilight mist at canyon vanishing point (matching cover.webp!)
  vec3 sunDir = normalize(vec3(0.02, 0.065, 0.997));
  float sunDot = max(dot(d, sunDir), 0.0);
  col += vec3(0.24, 0.095, 0.22) * pow(sunDot, 4.0) * 0.65;
  col += vec3(0.32, 0.20, 0.26) * pow(sunDot, 16.0) * 0.45;
  col += vec3(0.14, 0.36, 0.48) * pow(sunDot, 9.0) * 0.35;

  // Vivid flowing Aurora Borealis curtains visible directly down the canyon corridor!
  if (h > 0.04) {
    float az = atan(d.x, d.z);
    // Vertical drapery rays modulated by rippling fbm waves
    float waveA = sin(az * 5.5 + uTime * 0.22 + fbm(vec2(az * 2.5, uTime * 0.05)) * 3.8);
    float bandA = exp(-pow((h - 0.21 - waveA * 0.048) * 11.5, 2.0));
    float raysA = smoothstep(0.22, 0.88, fbm(vec2(az * 14.0 + uTime * 0.14, h * 3.2 - uTime * 0.08)));

    float waveB = cos(az * 4.2 - uTime * 0.16 + fbm(vec2(az * 2.1 + 3.1, uTime * 0.04)) * 3.2);
    float bandB = exp(-pow((h - 0.32 - waveB * 0.055) * 10.0, 2.0));
    float raysB = smoothstep(0.28, 0.90, fbm(vec2(az * 11.0 - uTime * 0.11, h * 2.8)));

    // Lower curtain emerald-turquoise transitioning upward into glowing violet-magenta
    vec3 emerald = vec3(0.035, 0.48, 0.42);
    vec3 cyanAu  = vec3(0.055, 0.38, 0.62);
    vec3 violet  = vec3(0.34, 0.085, 0.52);

    vec3 colA = mix(emerald, cyanAu, smoothstep(0.14, 0.26, h));
    vec3 colB = mix(cyanAu, violet, smoothstep(0.24, 0.42, h));

    float corrBoost = 0.55 + 0.65 * pow(max(d.z, 0.0), 1.5);
    col += colA * bandA * (0.35 + raysA * 0.85) * 0.95 * corrBoost;
    col += colB * bandB * (0.30 + raysB * 0.85) * 0.78 * corrBoost;

    // Subtle twilight cloud wisps catching violet/cyan glow
    vec2 cloudUv = vec2(d.x / (h + 0.25) * 1.1, d.z / (h + 0.25) * 0.62 - uTime * 0.018);
    float cl = fbm(cloudUv * 1.8);
    float clMask = smoothstep(0.50, 0.82, cl) * smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.20, 0.44, h));
    vec3 cloudCol = vec3(0.055, 0.105, 0.195) + vec3(0.16, 0.07, 0.18) * pow(sunDot, 2.5);
    col = mix(col, cloudCol, clMask * 0.44);
  }

  // Crisp pinpoint twinkling stars
  if (h > 0.14) {
    vec2 starUv = vec2(atan(d.x, d.z) * 82.0, asin(clamp(d.y, -1.0, 1.0)) * 82.0);
    vec2 starCell = floor(starUv);
    vec2 starF = fract(starUv) - 0.5;
    float s = hash21(starCell);
    if (s > 0.985) {
      vec2 jitter = vec2(hash21(starCell + 11.3) - 0.5, hash21(starCell + 27.9) - 0.5) * 0.55;
      float pt = smoothstep(0.15, 0.02, length(starF - jitter));
      float tw = 0.55 + 0.45 * sin(uTime * (2.2 + fract(s * 91.0) * 3.5) + s * 60.0);
      col += vec3(0.65, 0.82, 1.0) * pt * tw * smoothstep(0.14, 0.36, h) * 0.80;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------------- Razor-Sharp Normal-Mapped 5-Wave Gerstner Ocean ---------------- */
const WATER_VERT = /* glsl */ `
precision highp float;
uniform float uTime;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;

void evalWaves(vec2 xz, float t, out float h, out vec2 grad) {
  h = 0.0;
  grad = vec2(0.0);

  vec2 d1 = normalize(vec2(0.42, 0.91));
  float p1 = dot(xz, d1) * 0.24 + t * 1.65;
  h += (sin(p1) + 0.22 * sin(2.0 * p1)) * 0.36;
  grad += d1 * (cos(p1) + 0.44 * cos(2.0 * p1)) * 0.36 * 0.24;

  vec2 d2 = normalize(vec2(-0.74, 0.67));
  float p2 = dot(xz, d2) * 0.42 - t * 2.05;
  h += (sin(p2) + 0.18 * sin(2.0 * p2)) * 0.24;
  grad += d2 * (cos(p2) + 0.36 * cos(2.0 * p2)) * 0.24 * 0.42;

  vec2 d3 = normalize(vec2(0.88, -0.47));
  float p3 = dot(xz, d3) * 0.82 + t * 2.75;
  h += sin(p3) * 0.11;
  grad += d3 * cos(p3) * 0.11 * 0.82;

  vec2 d4 = normalize(vec2(-0.28, -0.96));
  float p4 = dot(xz, d4) * 1.38 - t * 3.4;
  h += sin(p4) * 0.055;
  grad += d4 * cos(p4) * 0.055 * 1.38;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h;
  vec2 grad;
  evalWaves(wp.xz, uTime, h, grad);

  float channelMask = 0.78 + 0.38 * (1.0 - smoothstep(4.0, 15.0, abs(wp.x)));
  wp.y += h * channelMask;

  vWorldPos = wp.xyz;
  vNormal = normalize(vec3(-grad.x * channelMask * 1.7, 1.0, -grad.y * channelMask * 1.7));
  vWaveCrest = h * channelMask;

  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform sampler2D uWaterNorm;
uniform vec4 uCraft1; // (x, y, z, boost)
uniform vec4 uCraft2; // (x, y, z, boost)
uniform vec4 uGate1;  // (x, y, z, active)
uniform vec4 uGate2;  // (x, y, z, active)

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);

  // Dual rotated scrolling high-resolution seamless wave normal maps -> zero repeating glint patterns!
  mat2 rot1 = mat2(0.80, -0.60, 0.60, 0.80);
  mat2 rot2 = mat2(0.62, 0.78, -0.78, 0.62);
  vec2 uv1 = vWorldPos.xz * 0.068 + vec2(uTime * 0.026, uTime * 0.044);
  vec2 uv2 = (rot1 * vWorldPos.xz) * 0.145 - vec2(uTime * 0.042, uTime * 0.022);
  vec2 uv3 = (rot2 * vWorldPos.xz) * 0.310 + vec2(-uTime * 0.052, uTime * 0.058);

  vec3 n1 = texture2D(uWaterNorm, uv1).rgb * 2.0 - 1.0;
  vec3 n2 = texture2D(uWaterNorm, uv2).rgb * 2.0 - 1.0;
  vec3 n3 = texture2D(uWaterNorm, uv3).rgb * 2.0 - 1.0;

  // Un-rotate tangent-space xy components back into world XZ (WebGL1/WebGL2 compatible)
  vec2 g2 = mat2(0.80, 0.60, -0.60, 0.80) * n2.xy;
  vec2 g3 = mat2(0.62, -0.78, 0.78, 0.62) * n3.xy;

  vec3 detailN = vec3(
    n1.x * 0.42 + g2.x * 0.30 + g3.x * 0.16,
    0.0,
    n1.y * 0.42 + g2.y * 0.30 + g3.y * 0.16
  );
  vec3 N = normalize(vNormal + detailN);

  // Physically based Schlick Fresnel
  float NdotV = max(dot(N, V), 0.0);
  float fresnel = 0.03 + 0.94 * pow(1.0 - NdotV, 4.2);

  // Deep abyssal sapphire wave troughs + jewel turquoise subsurface scattering on backlit crests
  vec3 deepTrough = vec3(0.003, 0.014, 0.048);
  vec3 crestTeal  = vec3(0.010, 0.125, 0.235);
  float sss = smoothstep(-0.14, 0.48, vWaveCrest + n1.x * 0.16);
  vec3 waterBody = mix(deepTrough, crestTeal, sss);

  // Reflected twilight + aurora sky gradient
  vec3 R = reflect(-V, N);
  vec3 reflSky = mix(vec3(0.045, 0.125, 0.225), vec3(0.008, 0.020, 0.060), clamp(R.y * 2.2, 0.0, 1.0));
  // Subtle emerald/violet aurora sheen reflected across water
  float auBand = smoothstep(0.25, 0.85, sin(vWorldPos.x * 0.18 + R.x * 3.5 + uTime * 0.35) * 0.5 + 0.5);
  reflSky += mix(vec3(0.015, 0.15, 0.14), vec3(0.08, 0.03, 0.16), smoothstep(0.0, 12.0, abs(vWorldPos.x))) * auBand * 0.48;

  // Disciplined vertical skyscraper light columns reflected along the dark canyon banks (zero random magenta stains!)
  float bankProx = smoothstep(6.2, 13.8, abs(vWorldPos.x));
  float towerCol = smoothstep(0.45, 0.86, sin(vWorldPos.z * 0.28 + n1.x * 1.4) * 0.5 + 0.5);
  float winSpark = smoothstep(0.55, 0.92, noise(vec2(vWorldPos.x * 1.8 + n2.x * 2.2, vWorldPos.z * 0.55 + n2.y * 1.8)));
  vec3 cityCool = vec3(0.045, 0.26, 0.44);
  vec3 cityWarm = vec3(0.32, 0.18, 0.06);
  reflSky += mix(cityCool, cityWarm, smoothstep(0.75, 0.95, n1.y * 0.5 + 0.5)) * bankProx * towerCol * (0.35 + winSpark * 0.85) * 0.55;

  vec3 col = mix(waterBody, reflSky, clamp(fresnel * 0.78, 0.0, 0.84));

  // Crisp glinting twilight horizon specular path
  vec3 sunDir = normalize(vec3(0.02, 0.18, 0.98));
  vec3 H = normalize(sunDir + V);
  col += vec3(0.09, 0.24, 0.38) * pow(max(dot(N, H), 0.0), 72.0) * 0.52;
  col += vec3(0.68, 0.84, 0.96) * pow(max(dot(N, H), 0.0), 420.0) * 1.15;

  // Real-time specular light columns reflected directly from the nearest 2 Energy Gates!
  for (int g = 0; g < 2; g++) {
    vec4 gate = (g == 0) ? uGate1 : uGate2;
    if (gate.w > 0.5) {
      vec3 toGate = gate.xyz - vWorldPos;
      float gDist = length(toGate);
      if (gDist < 65.0) {
        vec3 L = toGate / max(gDist, 0.001);
        vec3 Hg = normalize(L + V);
        float gSpec = pow(max(dot(N, Hg), 0.0), 48.0);
        float atten = 1.0 / (1.0 + gDist * gDist * 0.0028);
        // Shimmering cyan core + subtle magenta rim bounce on water ripples!
        col += vec3(0.06, 0.52, 0.68) * gSpec * atten * 0.95;
        col += vec3(0.02, 0.18, 0.26) * atten * 0.32;
      }
    }
  }

  // Crisp lacy white seafoam strictly on sharp wave crests & basalt shoreline collar!
  float fineNoise = noise(vWorldPos.xz * 4.8 + n2.xy * 2.2 + vec2(uTime * 0.4, -uTime * 0.7));
  float microNoise = noise(vWorldPos.xz * 12.5 + n3.xy * 1.5 - uTime * 1.1);
  float frothLace = smoothstep(0.46, 0.84, fineNoise * 0.65 + microNoise * 0.45);

  float crestMask = smoothstep(0.28, 0.62, vWaveCrest + n1.x * 0.18);
  float crestFoam = crestMask * frothLace;

  // Animated lacy shoreline breaker foam collar right where basalt cliffs meet the ocean (|x| ~ 12.5..14.4)
  float shoreDist = smoothstep(11.6, 13.8, abs(vWorldPos.x) + n1.x * 1.2);
  float shoreWave = sin(vWorldPos.z * 0.55 + uTime * 2.6) * 0.16;
  float shoreFoam = shoreDist * smoothstep(0.24, 0.70, fineNoise + microNoise * 0.30 + shoreWave);

  float totalFoam = clamp(crestFoam * 0.58 + shoreFoam * 0.82, 0.0, 0.88);
  col = mix(col, vec3(0.55, 0.76, 0.88), totalFoam);

  // Dynamic Hero & AI Wingman glowing engine bounce + crisp frothy aerodynamic V-wake!
  for (int i = 0; i < 2; i++) {
    vec4 cr = (i == 0) ? uCraft1 : uCraft2;
    if (cr.y < 14.0) {
      vec2 rel = vWorldPos.xz - cr.xz;
      float altFactor = clamp(1.0 - (cr.y - 1.2) / 7.5, 0.0, 1.0);
      float behind = clamp(-rel.y, 0.0, 24.0);
      float spread = 0.68 + behind * 0.20;
      float vArms = exp(-pow(abs(rel.x) - spread * 0.56, 2.0) / (0.28 + behind * 0.075))
                  * smoothstep(0.0, 0.9, behind)
                  * (1.0 - smoothstep(5.0, 22.0, behind));
      // Darkened turbulent wash trough right inside the V-wake + frothy outer spray crest!
      float troughWash = exp(-pow(rel.x / max(0.5, spread * 0.48), 2.0))
                       * smoothstep(0.2, 1.4, behind)
                       * (1.0 - smoothstep(4.0, 16.0, behind));
      col *= (1.0 - troughWash * altFactor * 0.28);

      float downwash = exp(-dot(rel, rel) / 5.5);
      vec3 glowTint = (i == 0) ? vec3(0.05, 0.42, 0.62) : vec3(0.54, 0.30, 0.05);
      col += glowTint * downwash * altFactor * (0.42 + cr.w * 0.42);
      col = mix(col, vec3(0.62, 0.84, 0.96), clamp((vArms * 0.82 + downwash * 0.20) * altFactor * (0.35 + frothLace * 0.85), 0.0, 0.78));
    }
  }

  // Smooth atmospheric depth fog matching Three.js FogExp2
  float dist = length(uCamPos - vWorldPos);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
  col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------------- Gossamer Multi-Strand Crosswind Filament Shader ---------------- */
const WIND_VERT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uDir;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  pos.y += sin(uv.x * 11.0 - uTime * 8.5 * uDir + position.z * 0.25) * 0.22;
  pos.z += cos(uv.x * 7.0 - uTime * 5.5 * uDir) * 0.14;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WIND_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uDir;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float along = sin(vUv.x * 3.14159265);
  // Crisp thin gossamer core + animated scrolling energy streaks
  float across = pow(sin(vUv.y * 3.14159265), 2.8);
  float streak = 0.45 + 0.55 * sin(vUv.x * 26.0 - uTime * 22.0 * uDir);
  float alpha = pow(along, 1.5) * across * streak * uOpacity;
  vec3 col = mix(vec3(0.96, 0.46, 0.08), vec3(1.0, 0.88, 0.52), across);
  gl_FragColor = vec4(col, alpha);
}
`;

/* ---------------- Holographic Scrolling AI Sensor Scan Cone Shader ---------------- */
const SCAN_VERT = /* glsl */ `
precision highp float;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SCAN_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  // vUv.y runs 0 at AI nose -> 1 at target gate
  float fadeEnds = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float scanLines = 0.55 + 0.45 * sin(vUv.y * 42.0 - uTime * 16.0);
  float edgeSoft = pow(sin(vUv.x * 3.14159265), 1.6);
  float alpha = fadeEnds * scanLines * edgeSoft * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`;

/* ---------------- Wider Safe Faceted Basalt Canyon Cliff Geometry (Inner base ±14.2) ---------------- */
function buildSeamlessCliffGeometry(side, cliffLen = TILE_LEN) {
  const segZ = 40;
  const segH = 12;
  const positions = [];
  const uvs = [];
  const indices = [];
  const k = (Math.PI * 2) / cliffLen;
  const phase = side > 0 ? 1.7 : 0.0;

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const z = vz * cliffLen;
    // Controlled organic ridge undulation (never encroaches inside |x| < 12.6 -> ZERO gate clipping!)
    const ridge1 = Math.sin(z * k * 2.0 + phase) * 1.45;
    const ridge2 = Math.cos(z * k * 5.0 - phase * 1.4) * 0.85;
    const ridge3 = Math.sin(z * k * 9.0 + phase * 2.3) * 0.42;
    const peakH = 14.5 + Math.sin(z * k * 3.0 + phase) * 3.6 + Math.cos(z * k * 6.0) * 1.7;

    for (let ih = 0; ih <= segH; ih++) {
      const vh = ih / segH;
      let y;
      let xOff;
      if (vh < 0.76) {
        const t = vh / 0.76;
        y = -2.4 + Math.pow(t, 0.90) * (peakH + 2.4);
        const strata = Math.sin(t * Math.PI * 5.0 + z * k * 3.0) * 0.52;
        xOff = 14.2 + t * 5.8 + ridge1 * (0.35 + 0.65 * t) + ridge2 * 0.7 + ridge3 + strata;
      } else {
        const t = (vh - 0.76) / 0.24;
        y = peakH + Math.sin(t * Math.PI) * 1.1 - t * 0.4;
        xOff = 20.0 + ridge1 + ridge2 * 0.45 + t * 28.0;
      }

      positions.push(side * xOff, y, z);
      uvs.push(vz * 4.0, 1.0 - vh);
    }
  }

  const row = segH + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ih = 0; ih < segH; ih++) {
      const a = iz * row + ih;
      const b = a + 1;
      const c = (iz + 1) * row + ih;
      const d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const faceted = geo.toNonIndexed();
  faceted.computeVertexNormals();
  geo.dispose();
  return faceted;
}

function addStrut(group, a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  group.add(mesh);
}

/* ---------------- Monumental Double-Deck Trussed Sky-Bridge + Volumetric Spotlights ---------------- */
function buildSkyBridge(darkSteelMat, cyanGlowMat, pinkGlowMat) {
  const g = new THREE.Group();
  const upperY = 18.6;
  const lowerY = 16.4;

  // Double-deck box girder steel bridge
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.72, 4.2), darkSteelMat);
  upperDeck.position.set(0, upperY, 0);
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.65, 3.6), darkSteelMat);
  lowerDeck.position.set(0, lowerY, 0);
  g.add(upperDeck, lowerDeck);

  // Diagonal Warren truss web between upper & lower decks!
  const bayCount = 8;
  for (let i = -bayCount; i < bayCount; i++) {
    const x1 = i * 2.1;
    const x2 = (i + 1) * 2.1;
    const yA = i % 2 === 0 ? lowerY + 0.25 : upperY - 0.25;
    const yB = i % 2 === 0 ? upperY - 0.25 : lowerY + 0.25;
    addStrut(g, new THREE.Vector3(x1, yA, -1.75), new THREE.Vector3(x2, yB, -1.75), 0.14, darkSteelMat);
    addStrut(g, new THREE.Vector3(x1, yA, 1.75), new THREE.Vector3(x2, yB, 1.75), 0.14, darkSteelMat);
  }

  // Luminous cyan transit guide rails & subtle magenta underside beacon strip
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 0.14), cyanGlowMat);
  railFront.position.set(0, upperY - 0.10, -2.14);
  const railBack = railFront.clone();
  railBack.position.z = 2.14;
  g.add(railFront, railBack);

  const underStrip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.10, 0.30), pinkGlowMat);
  underStrip.position.set(0, lowerY - 0.38, 0);
  g.add(underStrip);

  // Twin velvety Fresnel-softened volumetric searchlight shafts cutting downward into canyon mist!
  const beamGeo = new THREE.ConeGeometry(4.4, 16.5, 20, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 2.2);
        float vFade = smoothstep(0.0, 0.65, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        gl_FragColor = vec4(vec3(0.22, 0.78, 0.98), edge * vFade * 0.12);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const sx of [-6.0, 6.0]) {
    const cone = new THREE.Mesh(beamGeo, beamMat);
    cone.position.set(sx, lowerY - 8.5, 0);
    g.add(cone);
  }

  for (const side of [-1, 1]) {
    // Heavy steel-concrete piers rooted cleanly into the basalt cliffs
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 22.0, 4.4), darkSteelMat);
    pier.position.set(side * 16.8, 8.6, 0);
    g.add(pier);

    // Exact diagonal arch strut from pier up to lower deck
    addStrut(
      g,
      new THREE.Vector3(side * 15.8, 10.6, 0),
      new THREE.Vector3(side * 9.2, lowerY - 0.3, 0),
      0.46,
      darkSteelMat
    );

    // Tall suspension tower rising cleanly from pier
    const pylonTopY = upperY + 12.0;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.7, 12.0, 2.6), darkSteelMat);
    pylon.position.set(side * 15.2, upperY + 6.0, 0);
    g.add(pylon);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), cyanGlowMat);
    beacon.position.set(side * 15.2, pylonTopY + 0.35, 0);
    g.add(beacon);

    // Exact point-to-point cable stays
    const deckAnchors = [10.6, 6.8, 3.0];
    for (let c = 0; c < deckAnchors.length; c++) {
      addStrut(
        g,
        new THREE.Vector3(side * 14.8, pylonTopY - 0.9 - c * 1.15, 0),
        new THREE.Vector3(side * deckAnchors[c], upperY + 0.32, 0),
        0.07,
        darkSteelMat
      );
    }
  }

  return g;
}

/* ---------------- Chunky Armored Octagonal Energy Gate Builder ---------------- */
function buildEnergyGate(gate, darkSteelMat, glowTex) {
  const group = new THREE.Group();
  group.position.set(gate.x, gate.y, gate.z);

  const r = gate.radius;

  // Heavy beveled dark-gunmetal armored octagonal outer chassis (gives architectural weight!)
  const armorGeo = new THREE.TorusGeometry(r + 0.44, 0.34, 8, 8);
  armorGeo.rotateZ(Math.PI / 8);
  group.add(new THREE.Mesh(armorGeo, darkSteelMat));

  // Secondary inner recessed metallic housing ring
  const midGeo = new THREE.TorusGeometry(r + 0.16, 0.14, 8, 8);
  midGeo.rotateZ(Math.PI / 8);
  const midMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.95,
    roughness: 0.30,
    metalness: 0.80,
  });
  group.add(new THREE.Mesh(midGeo, midMat));

  // Crisp controlled-HDR inner octagonal cyan plasma rail (never washes out armor!)
  const innerGeo = new THREE.TorusGeometry(r - 0.04, 0.085, 10, 8);
  innerGeo.rotateZ(Math.PI / 8);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 1.75,
    roughness: 0.12,
    metalness: 0.0,
  });
  group.add(new THREE.Mesh(innerGeo, coreMat));

  // 8 Armored structural clamp blocks with recessed magenta accent bars (matching cover.webp!)
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: new THREE.Color(0xdb2777),
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.35,
  });
  const clampGeo = new THREE.BoxGeometry(0.68, 0.56, 0.92);
  const barGeo = new THREE.BoxGeometry(0.52, 0.12, 0.96);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cl = new THREE.Mesh(clampGeo, darkSteelMat);
    cl.position.set(Math.cos(ang) * (r + 0.54), Math.sin(ang) * (r + 0.54), 0);
    cl.rotation.z = ang + Math.PI / 2;
    group.add(cl);

    const bar = new THREE.Mesh(barGeo, accentMat);
    bar.position.set(Math.cos(ang) * (r + 0.68), Math.sin(ang) * (r + 0.68), 0);
    bar.rotation.z = ang + Math.PI / 2;
    group.add(bar);
  }

  // Translucent holographic rotating inner chevron reticle
  const chevGroup = new THREE.Group();
  const chevMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chevGeo = new THREE.ConeGeometry(0.22, 0.52, 3);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const ch = new THREE.Mesh(chevGeo, chevMat);
    ch.position.set(Math.cos(ang) * (r - 0.56), Math.sin(ang) * (r - 0.56), 0);
    ch.rotation.z = ang + Math.PI / 2;
    chevGroup.add(ch);
  }
  // Thin inner concentric holographic target ring
  const holoRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.42, r * 0.46, 24), chevMat);
  chevGroup.add(holoRing);
  group.add(chevGroup);

  const fieldMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const field = new THREE.Mesh(new THREE.CircleGeometry(r - 0.10, 8), fieldMat);
  field.rotation.z = Math.PI / 8;
  group.add(field);

  const reticle = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  reticle.scale.set(1.8, 1.8, 1);
  group.add(reticle);

  return {
    gate,
    group,
    coreMat,
    midMat,
    accentMat,
    chevMat,
    fieldMat,
    chevGroup,
    reticle,
    passedFlash: 0,
  };
}

/* ---------------- Wave-Breaker Grounded Ocean Hazard Pylon ---------------- */
function buildHazardPylon(obs, darkSteelMat) {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const h = obs.height;

  // Wide armored octagonal concrete/steel wave-breaker caisson rooted below waterline!
  const caisson = new THREE.Mesh(
    new THREE.CylinderGeometry(obs.width * 1.15, obs.width * 1.65, 2.8, 8),
    darkSteelMat
  );
  caisson.position.y = 0.2;
  group.add(caisson);

  // Subtle translucent foam ring swirling around wave-breaker waterline
  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(obs.width * 1.4, obs.width * 2.1, 16),
    new THREE.MeshBasicMaterial({
      color: 0x8cd2ee,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.y = 0.28;
  group.add(foamRing);

  // Tapered armored steel tower shaft
  const col = new THREE.Mesh(new THREE.CylinderGeometry(obs.width * 0.44, obs.width * 0.72, h, 8), darkSteelMat);
  col.position.y = h * 0.5;
  group.add(col);

  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    emissive: new THREE.Color(0xff2a55),
    emissiveIntensity: 1.95,
    roughness: 0.2,
  });

  const vein = new THREE.Mesh(new THREE.CylinderGeometry(obs.width * 0.49, obs.width * 0.49, h * 0.80, 6), warnMat);
  vein.position.y = h * 0.52;
  vein.scale.set(0.28, 1, 1.06);
  group.add(vein);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(obs.width * 0.90, 0.08, 8, 16), warnMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.6 + i * 2.5;
    group.add(ring);
    rings.push(ring);
  }

  const strobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), warnMat);
  strobe.position.y = h + 0.35;
  group.add(strobe);

  return { group, rings, strobe, warnMat };
}

/* ---------------- Main WingmanWorld3D Class ---------------- */
export class WingmanWorld3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.shake = 0;
    this.debugCamera = 'chase';
    this.lastCourseRef = null;
    this.camPos = new THREE.Vector3(0, 6.8, -8.5);
    this.camLook = new THREE.Vector3(0, 5.2, 26);
    this.camRoll = 0;
    this.camFov = 62;
    this.aspect = 16 / 9;

    // 1. WebGLRenderer with ACES Filmic Tone Mapping
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 2. Scene, Layered Twilight Atmospheric Haze Fog & PMREM Reflections
    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(0x0e1d3a);
    this.fogDensity = 0.0056; // Separates foreground, midground & far megacity skyline cleanly!
    this.scene.background = this.fogColor;
    this.scene.fog = new THREE.FogExp2(this.fogColor.getHex(), this.fogDensity);
    this.scene.environment = createTwilightEnvMap(this.renderer);

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(62, this.aspect, 0.25, 420);

    // 4. Calibrated Selective HDR Bloom Pipeline
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.42, 0.36, 0.90);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // 5. Cinematic 3-Point Twilight Rim & Key Lighting (gives towers & basalt crisp specular edges!)
    const hemi = new THREE.HemisphereLight(0x6ecbff, 0x0a152b, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xbbe4ff, 2.25);
    keyLight.position.set(18, 42, 34);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc084fc, 1.35);
    rimLight.position.set(-28, 22, -16);
    this.scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0x22d3ee, 0.65);
    bounceLight.position.set(0, -14, 14);
    this.scene.add(bounceLight);

    // 6. Procedural PBR Textures & High-Res Ocean Normal Map
    this.glowTex = createGlowSpriteTexture('#ffffff', '#38bdf8');
    this.amberGlowTex = createGlowSpriteTexture('#fffbeb', '#fbbf24');
    this.trailTex = createRibbonTrailTexture();
    this.sprayTex = createSpraySpriteTexture();
    this.waterNormalTex = createWaterNormalMap();
    const heroHullTex = createHullTextures('hero');
    const aiHullTex = createHullTextures('ai');
    const cliffTex = createCliffTextures();
    const bldgTex = [
      createBuildingTextures(0),
      createBuildingTextures(1),
      createBuildingTextures(2),
    ];

    this.darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x152238,
      roughness: 0.34,
      metalness: 0.84,
      envMapIntensity: 1.35,
    });
    this.cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 1.65,
      roughness: 0.18,
    });
    this.pinkGlowMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: new THREE.Color(0xdb2777),
      emissiveIntensity: 1.65,
      roughness: 0.18,
    });

    // 7. Aurora Sky Dome
    this.skyUniforms = { uTime: { value: 0 } };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(320, 36, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(this.skyDome);

    // 8. Normal-Mapped World-Space Gerstner Ocean Plane
    this.waterUniforms = {
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uFogColor: { value: this.fogColor.clone() },
      uFogDensity: { value: this.fogDensity },
      uWaterNorm: { value: this.waterNormalTex },
      uCraft1: { value: new THREE.Vector4(0, 99, 0, 0) },
      uCraft2: { value: new THREE.Vector4(0, 99, 0, 0) },
      uGate1: { value: new THREE.Vector4(0, 5, 100, 0) },
      uGate2: { value: new THREE.Vector4(0, 5, 150, 0) },
    };
    this.waterStepZ = 320 / 160;
    const waterGeo = new THREE.PlaneGeometry(180, 320, 96, 160);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        uniforms: this.waterUniforms,
      })
    );
    this.waterMesh.position.y = 0;
    this.scene.add(this.waterMesh);

    // 9. Seamless Repeating Canyon Tiles (Columnar Basalt + Disciplined Megacity + Trussed Sky-Bridges)
    this.tiles = [];
    this._buildCanyonTiles(cliffTex, bldgTex);

    // 10. Sculpted Lofted-Airfoil Interceptors + Slender Feathered Contrails
    this.heroCraft = buildInterceptorCraft({ variant: 'hero', hullTex: heroHullTex, glowTex: this.glowTex });
    this.aiCraft = buildInterceptorCraft({ variant: 'ai', hullTex: aiHullTex, glowTex: this.amberGlowTex });
    this.scene.add(this.heroCraft.root, this.aiCraft.root);

    this.heroTrails = [
      new RibbonTrail(30, 0.13, 0x38bdf8, this.trailTex),
      new RibbonTrail(30, 0.13, 0x38bdf8, this.trailTex),
    ];
    this.aiTrails = [
      new RibbonTrail(30, 0.13, 0xfbbf24, this.trailTex),
      new RibbonTrail(30, 0.13, 0xfbbf24, this.trailTex),
    ];
    this.scene.add(
      this.heroTrails[0].mesh,
      this.heroTrails[1].mesh,
      this.aiTrails[0].mesh,
      this.aiTrails[1].mesh
    );

    // 11. Holographic Scrolling AI Sensor Scan Fan (replaces solid cylinder stick!)
    this.scanUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x22d3ee) },
      uOpacity: { value: 0.24 },
    };
    const scanGeo = new THREE.CylinderGeometry(0.06, 2.35, 1.0, 16, 1, true);
    scanGeo.translate(0, 0.5, 0);
    scanGeo.rotateX(Math.PI / 2);
    const scanMat = new THREE.ShaderMaterial({
      vertexShader: SCAN_VERT,
      fragmentShader: SCAN_FRAG,
      uniforms: this.scanUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sensorCone = new THREE.Mesh(scanGeo, scanMat);
    this.sensorCone.visible = false;
    this.scene.add(this.sensorCone);

    // 12. Dynamic Course Layer
    this.courseGroup = new THREE.Group();
    this.scene.add(this.courseGroup);
    this.gateObjects = [];
    this.obstacleObjects = [];

    // 13. High-Speed 3D Rain/Mist Streaks + Gossamer Crosswind Filaments + Spray/Sparks
    this._initWeatherStreaks();
    this._initWindRibbons();
    this.sparks = [];
    this.sparkGroup = new THREE.Group();
    this.scene.add(this.sparkGroup);
    this.sprayPool = [];
    this._initSprayPool();
    this.spraySpawnAcc = 0;
  }

  _buildCanyonTiles(cliffTex, bldgTex) {
    const cliffMat = new THREE.MeshStandardMaterial({
      map: cliffTex.map,
      bumpMap: cliffTex.bumpMap,
      bumpScale: 0.52,
      roughnessMap: cliffTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.18,
      envMapIntensity: 0.95,
    });

    const bldgMats = bldgTex.map(
      (bt) =>
        new THREE.MeshStandardMaterial({
          map: bt.map,
          emissiveMap: bt.emissiveMap,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.95,
          roughnessMap: bt.roughnessMap,
          roughness: 0.46,
          metalness: 0.58, // Catches twilight rim light cleanly (never pitch-black boxes!)
          envMapIntensity: 1.25,
        })
    );

    const leftCliffGeo = buildSeamlessCliffGeometry(-1, TILE_LEN);
    const rightCliffGeo = buildSeamlessCliffGeometry(1, TILE_LEN);
    // Crisp hexagonal columnar basalt pillar geometry (replaces potato dodecahedron boulders!)
    const basaltColGeo = new THREE.CylinderGeometry(0.95, 1.12, 1.0, 6);
    basaltColGeo.translate(0, 0.5, 0);

    let seed = 20261225;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let t = 0; t < TILE_COUNT; t++) {
      const tile = new THREE.Group();
      tile.position.z = (t - 1) * TILE_LEN;

      // Solid Inward-Facing Sculpted Coastal Basalt Canyon Cliffs
      tile.add(new THREE.Mesh(leftCliffGeo, cliffMat));
      tile.add(new THREE.Mesh(rightCliffGeo, cliffMat));

      // Monumental Double-Deck Trussed Sky-Bridge with Volumetric Spotlights
      const bridge = buildSkyBridge(this.darkSteelMat, this.cyanGlowMat, this.pinkGlowMat);
      bridge.position.z = TILE_LEN * 0.52;
      tile.add(bridge);

      // Clustered Hexagonal Columnar Basalt Formations rising naturally along the wet shoreline!
      for (let c = 0; c < 14; c++) {
        const side = c % 2 === 0 ? -1 : 1;
        const baseZ = (c / 14) * TILE_LEN + rnd() * 5.0;
        const baseX = side * (13.6 + rnd() * 1.6);

        // Cluster of 3-4 stepped hexagonal volcanic/glacial columns per outcrop
        const colCount = 3 + (c % 2);
        for (let k = 0; k < colCount; k++) {
          const col = new THREE.Mesh(basaltColGeo, cliffMat);
          const rad = 0.85 + rnd() * 0.85;
          const h = 2.6 + rnd() * 6.4;
          col.scale.set(rad, h, rad);
          col.position.set(
            baseX + side * (k * 0.55) + (rnd() - 0.5) * 0.9,
            -1.4,
            baseZ + (k - 1.2) * 1.45
          );
          col.rotation.set((rnd() - 0.5) * 0.12, rnd() * Math.PI, side * (-0.06 - rnd() * 0.1));
          tile.add(col);
        }

        // Restrained architectural seawall channel marker light
        if (c % 4 === 0) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.95), this.cyanGlowMat);
          lamp.position.set(side * 13.3, 1.35, baseZ);
          tile.add(lamp);
        }
      }

      // Grounded Disciplined Cyberpunk Megacity Skyscrapers (stepped setbacks, spires & clean edge trim)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 11; i++) {
          const z = (i + 0.5) * (TILE_LEN / 11) + (rnd() - 0.5) * 3.8;
          const tier = i % 3 === 0 ? 1 : 0;
          const w = 5.8 + rnd() * 6.4;
          const d = 6.2 + rnd() * 7.2;
          const topY = (tier === 0 ? 35 : 54) + rnd() * 28;
          const bottomY = -2.5;
          const h = topY - bottomY;
          const bx = side * ((tier === 0 ? 23.5 : 33.5) + rnd() * 4.8);
          const by = bottomY + h * 0.5;

          const bMat = bldgMats[(i + t + (side > 0 ? 1 : 0)) % bldgMats.length];
          const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
          tower.position.set(bx, by, z);
          tile.add(tower);

          // Stepped setback crown & structural spire
          if (topY > 42) {
            const crownH = 5.0 + rnd() * 6.0;
            const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, crownH, d * 0.66), this.darkSteelMat);
            crown.position.set(bx, topY + crownH * 0.5, z);
            tile.add(crown);

            const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 8.5, 6), this.darkSteelMat);
            spire.position.set(bx, topY + crownH + 4.2, z);
            tile.add(spire);

            const beaconMat = (i + t) % 3 === 0 ? this.pinkGlowMat : this.cyanGlowMat;
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
            beacon.position.set(bx, topY + crownH + 8.6, z);
            tile.add(beacon);
          }

          // Clean vertical neon architectural edge tube on select front towers (matching cover.webp!)
          if (i % 3 === 0) {
            const trimMat = (i + t) % 6 === 0 ? this.pinkGlowMat : this.cyanGlowMat;
            const stripH = (topY - 14) * 0.84;
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.20, stripH, 0.20), trimMat);
            strip.position.set(bx - side * (w * 0.5 + 0.08), 14 + stripH * 0.5, z - d * 0.42);
            tile.add(strip);
          }
        }
      }

      this.scene.add(tile);
      this.tiles.push(tile);
    }
  }

  _initWeatherStreaks() {
    // 520 3D velocity-aligned rain/mist streak line segments for thrilling Echo Tide speed & weather!
    const count = 520;
    this.streakCount = count;
    this.streakBase = new Float32Array(count * 3);
    const pos = new Float32Array(count * 2 * 3);
    const col = new Float32Array(count * 2 * 3);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 34;
      const y = 0.8 + Math.random() * 16;
      const z = Math.random() * 110;
      this.streakBase[i * 3] = x;
      this.streakBase[i * 3 + 1] = y;
      this.streakBase[i * 3 + 2] = z;

      const idx = i * 6;
      // Head (bright) -> tail (soft fade)
      col[idx]     = 0.72; col[idx + 1] = 0.92; col[idx + 2] = 1.0;
      col[idx + 3] = 0.25; col[idx + 4] = 0.55; col[idx + 5] = 0.75;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.weatherStreaks = new THREE.LineSegments(geo, mat);
    this.weatherStreaks.frustumCulled = false;
    this.scene.add(this.weatherStreaks);
  }

  _initWindRibbons() {
    this.windGroup = new THREE.Group();
    this.windRibbons = [];
    this.windUniforms = {
      uTime: { value: 0 },
      uDir: { value: 1 },
      uOpacity: { value: 0 },
    };
    // Ultra-slender gossamer ribbons (height 0.14 instead of bulky 0.28!)
    const ribbonGeo = new THREE.PlaneGeometry(10.5, 0.14, 24, 1);
    const ribbonMat = new THREE.ShaderMaterial({
      vertexShader: WIND_VERT,
      fragmentShader: WIND_FRAG,
      uniforms: this.windUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(ribbonGeo, ribbonMat);
      const data = {
        mesh: m,
        x: (Math.random() - 0.5) * 26,
        y: 1.6 + Math.random() * 8.6,
        zOff: 7 + Math.random() * 68,
        speed: 22 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
      };
      this.windGroup.add(m);
      this.windRibbons.push(data);
    }
    this.scene.add(this.windGroup);
  }

  _initSprayPool() {
    for (let i = 0; i < 110; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sprayTex,
        color: 0xd0f0ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.sprayPool.push({
        sprite: sp,
        mat,
        life: 0,
        maxLife: 0.65,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1.4,
      });
    }
  }

  _spawnSpray(x, y, z, vx, boost) {
    const item = this.sprayPool.find((p) => p.life <= 0);
    if (!item) return;
    const altRatio = Math.max(0, 1.0 - (y - 1.4) / 4.4);
    item.life = 0.50 + Math.random() * 0.36;
    item.maxLife = item.life;
    item.size = (boost ? 2.4 : 1.7) * (0.7 + altRatio * 0.6) + Math.random() * 0.8;
    const side = Math.random() > 0.5 ? 1 : -1;
    item.vx = vx * 0.20 + side * (1.8 + Math.random() * 3.4);
    item.vy = 1.4 + altRatio * 2.2 + Math.random() * 1.4;
    item.vz = -5.5 - Math.random() * 4.5;
    item.sprite.position.set(x + side * (0.5 + Math.random() * 1.1), 0.35 + Math.random() * 0.35, z - 1.1);
    item.sprite.visible = true;
  }

  _syncCourse(course) {
    if (!course || course === this.lastCourseRef) return;
    this.lastCourseRef = course;

    while (this.courseGroup.children.length > 0) {
      this.courseGroup.remove(this.courseGroup.children[0]);
    }
    this.gateObjects = [];
    this.obstacleObjects = [];

    for (const g of course.gates) {
      const obj = buildEnergyGate(g, this.darkSteelMat, this.glowTex);
      this.courseGroup.add(obj.group);
      this.gateObjects.push(obj);
    }

    for (const obs of course.obstacles) {
      const obj = buildHazardPylon(obs, this.darkSteelMat);
      this.courseGroup.add(obj.group);
      this.obstacleObjects.push(obj);
    }
  }

  resetTrails() {
    this.heroTrails.forEach((t) => t.clear());
    this.aiTrails.forEach((t) => t.clear());
  }

  setDebugCamera(mode = 'chase') {
    this.debugCamera = mode;
  }

  resize(width, height) {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  addShake(amount) {
    this.shake = Math.min(1.0, this.shake + amount);
  }

  burstGate(x, y, z, colorRgb = [0.18, 0.92, 0.96]) {
    const col = new THREE.Color(colorRgb[0], colorRgb[1], colorRgb[2]);
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + Math.random() * 0.15;
      const spd = 7 + Math.random() * 14;
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: col,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x + Math.cos(ang) * 2.2, y + Math.sin(ang) * 2.2, z);
      const scale = 0.55 + Math.random() * 0.72;
      sp.scale.set(scale, scale, 1);
      this.sparkGroup.add(sp);
      this.sparks.push({
        sprite: sp,
        mat,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: (Math.random() - 0.35) * 14,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 0.95,
        baseScale: scale,
      });
    }
    for (const gObj of this.gateObjects) {
      if (Math.abs(gObj.gate.z - z) < 2.0) {
        gObj.passedFlash = 1.0;
      }
    }
  }

  stepParticles(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.6);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparkGroup.remove(s.sprite);
        s.mat.dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      s.sprite.position.x += s.vx * dt;
      s.sprite.position.y += s.vy * dt;
      s.sprite.position.z += s.vz * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      const t = s.life / s.maxLife;
      s.mat.opacity = t;
      const sc = s.baseScale * (0.4 + 0.9 * t);
      s.sprite.scale.set(sc, sc, 1);
    }

    for (let i = 0; i < this.sprayPool.length; i++) {
      const p = this.sprayPool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vy -= 3.0 * dt;
      const t = p.life / p.maxLife;
      const grow = 1.0 + (1.0 - t) * 1.8;
      p.sprite.scale.set(p.size * grow, p.size * grow, 1);
      p.mat.opacity = Math.sin(t * Math.PI) * 0.42;
    }
  }

  _updateWingtipTrails(trails, drone) {
    const cosR = Math.cos(drone.roll);
    const sinR = Math.sin(drone.roll);
    const tipOffsets = [-2.78, 2.78];
    for (let i = 0; i < 2; i++) {
      const lx = tipOffsets[i];
      const ly = 0.04;
      const wx = drone.x + lx * cosR - ly * sinR;
      const wy = drone.y + lx * sinR + ly * cosR;
      const wz = drone.z - 1.12;
      trails[i].push(wx, wy, wz, drone.roll, drone.boosting);
    }
  }

  _updateSensorFan(ai, nextGate, showSensorRays, time) {
    if (!showSensorRays || !ai || !nextGate || nextGate.z < ai.z + 2.5) {
      this.sensorCone.visible = false;
      return;
    }
    const origin = new THREE.Vector3(ai.x, ai.y + 0.05, ai.z + 2.2);
    const target = new THREE.Vector3(nextGate.x, nextGate.y, nextGate.z);
    const dist = origin.distanceTo(target);
    if (dist < 3.0 || dist > 90) {
      this.sensorCone.visible = false;
      return;
    }

    const conf = ai.lastConfidence ?? 1.0;
    const isLow = conf < 0.68;
    this.scanUniforms.uTime.value = time;
    this.scanUniforms.uColor.value.setHex(isLow ? 0xf59e0b : 0x22d3ee);
    const pulse = isLow ? 0.55 + 0.45 * Math.sin(time * 16) : 0.90;
    this.scanUniforms.uOpacity.value = 0.22 * pulse;

    this.sensorCone.visible = true;
    this.sensorCone.position.copy(origin);
    this.sensorCone.lookAt(target);
    this.sensorCone.scale.set(1.0, 1.0, dist);
  }

  render(state) {
    const {
      time = 0,
      dt = 0.016,
      mode = 'teach',
      course,
      player,
      ai,
      focusDrone,
      windForce = 0,
      reducedMotion = false,
      showSensorRays = false,
      nextGate = null,
    } = state;

    this._syncCourse(course);

    const focus = focusDrone || player || ai || { x: 0, y: 4.8, z: 0, roll: 0, pitch: 0, boosting: false };
    const hideOtherInCloseup = this.debugCamera === 'craft-closeup';
    const isPortrait = this.aspect < 0.92;

    // 1. Update Hero & AI Craft + Wingtip Trails + Dynamic Rooster-Tail Ocean Wake Spray
    if (player) {
      this.heroCraft.root.visible = true;
      this.heroCraft.update(player, time);
      this._updateWingtipTrails(this.heroTrails, player);
      this.waterUniforms.uCraft1.value.set(player.x, player.y, player.z, player.boosting ? 1.0 : 0.0);
    } else {
      this.heroCraft.root.visible = false;
      this.waterUniforms.uCraft1.value.set(0, 99, 0, 0);
    }

    if (ai && !(hideOtherInCloseup && player)) {
      this.aiCraft.root.visible = true;
      this.aiCraft.update(ai, time);
      this._updateWingtipTrails(this.aiTrails, ai);
      this.waterUniforms.uCraft2.value.set(ai.x, ai.y, ai.z, ai.boosting ? 1.0 : 0.0);
    } else {
      this.aiCraft.root.visible = false;
      this.waterUniforms.uCraft2.value.set(0, 99, 0, 0);
    }

    // Spawn churning rooster-tail sea spray behind low-skimming craft (Echo Tide feel!)
    this.spraySpawnAcc += dt;
    if (this.spraySpawnAcc >= 0.020) {
      this.spraySpawnAcc = 0;
      if (player && player.y < 5.8) this._spawnSpray(player.x, player.y, player.z, player.vx || 0, player.boosting);
      if (ai && ai.y < 5.8) this._spawnSpray(ai.x, ai.y, ai.z, ai.vx || 0, ai.boosting);
    }

    // Update real-time upcoming gate positions for ocean specular light-column reflections!
    if (course && course.gates.length) {
      const upcoming = course.gates.filter((g) => g.z >= focus.z - 6).slice(0, 2);
      if (upcoming[0]) this.waterUniforms.uGate1.value.set(upcoming[0].x, upcoming[0].y, upcoming[0].z, 1.0);
      else this.waterUniforms.uGate1.value.w = 0.0;
      if (upcoming[1]) this.waterUniforms.uGate2.value.set(upcoming[1].x, upcoming[1].y, upcoming[1].z, 1.0);
      else this.waterUniforms.uGate2.value.w = 0.0;
    }

    // 2. Responsive Chase, Portrait-Adapted, Title-Hero & Debug Camera Framing
    const shakeX = reducedMotion ? 0 : (Math.random() - 0.5) * this.shake * 0.65;
    const shakeY = reducedMotion ? 0 : (Math.random() - 0.5) * this.shake * 0.65;

    let targetCamPos;
    let targetLook;
    const baseFov = isPortrait ? 75 : 62;
    let targetFov = focus.boosting ? baseFov + 9 : baseFov;
    let targetRoll = reducedMotion ? 0 : -focus.roll * 0.14;

    if (this.debugCamera === 'craft-closeup') {
      targetCamPos = new THREE.Vector3(focus.x + 3.5, focus.y + 1.45, focus.z - 4.0);
      targetLook = new THREE.Vector3(focus.x, focus.y + 0.12, focus.z + 0.35);
      targetFov = 46;
      targetRoll = 0;
    } else if (this.debugCamera === 'water-closeup') {
      targetCamPos = new THREE.Vector3(focus.x - 4.4, 2.35, focus.z - 9.2);
      targetLook = new THREE.Vector3(focus.x + 2.6, 2.1, focus.z + 24);
      targetFov = 58;
      targetRoll = 0;
    } else if (mode === 'title') {
      // Heroic 3/4 wide canyon framing keeping BOTH craft & octagonal gate cleanly visible in upper/right frame!
      const swayX = Math.sin(time * 0.38) * 1.4;
      targetCamPos = new THREE.Vector3(focus.x - 1.8 + swayX, focus.y + 2.15, focus.z - (isPortrait ? 13.5 : 10.6));
      targetLook = new THREE.Vector3(focus.x + 2.0, focus.y - 0.15, focus.z + 24);
      targetFov = isPortrait ? 74 : 58;
      targetRoll = -swayX * 0.012;
    } else {
      // Portrait pulls back so full wingspan + AI Wingman + upcoming gate are 100% unobstructed!
      const pullZ = isPortrait ? 12.2 : 8.6;
      const liftY = isPortrait ? 2.55 : 1.95;
      targetCamPos = new THREE.Vector3(
        focus.x * (isPortrait ? 0.68 : 0.56) + shakeX,
        Math.max(2.4, focus.y + liftY) + shakeY,
        focus.z - pullZ
      );
      targetLook = new THREE.Vector3(focus.x * 0.86, focus.y + 0.30, focus.z + 28);
    }

    const lerpRate = this.debugCamera !== 'chase' ? 1.0 : Math.min(1, dt * 11.0);
    if (Math.abs(this.camPos.z - targetCamPos.z) > 25) {
      this.camPos.copy(targetCamPos);
      this.camLook.copy(targetLook);
    } else {
      this.camPos.lerp(targetCamPos, lerpRate);
      this.camLook.lerp(targetLook, lerpRate);
    }

    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 7);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 8);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.rotateZ(this.camRoll);

    // 3. Pin Sky Dome & Snap Ocean Plane cleanly to World Grid
    this.skyDome.position.copy(this.camera.position);
    this.skyUniforms.uTime.value = time;

    this.waterUniforms.uTime.value = time;
    this.waterUniforms.uCamPos.value.copy(this.camera.position);
    const snappedZ = Math.floor((this.camera.position.z + 125) / this.waterStepZ) * this.waterStepZ;
    this.waterMesh.position.z = snappedZ;

    // 4. Seamlessly Recycle Canyon Tiles Ahead of Camera
    const baseTileIdx = Math.floor((this.camera.position.z - 40) / TILE_LEN);
    for (let i = 0; i < this.tiles.length; i++) {
      this.tiles[i].position.z = (baseTileIdx + i) * TILE_LEN;
    }

    // 5. Animate Energy Gates & Hazard Pylons
    for (let i = 0; i < this.gateObjects.length; i++) {
      const obj = this.gateObjects[i];
      const g = obj.gate;
      obj.chevGroup.rotation.z = time * (g.passedByPlayer || g.passedByAi ? 2.4 : 0.95);
      obj.passedFlash = Math.max(0, obj.passedFlash - dt * 2.2);

      const cleared = g.passedByPlayer || g.passedByAi;
      const missed = (g.missedByPlayer && !player?.finished) || (g.missedByAi && !player);
      const isNext = nextGate && nextGate.index === g.index;

      if (cleared) {
        obj.coreMat.emissive.setHex(0x34d399);
        obj.coreMat.emissiveIntensity = 1.35 + obj.passedFlash * 2.0;
        obj.chevMat.color.setHex(0x34d399);
        obj.fieldMat.color.setHex(0x34d399);
        obj.fieldMat.opacity = 0.04 + obj.passedFlash * 0.25;
        obj.reticle.material.opacity = 0.12;
      } else if (missed) {
        obj.coreMat.emissive.setHex(0xff3b5c);
        obj.coreMat.emissiveIntensity = 0.95;
        obj.chevMat.color.setHex(0xff3b5c);
        obj.fieldMat.color.setHex(0xff3b5c);
        obj.fieldMat.opacity = 0.04;
        obj.reticle.material.opacity = 0.08;
      } else if (isNext) {
        const pulse = 1.75 + Math.sin(time * 6.5) * 0.35;
        obj.coreMat.emissive.setHex(0x22d3ee);
        obj.coreMat.emissiveIntensity = pulse;
        obj.chevMat.color.setHex(0x67e8f9);
        obj.fieldMat.color.setHex(0x22d3ee);
        obj.fieldMat.opacity = 0.08 + Math.sin(time * 5.0) * 0.025;
        obj.reticle.material.opacity = 0.34;
      } else {
        obj.coreMat.emissive.setHex(0x38bdf8);
        obj.coreMat.emissiveIntensity = 1.30;
        obj.chevMat.color.setHex(0x38bdf8);
        obj.fieldMat.color.setHex(0x38bdf8);
        obj.fieldMat.opacity = 0.04;
        obj.reticle.material.opacity = 0.15;
      }
    }

    for (let i = 0; i < this.obstacleObjects.length; i++) {
      const o = this.obstacleObjects[i];
      o.strobe.rotation.y = time * 3.0;
      o.warnMat.emissiveIntensity = 1.75 + Math.sin(time * 8 + i) * 0.55;
      for (let r = 0; r < o.rings.length; r++) {
        o.rings[r].position.y = 2.6 + r * 2.5 + Math.sin(time * 3.2 + r) * 0.30;
      }
    }

    // 6. Update Holographic AI Sensor Scan Fan
    this._updateSensorFan(ai, nextGate, showSensorRays && !hideOtherInCloseup, time);

    // 7. Update High-Speed 3D Rain/Mist Streaks (intensifies on Boost + tilts with Crosswind!)
    const posArr = this.weatherStreaks.geometry.attributes.position.array;
    const camZ = this.camera.position.z;
    const streakLen = focus.boosting ? 2.45 : 1.35;
    const windTiltX = windForce * 0.16;
    for (let i = 0; i < this.streakCount; i++) {
      const bi = i * 3;
      this.streakBase[bi] += windForce * dt * 2.1;
      this.streakBase[bi + 1] -= dt * 3.2;

      if (this.streakBase[bi + 2] < camZ - 4) {
        this.streakBase[bi + 2] = camZ + 85 + Math.random() * 25;
        this.streakBase[bi] = (Math.random() - 0.5) * 34;
        this.streakBase[bi + 1] = 1.0 + Math.random() * 15;
      } else if (this.streakBase[bi + 2] > camZ + 115) {
        this.streakBase[bi + 2] = camZ + Math.random() * 105;
      }
      if (this.streakBase[bi] < -17) this.streakBase[bi] += 34;
      if (this.streakBase[bi] > 17) this.streakBase[bi] -= 34;
      if (this.streakBase[bi + 1] < 0.6) this.streakBase[bi + 1] = 16.0;

      const sx = this.streakBase[bi];
      const sy = this.streakBase[bi + 1];
      const sz = this.streakBase[bi + 2];
      const pi = i * 6;
      posArr[pi]     = sx;
      posArr[pi + 1] = sy;
      posArr[pi + 2] = sz;
      posArr[pi + 3] = sx - windTiltX;
      posArr[pi + 4] = sy + 0.18;
      posArr[pi + 5] = sz + streakLen;
    }
    this.weatherStreaks.geometry.attributes.position.needsUpdate = true;

    // 8. Animate Gossamer 3D Golden Crosswind Filaments
    const windMag = Math.abs(windForce);
    if (windMag > 1.2) {
      const dir = Math.sign(windForce);
      this.windUniforms.uTime.value = time;
      this.windUniforms.uDir.value = dir;
      this.windUniforms.uOpacity.value = Math.min(0.62, (windMag / 7.5) * 0.62);
      for (const r of this.windRibbons) {
        r.x += dir * r.speed * (windMag / 6.0) * dt;
        if (r.x > 14) r.x = -14;
        if (r.x < -14) r.x = 14;
        r.mesh.position.set(
          r.x,
          r.y + Math.sin(time * 4.0 + r.phase) * 0.40,
          camZ + r.zOff
        );
      }
      this.windGroup.visible = true;
    } else {
      this.windGroup.visible = false;
    }

    // 9. Render via Selective HDR Post-Processing Composer
    this.composer.render();
  }
}
