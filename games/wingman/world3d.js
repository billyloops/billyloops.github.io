/**
 * Wingman AI — AAA v4 Three.js PBR Engine
 *
 * v4 Leap Upgrades:
 * - True Infinite Sweeping 3D S-Bend Curved Canyon (periodic 240m S-curve seamlessly aligning
 *   basalt cliffs, ocean shoreline, real-time mirror reflections, gates, pylons, bridges,
 *   sea-cave arches, cyber-traffic, both jets, and banking chase camera!)
 * - 4 Iconic Varied Cyberpunk Skyscraper Archetypes (Tapered Blade-Runner Pyramid Spires,
 *   Curved Cylindrical Glass Atrium Towers, Cantilevered Arcologies, Twin-Blade Monoliths)
 * - Sweeping Volumetric Canyon Searchlights + Drifting High-Altitude Twilight Clouds
 * - Real-Time Soft Directional Shadows (PCFSoftShadowMap tracking player frustum)
 * - Real-Time Planar Mirror Ocean Reflections + Boost Speed-Lines + Gate Shockwaves
 */
import * as THREE from 'three';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './vendor/postprocessing/ShaderPass.js';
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
  createHoloBillboardTexture,
} from './textures.js';
import { buildInterceptorCraft, RibbonTrail } from './craft.js';

const TILE_LEN = 120;
const TILE_COUNT = 4; // 2 even + 2 odd tiles = 480m seamless S-curve span
const CURVE_PERIOD = TILE_LEN * 2; // 240.0m exact periodic S-curve cycle!
const CURVE_K = (Math.PI * 2) / CURVE_PERIOD; // 0.02617993878
const CURVE_AMP = 14.5;

/** Exact periodic S-bend canyon centerline X offset at world Z. */
export function bendX(z) {
  return Math.sin(z * CURVE_K) * CURVE_AMP;
}

/** Exact tangent heading angle (radians around +Y) of the canyon centerline at world Z. */
export function bendYaw(z) {
  return Math.atan(Math.cos(z * CURVE_K) * CURVE_AMP * CURVE_K);
}

/* ---------------- Post-Processing Overdrive Speed-Lines, Twilight Scatter & Bullet-Time X-Ray ---------------- */
const BOOST_VFX_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uImpact: { value: 0 },
    uXray: { value: 0 },
  },
  vertexShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBoost;
    uniform float uImpact;
    uniform float uXray;
    varying vec2 vUv;

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      return fract(p * (p + p));
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = centered / max(dist, 0.0001);

      float caStrength = (uBoost * 0.0044 + uImpact * 0.0052 + uXray * 0.0022) * smoothstep(0.16, 0.72, dist);
      float r = texture2D(tDiffuse, clamp(vUv + dir * caStrength, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - dir * caStrength, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // Subtle horizon god-ray atmospheric scatter
      vec2 horizonCenter = vec2(0.5, 0.54);
      float hDist = length((vUv - horizonCenter) * vec2(0.85, 1.35));
      col += vec3(0.035, 0.085, 0.145) * exp(-hDist * 3.6) * (0.35 + uBoost * 0.25);

      if (uBoost > 0.02) {
        float ang = atan(centered.y, centered.x);
        float sector = floor(ang * 28.0);
        float rnd = hash11(sector + floor(uTime * 18.0) * 0.17);
        float streak = smoothstep(0.76, 0.98, rnd) * smoothstep(0.32, 0.68, dist);
        float pulse = 0.5 + 0.5 * sin(dist * 26.0 - uTime * 34.0 + rnd * 12.0);
        col += vec3(0.28, 0.85, 1.0) * streak * pulse * uBoost * 0.34;
      }

      if (uImpact > 0.02) {
        col += vec3(0.18, 0.82, 0.96) * smoothstep(0.28, 0.78, dist) * uImpact * 0.20;
      }

      // Bullet-Time Neural X-Ray tactical cobalt focus & holographic telemetry grid pulse
      if (uXray > 0.01) {
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        // Keep bright cyan/amber/emerald neural splines & gates vivid while cooling peripheral canyon rock
        float brightMask = smoothstep(0.32, 0.78, max(max(col.r, col.g), col.b));
        vec3 tacticalBase = mix(vec3(luma * 0.42, luma * 0.72, luma * 1.15) + vec3(0.01, 0.035, 0.085), col * 1.12, brightMask);
        col = mix(col, tacticalBase, uXray * 0.74);

        // Subtle holographic HUD scanlines & edge telemetry frame
        float scan = 0.5 + 0.5 * sin(vUv.y * 420.0 - uTime * 9.0);
        float sweep = exp(-pow((fract(vUv.y - uTime * 0.22) - 0.5) * 9.0, 2.0));
        float edgeHud = smoothstep(0.36, 0.78, dist);
        col += vec3(0.06, 0.42, 0.58) * (scan * 0.035 + sweep * 0.055) * uXray;
        col += vec3(0.08, 0.58, 0.78) * edgeHud * 0.09 * uXray;
      }

      float vig = 1.0 - smoothstep(0.48, 0.96, dist) * (0.24 + uXray * 0.12);
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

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

  vec3 zenith  = vec3(0.004, 0.009, 0.032);
  vec3 midSky  = vec3(0.016, 0.042, 0.118);
  vec3 horizon = vec3(0.068, 0.145, 0.245);
  vec3 below   = vec3(0.008, 0.018, 0.045);

  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.24, max(0.0, h)));
  col = mix(col, zenith, smoothstep(0.20, 0.78, max(0.0, h)));
  if (h < 0.0) {
    col = mix(horizon * 0.55, below, smoothstep(0.0, -0.18, h));
  }

  vec3 sunDir = normalize(vec3(0.02, 0.065, 0.997));
  float sunDot = max(dot(d, sunDir), 0.0);
  col += vec3(0.24, 0.095, 0.22) * pow(sunDot, 4.0) * 0.65;
  col += vec3(0.32, 0.20, 0.26) * pow(sunDot, 16.0) * 0.45;
  col += vec3(0.14, 0.36, 0.48) * pow(sunDot, 9.0) * 0.35;

  if (h > 0.04) {
    float az = atan(d.x, d.z);
    float waveA = sin(az * 5.5 + uTime * 0.22 + fbm(vec2(az * 2.5, uTime * 0.05)) * 3.8);
    float bandA = exp(-pow((h - 0.21 - waveA * 0.048) * 11.5, 2.0));
    float raysA = smoothstep(0.22, 0.88, fbm(vec2(az * 14.0 + uTime * 0.14, h * 3.2 - uTime * 0.08)));

    float waveB = cos(az * 4.2 - uTime * 0.16 + fbm(vec2(az * 2.1 + 3.1, uTime * 0.04)) * 3.2);
    float bandB = exp(-pow((h - 0.32 - waveB * 0.055) * 10.0, 2.0));
    float raysB = smoothstep(0.28, 0.90, fbm(vec2(az * 11.0 - uTime * 0.11, h * 2.8)));

    vec3 emerald = vec3(0.035, 0.48, 0.42);
    vec3 cyanAu  = vec3(0.055, 0.38, 0.62);
    vec3 violet  = vec3(0.34, 0.085, 0.52);

    vec3 colA = mix(emerald, cyanAu, smoothstep(0.14, 0.26, h));
    vec3 colB = mix(cyanAu, violet, smoothstep(0.24, 0.42, h));

    float corrBoost = 0.55 + 0.65 * pow(max(d.z, 0.0), 1.5);
    col += colA * bandA * (0.35 + raysA * 0.85) * 0.95 * corrBoost;
    col += colB * bandB * (0.30 + raysB * 0.85) * 0.78 * corrBoost;

    vec2 cloudUv = vec2(d.x / (h + 0.25) * 1.1, d.z / (h + 0.25) * 0.62 - uTime * 0.018);
    float cl = fbm(cloudUv * 1.8);
    float clMask = smoothstep(0.50, 0.82, cl) * smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.20, 0.44, h));
    vec3 cloudCol = vec3(0.055, 0.105, 0.195) + vec3(0.16, 0.07, 0.18) * pow(sunDot, 2.5);
    col = mix(col, cloudCol, clMask * 0.44);
  }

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

/* ---------------- Curved-Channel Real-Time Planar-Mirror + Gerstner Ocean ---------------- */
const WATER_VERT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform mat4 uReflectMatrix;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;
varying vec4 vReflectCoord;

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

  // Follow exact S-bend canyon centerline!
  float centerX = sin(wp.z * 0.026179939) * 14.5;
  float localX = wp.x - centerX;
  float channelMask = 0.78 + 0.38 * (1.0 - smoothstep(4.0, 15.0, abs(localX)));
  wp.y += h * channelMask;

  vWorldPos = wp.xyz;
  vNormal = normalize(vec3(-grad.x * channelMask * 1.7, 1.0, -grad.y * channelMask * 1.7));
  vWaveCrest = h * channelMask;
  vReflectCoord = uReflectMatrix * vec4(wp.x, 0.0, wp.z, 1.0);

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
uniform sampler2D uReflectMap;
uniform vec4 uCraft1;
uniform vec4 uCraft2;
uniform vec4 uGate1;
uniform vec4 uGate2;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;
varying vec4 vReflectCoord;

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

  mat2 rot1 = mat2(0.80, -0.60, 0.60, 0.80);
  mat2 rot2 = mat2(0.62, 0.78, -0.78, 0.62);
  vec2 uv1 = vWorldPos.xz * 0.068 + vec2(uTime * 0.026, uTime * 0.044);
  vec2 uv2 = (rot1 * vWorldPos.xz) * 0.145 - vec2(uTime * 0.042, uTime * 0.022);
  vec2 uv3 = (rot2 * vWorldPos.xz) * 0.310 + vec2(-uTime * 0.052, uTime * 0.058);

  vec3 n1 = texture2D(uWaterNorm, uv1).rgb * 2.0 - 1.0;
  vec3 n2 = texture2D(uWaterNorm, uv2).rgb * 2.0 - 1.0;
  vec3 n3 = texture2D(uWaterNorm, uv3).rgb * 2.0 - 1.0;

  vec2 g2 = mat2(0.80, 0.60, -0.60, 0.80) * n2.xy;
  vec2 g3 = mat2(0.62, -0.78, 0.78, 0.62) * n3.xy;

  vec3 detailN = vec3(
    n1.x * 0.42 + g2.x * 0.30 + g3.x * 0.16,
    0.0,
    n1.y * 0.42 + g2.y * 0.30 + g3.y * 0.16
  );
  vec3 N = normalize(vNormal + detailN);

  float NdotV = max(dot(N, V), 0.0);
  float fresnel = 0.06 + 0.90 * pow(1.0 - NdotV, 3.6);

  vec3 deepTrough = vec3(0.003, 0.014, 0.048);
  vec3 crestTeal  = vec3(0.010, 0.125, 0.235);
  float sss = smoothstep(-0.14, 0.48, vWaveCrest + n1.x * 0.16);
  vec3 waterBody = mix(deepTrough, crestTeal, sss);

  // REAL-TIME PLANAR MIRROR REFLECTION
  vec2 projUv = vReflectCoord.xy / max(vReflectCoord.w, 0.0001);
  vec2 waveDistort = vec2(detailN.x * 0.048 + vNormal.x * 0.032, detailN.z * 0.064 + vNormal.z * 0.042);
  vec2 reflUv = clamp(projUv + waveDistort, vec2(0.005), vec2(0.995));
  vec3 liveRefl = texture2D(uReflectMap, reflUv).rgb * vec3(0.82, 0.96, 1.08) * 1.15;

  vec3 col = mix(waterBody, liveRefl, clamp(fresnel * 0.84, 0.0, 0.88));

  vec3 sunDir = normalize(vec3(0.02, 0.18, 0.98));
  vec3 H = normalize(sunDir + V);
  col += vec3(0.08, 0.22, 0.36) * pow(max(dot(N, H), 0.0), 72.0) * 0.45;
  col += vec3(0.68, 0.84, 0.96) * pow(max(dot(N, H), 0.0), 420.0) * 1.05;

  for (int g = 0; g < 2; g++) {
    vec4 gate = (g == 0) ? uGate1 : uGate2;
    if (gate.w > 0.5) {
      vec3 toGate = gate.xyz - vWorldPos;
      float gDist = length(toGate);
      if (gDist < 65.0) {
        vec3 L = toGate / max(gDist, 0.001);
        vec3 Hg = normalize(L + V);
        float gSpec = pow(max(dot(N, Hg), 0.0), 56.0);
        float atten = 1.0 / (1.0 + gDist * gDist * 0.003);
        col += vec3(0.05, 0.45, 0.62) * gSpec * atten * 0.78;
      }
    }
  }

  // Curved-shoreline lacy seafoam aligned precisely with S-bend canyon walls!
  float centerX = sin(vWorldPos.z * 0.026179939) * 14.5;
  float localX = vWorldPos.x - centerX;
  float fineNoise = noise(vWorldPos.xz * 4.8 + n2.xy * 2.2 + vec2(uTime * 0.4, -uTime * 0.7));
  float microNoise = noise(vWorldPos.xz * 12.5 + n3.xy * 1.5 - uTime * 1.1);
  float frothLace = smoothstep(0.48, 0.85, fineNoise * 0.65 + microNoise * 0.45);

  float crestMask = smoothstep(0.30, 0.64, vWaveCrest + n1.x * 0.18);
  float crestFoam = crestMask * frothLace;

  float shoreDist = smoothstep(11.8, 13.9, abs(localX) + n1.x * 1.2);
  float shoreWave = sin(vWorldPos.z * 0.55 + uTime * 2.6) * 0.16;
  float shoreFoam = shoreDist * smoothstep(0.26, 0.72, fineNoise + microNoise * 0.30 + shoreWave);

  float totalFoam = clamp(crestFoam * 0.52 + shoreFoam * 0.78, 0.0, 0.86);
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
      float troughWash = exp(-pow(rel.x / max(0.5, spread * 0.48), 2.0))
                       * smoothstep(0.2, 1.4, behind)
                       * (1.0 - smoothstep(4.0, 16.0, behind));
      col *= (1.0 - troughWash * altFactor * 0.28);

      float downwash = exp(-dot(rel, rel) / 5.5);
      vec3 glowTint = (i == 0) ? vec3(0.05, 0.42, 0.62) : vec3(0.54, 0.30, 0.05);
      col += glowTint * downwash * altFactor * (0.42 + cr.w * 0.42);
      col = mix(col, vec3(0.62, 0.84, 0.96), clamp((vArms * 0.82 + downwash * 0.20) * altFactor * (0.35 + frothLace * 0.85), 0.0, 0.76));
    }
  }

  float dist = length(uCamPos - vWorldPos);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
  col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------------- Gossamer Crosswind Filament & AI Sensor Scan Shaders ---------------- */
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
  float across = pow(sin(vUv.y * 3.14159265), 2.8);
  float streak = 0.45 + 0.55 * sin(vUv.x * 26.0 - uTime * 22.0 * uDir);
  float alpha = pow(along, 1.5) * across * streak * uOpacity;
  vec3 col = mix(vec3(0.96, 0.46, 0.08), vec3(1.0, 0.88, 0.52), across);
  gl_FragColor = vec4(col, alpha);
}
`;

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
  float fadeEnds = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float scanLines = 0.55 + 0.45 * sin(vUv.y * 42.0 - uTime * 16.0);
  float edgeSoft = pow(sin(vUv.x * 3.14159265), 1.6);
  float alpha = fadeEnds * scanLines * edgeSoft * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`;

/* ---------------- Curved S-Bend Seamless Faceted Basalt Canyon Cliff Geometry ---------------- */
function buildCurvedCliffGeometry(side, zBaseOffset = 0, cliffLen = TILE_LEN) {
  const segZ = 42;
  const segH = 12;
  const positions = [];
  const uvs = [];
  const indices = [];
  const k = (Math.PI * 2) / cliffLen;
  const phase = side > 0 ? 1.7 : 0.0;

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const z = vz * cliffLen;
    const cx = bendX(z + zBaseOffset);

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

      positions.push(cx + side * xOff, y, z);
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

/* ---------------- Iconic Varied Neo-Tokyo / Blade Runner Skyscraper Builder ---------------- */
function buildIconicTower(archetype, w, d, topY, side, bMat, darkSteelMat, cyanGlowMat, pinkGlowMat, rnd) {
  const g = new THREE.Group();
  const bottomY = -2.5;
  const h = topY - bottomY;
  const cy = bottomY + h * 0.5;

  if (archetype === 0) {
    // Archetype 1: Tapered Blade-Runner Pyramid Mega-Spire!
    const pyr = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.74, h, 4), bMat);
    pyr.position.y = cy;
    pyr.rotation.y = Math.PI / 4;
    g.add(pyr);

    // Twin glowing summit antennas
    for (const sx of [-w * 0.16, w * 0.16]) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.18, 9.0, 6), darkSteelMat);
      sp.position.set(sx, topY + 4.5, 0);
      g.add(sp);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), pinkGlowMat);
    beacon.position.set(0, topY + 9.2, 0);
    g.add(beacon);
  } else if (archetype === 1) {
    // Archetype 2: Sleek Curved Cylindrical Glass Atrium Tower with Glowing Halo Rings!
    const rad = Math.min(w, d) * 0.52;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad, h, 14), bMat);
    cyl.position.y = cy;
    g.add(cyl);

    for (const ry of [topY * 0.62, topY - 1.2]) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.94, 0.16, 8, 22), cyanGlowMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = ry;
      g.add(halo);
    }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.45, rad * 0.78, 5.5, 12), darkSteelMat);
    crown.position.y = topY + 2.7;
    g.add(crown);
  } else if (archetype === 2) {
    // Archetype 3: Twin-Blade Split Monolith bridged at summit by a glowing skyway!
    const bladeW = w * 0.38;
    const gap = w * 0.28;
    for (const bz of [-gap, gap]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, h, bladeW), bMat);
      blade.position.set(0, cy, bz);
      g.add(blade);
    }
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.2, gap * 2.2), darkSteelMat);
    bridgeDeck.position.y = topY - 4.5;
    g.add(bridgeDeck);
    const skyLight = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.28, gap * 1.9), cyanGlowMat);
    skyLight.position.y = topY - 5.6;
    g.add(skyLight);
  } else {
    // Archetype 4: Cantilevered Stepped Cyberpunk Arcology with overhanging upper deck!
    const lowerH = h * 0.58;
    const upperH = h * 0.42;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), bMat);
    lower.position.y = bottomY + lowerH * 0.5;
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, upperH, d * 0.92), bMat);
    upper.position.set(-side * 1.4, bottomY + lowerH + upperH * 0.5, 0);
    g.add(upper);

    // Glowing cantilever underside ledge strip facing the canyon!
    const underGlow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.22, d * 0.86), rnd() > 0.5 ? cyanGlowMat : pinkGlowMat);
    underGlow.position.set(-side * 1.4, bottomY + lowerH + 0.1, 0);
    g.add(underGlow);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 8.5, 6), darkSteelMat);
    spire.position.set(-side * 1.4, topY + 4.2, 0);
    g.add(spire);
  }

  return g;
}

/* ---------------- Dramatic Seamless Basalt Sea-Cave Rock Arch ---------------- */
function buildBasaltSeaArch(cliffMat, cyanGlowMat) {
  const g = new THREE.Group();
  const segs = 14;
  const colGeo = new THREE.CylinderGeometry(1.6, 2.2, 1.0, 6);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI;
    const x = -Math.cos(ang) * 16.5;
    const y = 7.5 + Math.sin(ang) * 13.8;
    const jitterZ = Math.sin(i * 2.1) * 1.4;
    const thickness = 3.2 - Math.sin(ang) * 0.9;

    const block = new THREE.Mesh(colGeo, cliffMat);
    block.position.set(x, y, jitterZ);
    block.scale.set(thickness * 0.85, 5.6, thickness * 1.35);
    block.rotation.z = ang - Math.PI / 2;
    block.rotation.y = (i % 3) * 0.35;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);

    if (i >= 3 && i <= segs - 3 && i % 2 === 0) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 5), cliffMat);
      spike.position.set(x, y - 2.3, jitterZ + 0.5);
      spike.rotation.z = Math.PI;
      g.add(spike);
    }
  }
  for (const sx of [-4.2, 4.2]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.24), cyanGlowMat);
    lamp.position.set(sx, 19.3, -1.6);
    g.add(lamp);
  }
  return g;
}

function addStrut(group, a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  group.add(mesh);
}

/* ---------------- Velvety Volumetric Spotlight Cone Material Helper ---------------- */
function makeVolumetricBeamMat(colorHex = 0x38bdf8, opacity = 0.11) {
  const col = new THREE.Color(colorHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uCol: { value: col },
      uOp: { value: opacity },
    },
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
      uniform vec3 uCol;
      uniform float uOp;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 2.2);
        float vFade = smoothstep(0.0, 0.65, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        gl_FragColor = vec4(uCol, edge * vFade * uOp);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/* ---------------- Monumental Double-Deck Trussed Sky-Bridge ---------------- */
function buildSkyBridge(darkSteelMat, cyanGlowMat, pinkGlowMat) {
  const g = new THREE.Group();
  const upperY = 18.6;
  const lowerY = 16.4;

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.72, 4.2), darkSteelMat);
  upperDeck.position.set(0, upperY, 0);
  upperDeck.castShadow = true;
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.65, 3.6), darkSteelMat);
  lowerDeck.position.set(0, lowerY, 0);
  g.add(upperDeck, lowerDeck);

  const bayCount = 8;
  for (let i = -bayCount; i < bayCount; i++) {
    const x1 = i * 2.1;
    const x2 = (i + 1) * 2.1;
    const yA = i % 2 === 0 ? lowerY + 0.25 : upperY - 0.25;
    const yB = i % 2 === 0 ? upperY - 0.25 : lowerY + 0.25;
    addStrut(g, new THREE.Vector3(x1, yA, -1.75), new THREE.Vector3(x2, yB, -1.75), 0.14, darkSteelMat);
    addStrut(g, new THREE.Vector3(x1, yA, 1.75), new THREE.Vector3(x2, yB, 1.75), 0.14, darkSteelMat);
  }

  const railFront = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 0.14), cyanGlowMat);
  railFront.position.set(0, upperY - 0.10, -2.14);
  const railBack = railFront.clone();
  railBack.position.z = 2.14;
  g.add(railFront, railBack);

  const underStrip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.10, 0.30), pinkGlowMat);
  underStrip.position.set(0, lowerY - 0.38, 0);
  g.add(underStrip);

  const beamGeo = new THREE.ConeGeometry(4.4, 16.5, 20, 1, true);
  const beamMat = makeVolumetricBeamMat(0x38bdf8, 0.10);
  for (const sx of [-6.0, 6.0]) {
    const cone = new THREE.Mesh(beamGeo, beamMat);
    cone.position.set(sx, lowerY - 8.5, 0);
    g.add(cone);
  }

  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 22.0, 4.4), darkSteelMat);
    pier.position.set(side * 16.8, 8.6, 0);
    g.add(pier);

    addStrut(g, new THREE.Vector3(side * 15.8, 10.6, 0), new THREE.Vector3(side * 9.2, lowerY - 0.3, 0), 0.46, darkSteelMat);

    const pylonTopY = upperY + 12.0;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.7, 12.0, 2.6), darkSteelMat);
    pylon.position.set(side * 15.2, upperY + 6.0, 0);
    g.add(pylon);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), cyanGlowMat);
    beacon.position.set(side * 15.2, pylonTopY + 0.35, 0);
    g.add(beacon);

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
  group.position.set(gate.x + bendX(gate.z), gate.y, gate.z);
  group.rotation.y = bendYaw(gate.z);

  const r = gate.radius;

  const armorGeo = new THREE.TorusGeometry(r + 0.44, 0.34, 8, 8);
  armorGeo.rotateZ(Math.PI / 8);
  group.add(new THREE.Mesh(armorGeo, darkSteelMat));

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
  group.position.set(obs.x + bendX(obs.z), 0, obs.z);

  const h = obs.height;
  const caisson = new THREE.Mesh(new THREE.CylinderGeometry(obs.width * 1.15, obs.width * 1.65, 2.8, 8), darkSteelMat);
  caisson.position.y = 0.2;
  group.add(caisson);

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
    this.boostVfxMix = 0;
    this.impactPulse = 0;
    this.debugCamera = 'chase';
    this.lastCourseRef = null;
    this.camPos = new THREE.Vector3(0, 6.8, -8.5);
    this.camLook = new THREE.Vector3(0, 5.2, 26);
    this.camRoll = 0;
    this.camFov = 62;
    this.aspect = 16 / 9;

    // 1. WebGLRenderer with ACES Filmic Tone Mapping + Soft Directional Shadows
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    const gl = this.renderer.getContext();
    const dbgExt = gl?.getExtension?.('WEBGL_debug_renderer_info');
    const gpuName = dbgExt ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.isSoftwareGl = /SwiftShader|Basic Render Driver|llvmpipe|Software/i.test(gpuName);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.65 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // 2. Scene, Layered Twilight Atmospheric Haze Fog & PMREM Reflections
    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(0x0e1d3a);
    this.fogDensity = 0.0052;
    this.scene.background = this.fogColor;
    this.scene.fog = new THREE.FogExp2(this.fogColor.getHex(), this.fogDensity);
    this.scene.environment = createTwilightEnvMap(this.renderer);

    // 3. Main Camera + Planar Mirror Reflection Camera & Half-Res Linear RenderTarget
    this.camera = new THREE.PerspectiveCamera(62, this.aspect, 0.25, 420);
    this.mirrorCam = new THREE.PerspectiveCamera(62, this.aspect, 0.25, 420);
    this.mirrorRT = new THREE.WebGLRenderTarget(640, 360, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    this.reflectClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.15);
    this.reflectBiasMatrix = new THREE.Matrix4().set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.reflectMatrix = new THREE.Matrix4();

    // 4. AAA Post-Processing Composer
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.42, 0.36, 0.90);
    this.boostVfxPass = new ShaderPass(BOOST_VFX_SHADER);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.boostVfxPass);
    this.composer.addPass(this.outputPass);

    // 5. Cinematic 3-Point Twilight Lighting + Tracking Directional Shadow Light
    const hemi = new THREE.HemisphereLight(0x6ecbff, 0x0a152b, 0.95);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xbbe4ff, 2.3);
    this.keyLight.position.set(18, 42, 34);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 140;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.001;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xc084fc, 1.35);
    rimLight.position.set(-28, 22, -16);
    this.scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0x22d3ee, 0.65);
    bounceLight.position.set(0, -14, 14);
    this.scene.add(bounceLight);

    // 6. Procedural PBR Textures, Ocean Normal Map & Holo Billboards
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
    this.holoTex = [
      createHoloBillboardTexture(0),
      createHoloBillboardTexture(1),
      createHoloBillboardTexture(2),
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

    // 8. Wider Real-Time Mirror-Reflective Gerstner Ocean Plane (follows S-bend width!)
    this.waterUniforms = {
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uFogColor: { value: this.fogColor.clone() },
      uFogDensity: { value: this.fogDensity },
      uWaterNorm: { value: this.waterNormalTex },
      uReflectMap: { value: this.mirrorRT.texture },
      uReflectMatrix: { value: this.reflectMatrix },
      uCraft1: { value: new THREE.Vector4(0, 99, 0, 0) },
      uCraft2: { value: new THREE.Vector4(0, 99, 0, 0) },
      uGate1: { value: new THREE.Vector4(0, 5, 100, 0) },
      uGate2: { value: new THREE.Vector4(0, 5, 150, 0) },
    };
    this.waterStepX = 240 / 108;
    this.waterStepZ = 320 / 160;
    const waterGeo = new THREE.PlaneGeometry(240, 320, 108, 160);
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

    // 9. Seamless Curved S-Bend Canyon Tiles (Even + Odd pairs = infinite periodic S-curve!)
    this.tiles = [];
    this.holoMats = [];
    this.searchlights = [];
    this._buildCanyonTiles(cliffTex, bldgTex);

    // 10. Sculpted Lofted-Airfoil Interceptors + Shadow Casting + Feathered Contrails
    this.heroCraft = buildInterceptorCraft({ variant: 'hero', hullTex: heroHullTex, glowTex: this.glowTex });
    this.aiCraft = buildInterceptorCraft({ variant: 'ai', hullTex: aiHullTex, glowTex: this.amberGlowTex });
    this.heroCraft.root.rotation.order = 'YXZ';
    this.aiCraft.root.rotation.order = 'YXZ';
    this.heroCraft.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.aiCraft.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.heroCraft.root, this.aiCraft.root);

    this.heroTrails = [
      new RibbonTrail(32, 0.13, 0x38bdf8, this.trailTex),
      new RibbonTrail(32, 0.13, 0x38bdf8, this.trailTex),
    ];
    this.aiTrails = [
      new RibbonTrail(32, 0.13, 0xfbbf24, this.trailTex),
      new RibbonTrail(32, 0.13, 0xfbbf24, this.trailTex),
    ];
    this.scene.add(
      this.heroTrails[0].mesh,
      this.heroTrails[1].mesh,
      this.aiTrails[0].mesh,
      this.aiTrails[1].mesh
    );

    // 11. Holographic Scrolling AI Sensor Scan Cone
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

    // 13. Drifting Twilight Sky Clouds + Cyber-Traffic + Rain Streaks + Crosswind + Shockwaves + Spray
    this._initSkyClouds();
    this._initCyberTraffic();
    this._initWeatherStreaks();
    this._initWindRibbons();
    this.sparks = [];
    this.shockwaves = [];
    this.sparkGroup = new THREE.Group();
    this.scene.add(this.sparkGroup);
    this.sprayPool = [];
    this.sprayGroup = new THREE.Group();
    this.scene.add(this.sprayGroup);
    this._initSprayPool();
    this.spraySpawnAcc = 0;

    // 14. Overdrive State + 3D Bullet-Time Neural X-Ray Holographic Spline & Force Vectors
    this.xrayVfxMix = 0;
    this.wasHeroBoosting = false;
    this.wasAiBoosting = false;
    this.renderFrameIdx = 0;
    this.avgFrameMs = 16.0;
    this.lowPowerMode = false;
    this._initNeuralXray();
  }

  _initNeuralXray() {
    this.xrayGroup = new THREE.Group();
    this.xrayGroup.visible = false;
    this.scene.add(this.xrayGroup);

    // 3D Forward-Simulated AI Trajectory Spline (up to 28 waypoints)
    this.xrayMaxPts = 28;
    const linePos = new Float32Array(this.xrayMaxPts * 3);
    const lineCol = new Float32Array(this.xrayMaxPts * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.xraySpline = new THREE.Line(lineGeo, lineMat);
    this.xraySpline.frustumCulled = false;
    this.xrayGroup.add(this.xraySpline);

    // 8 Holographic Uncertainty Probability Rings along the predicted path
    this.xrayRings = [];
    const ringGeo = new THREE.TorusGeometry(1.0, 0.045, 8, 28);
    for (let i = 0; i < 8; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.visible = false;
      this.xrayGroup.add(ring);
      this.xrayRings.push({ mesh: ring, mat: rMat });
    }

    // Helper to build a crisp 3D Holographic Force Arrow pointing along +Y (rotated via quaternion)
    const makeForceArrow = (hex) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shaftGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.0, 8);
      shaftGeo.translate(0, 0.5, 0);
      const shaft = new THREE.Mesh(shaftGeo, mat);
      const headGeo = new THREE.ConeGeometry(0.16, 0.38, 10);
      headGeo.translate(0, 1.15, 0);
      const head = new THREE.Mesh(headGeo, mat);
      grp.add(shaft, head);
      grp.visible = false;
      this.xrayGroup.add(grp);
      return { grp, mat, dirVec: new THREE.Vector3(), upVec: new THREE.Vector3(0, 1, 0) };
    };

    // Orange = External Crosswind Push Vector; Gold/Cyan = AI Neural Counter-Steer Vector
    this.xrayWindArrow = makeForceArrow(0xf97316);
    this.xraySteerArrow = makeForceArrow(0xfbbf24);

    // Direct target lock filament from AI nose to upcoming Energy Gate center
    const lockGeo = new THREE.BufferGeometry();
    lockGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.xrayGateLock = new THREE.Line(
      lockGeo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.xrayGateLock.frustumCulled = false;
    this.xrayGroup.add(this.xrayGateLock);
  }

  _updateNeuralXray({ mix, trajectory, ai, aiWx, windForce, steerOut, nextGate, time }) {
    if (!ai || mix <= 0.02 || !trajectory || trajectory.length < 2) {
      this.xrayGroup.visible = false;
      return;
    }
    this.xrayGroup.visible = true;

    const posArr = this.xraySpline.geometry.attributes.position.array;
    const colArr = this.xraySpline.geometry.attributes.color.array;
    const count = Math.min(this.xrayMaxPts, trajectory.length + 1);

    // Anchor vertex 0 at current AI nose position
    posArr[0] = aiWx;
    posArr[1] = ai.y + 0.08;
    posArr[2] = ai.z + 1.8;
    colArr[0] = 0.20 * mix;
    colArr[1] = 0.92 * mix;
    colArr[2] = 0.98 * mix;

    for (let i = 1; i < count; i++) {
      const pt = trajectory[i - 1];
      const wx = pt.x + bendX(pt.z);
      const idx = i * 3;
      posArr[idx] = wx;
      posArr[idx + 1] = pt.y;
      posArr[idx + 2] = pt.z;

      // Confidence color map: High (>=0.72) -> Laser Cyan/Mint; Low (<0.66) -> Amber/Crimson warning!
      const c = pt.confidence ?? 0.85;
      let r, g, b;
      if (c >= 0.72) {
        r = 0.14; g = 0.92; b = 0.86;
      } else if (c >= 0.54) {
        const t = (0.72 - c) / 0.18;
        r = 0.14 + t * 0.84;
        g = 0.92 - t * 0.22;
        b = 0.86 - t * 0.72;
      } else {
        r = 0.98; g = 0.28; b = 0.36;
      }
      const fade = (1.0 - (i / count) * 0.42) * mix;
      colArr[idx] = r * fade;
      colArr[idx + 1] = g * fade;
      colArr[idx + 2] = b * fade;
    }

    this.xraySpline.geometry.attributes.position.needsUpdate = true;
    this.xraySpline.geometry.attributes.color.needsUpdate = true;
    this.xraySpline.geometry.setDrawRange(0, count);

    // Position 8 Holographic Uncertainty Probability Rings along the rollout
    const stepStride = Math.max(1, Math.floor(trajectory.length / this.xrayRings.length));
    for (let r = 0; r < this.xrayRings.length; r++) {
      const ringObj = this.xrayRings[r];
      const pIdx = Math.min(trajectory.length - 1, (r + 1) * stepStride - 1);
      const pt = trajectory[pIdx];
      if (!pt) {
        ringObj.mesh.visible = false;
        continue;
      }
      ringObj.mesh.visible = true;
      ringObj.mesh.position.set(pt.x + bendX(pt.z), pt.y, pt.z);
      ringObj.mesh.rotation.set(0, bendYaw(pt.z), time * (1.2 + r * 0.15));

      const isUncertain = pt.confidence < 0.68;
      const pulse = isUncertain ? 1.0 + 0.14 * Math.sin(time * 12.0 + r) : 1.0;
      const radius = Math.max(0.26, pt.spread * pulse);
      ringObj.mesh.scale.set(radius, radius, 1);
      ringObj.mat.color.setHex(pt.confidence >= 0.72 ? 0x22d3ee : pt.confidence >= 0.54 ? 0xfbbf24 : 0xf43f5e);
      ringObj.mat.opacity = (isUncertain ? 0.68 : 0.44) * mix * (1.0 - r * 0.06);
    }

    // Orient 3D Force Vector Triad above AI Wingman canopy
    const orientArrow = (arrow, dx, dy, dz, magScale) => {
      const mag = Math.hypot(dx, dy, dz);
      if (mag < 0.06) {
        arrow.grp.visible = false;
        return;
      }
      arrow.grp.visible = true;
      arrow.grp.position.set(aiWx, ai.y + 0.72, ai.z + 0.4);
      arrow.dirVec.set(dx, dy, dz).normalize();
      arrow.grp.quaternion.setFromUnitVectors(arrow.upVec, arrow.dirVec);
      const len = Math.min(4.2, Math.max(0.65, mag * magScale));
      arrow.grp.scale.set(1, len, 1);
      arrow.mat.opacity = 0.86 * mix;
    };

    // Wind Push Vector (lateral push in canyon frame)
    orientArrow(this.xrayWindArrow, windForce * 0.45, 0, 0.05, 1.0);

    // Neural Policy Steer Vector (lateral + vertical counter-steer + forward intent)
    const sx = steerOut ? steerOut[0] : 0;
    const sy = steerOut ? steerOut[1] : 0;
    orientArrow(this.xraySteerArrow, sx * 2.4, sy * 2.0, 0.9, 1.0);

    // Upcoming Gate Target Lock Line
    if (nextGate && nextGate.z > ai.z) {
      this.xrayGateLock.visible = true;
      const lp = this.xrayGateLock.geometry.attributes.position.array;
      lp[0] = aiWx;
      lp[1] = ai.y + 0.1;
      lp[2] = ai.z + 1.8;
      lp[3] = nextGate.x + bendX(nextGate.z);
      lp[4] = nextGate.y;
      lp[5] = nextGate.z;
      this.xrayGateLock.geometry.attributes.position.needsUpdate = true;
      this.xrayGateLock.material.opacity = 0.46 * mix;
    } else {
      this.xrayGateLock.visible = false;
    }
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
          metalness: 0.58,
          envMapIntensity: 1.25,
        })
    );

    const holoMats = this.holoTex.map((tex) => {
      const m = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.holoMats.push(m);
      return m;
    });

    // Build exact periodic Even (zBase=0) & Odd (zBase=120) curved cliff meshes!
    const evenLeftCliff = buildCurvedCliffGeometry(-1, 0, TILE_LEN);
    const evenRightCliff = buildCurvedCliffGeometry(1, 0, TILE_LEN);
    const oddLeftCliff = buildCurvedCliffGeometry(-1, TILE_LEN, TILE_LEN);
    const oddRightCliff = buildCurvedCliffGeometry(1, TILE_LEN, TILE_LEN);
    const basaltColGeo = new THREE.CylinderGeometry(0.95, 1.12, 1.0, 6);
    basaltColGeo.translate(0, 0.5, 0);

    const searchlightGeo = new THREE.ConeGeometry(4.2, 56, 16, 1, true);
    searchlightGeo.translate(0, 28, 0);
    const searchlightMat = makeVolumetricBeamMat(0x67e8f9, 0.065);

    let seed = 20261225;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let t = 0; t < TILE_COUNT; t++) {
      const isEven = t % 2 === 0;
      const zBase = isEven ? 0 : TILE_LEN;
      const tile = new THREE.Group();
      tile.position.z = t * TILE_LEN;

      const leftMesh = new THREE.Mesh(isEven ? evenLeftCliff : oddLeftCliff, cliffMat);
      const rightMesh = new THREE.Mesh(isEven ? evenRightCliff : oddRightCliff, cliffMat);
      leftMesh.receiveShadow = true;
      rightMesh.receiveShadow = true;
      tile.add(leftMesh, rightMesh);

      // Center landmark aligned precisely on the curved canyon apex (z = 60 -> +14.5 or -14.5)!
      if (isEven) {
        const bridge = buildSkyBridge(this.darkSteelMat, this.cyanGlowMat, this.pinkGlowMat);
        bridge.position.set(bendX(60 + zBase), 0, 60);
        bridge.rotation.y = bendYaw(60 + zBase);
        tile.add(bridge);
      } else {
        const arch = buildBasaltSeaArch(cliffMat, this.cyanGlowMat);
        arch.position.set(bendX(60 + zBase), 0, 60);
        arch.rotation.y = bendYaw(60 + zBase);
        tile.add(arch);
      }

      // Sweeping Volumetric Canyon Searchlight anchored on cliff promontory!
      const slSide = isEven ? -1 : 1;
      const slZ = 34;
      const slPivot = new THREE.Group();
      slPivot.position.set(bendX(slZ + zBase) + slSide * 15.6, 12.0, slZ);
      const slCone = new THREE.Mesh(searchlightGeo, searchlightMat);
      slPivot.add(slCone);
      tile.add(slPivot);
      this.searchlights.push({ pivot: slPivot, side: slSide, phase: t * 1.7 });

      // Angled Volumetric Twilight God-Ray Shaft slicing between Neo-Tokyo spires across the fjord
      const shaftZ = 88;
      const shaftBeam = new THREE.Mesh(
        new THREE.ConeGeometry(7.5, 64, 14, 1, true),
        makeVolumetricBeamMat(isEven ? 0x38bdf8 : 0xa855f7, 0.048)
      );
      shaftBeam.position.set(bendX(shaftZ + zBase) - slSide * 8.0, 26.0, shaftZ);
      shaftBeam.rotation.z = slSide * 0.46;
      shaftBeam.rotation.x = 0.14;
      tile.add(shaftBeam);

      // Clustered Hexagonal Columnar Basalt Formations aligned along the S-bend shoreline
      for (let c = 0; c < 14; c++) {
        const side = c % 2 === 0 ? -1 : 1;
        const baseZ = (c / 14) * TILE_LEN + rnd() * 5.0;
        const baseX = bendX(baseZ + zBase) + side * (13.6 + rnd() * 1.6);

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

        if (c % 4 === 0) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.95), this.cyanGlowMat);
          lamp.position.set(bendX(baseZ + zBase) + side * 13.3, 1.35, baseZ);
          tile.add(lamp);
        }
      }

      // Varied Iconic Neo-Tokyo Skyscrapers perched organically along the curving fjord rim!
      for (const side of [-1, 1]) {
        for (let i = 0; i < 11; i++) {
          const z = (i + 0.5) * (TILE_LEN / 11) + (rnd() - 0.5) * 3.8;
          const cx = bendX(z + zBase);
          const tier = i % 3 === 0 ? 1 : 0;
          const w = 6.2 + rnd() * 6.0;
          const d = 6.4 + rnd() * 6.8;
          const topY = (tier === 0 ? 36 : 56) + rnd() * 28;
          const bx = cx + side * ((tier === 0 ? 23.8 : 34.0) + rnd() * 4.6);

          const bMat = bldgMats[(i + t + (side > 0 ? 1 : 0)) % bldgMats.length];
          const archetype = (i + t + (side > 0 ? 2 : 0)) % 4;
          const tower = buildIconicTower(
            archetype, w, d, topY, side, bMat, this.darkSteelMat, this.cyanGlowMat, this.pinkGlowMat, rnd
          );
          tower.position.set(bx, 0, z);
          tile.add(tower);

          // Holographic skyscraper banner on select canyon-facing front towers
          if (tier === 0 && (i === 2 || i === 7)) {
            const hm = holoMats[(i + t + (side > 0 ? 1 : 0)) % holoMats.length];
            const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 9.2), hm);
            banner.position.set(bx - side * (w * 0.55 + 0.9), 22.5 + rnd() * 6.0, z);
            banner.rotation.y = side > 0 ? -Math.PI * 0.38 : Math.PI * 0.38;
            tile.add(banner);
          }
        }
      }

      this.scene.add(tile);
      this.tiles.push(tile);
    }
  }

  _initSkyClouds() {
    // Layered drifting translucent twilight storm clouds high between the skyscraper spires!
    this.cloudGroup = new THREE.Group();
    this.clouds = [];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sprayTex,
        color: i % 2 === 0 ? 0x2c4b78 : 0x452b63,
        transparent: true,
        opacity: 0.22 + Math.random() * 0.14,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sx = 22 + Math.random() * 26;
      sp.scale.set(sx, sx * 0.38, 1);
      this.cloudGroup.add(sp);
      this.clouds.push({
        sprite: sp,
        xOff: (Math.random() - 0.5) * 44,
        y: 30 + Math.random() * 18,
        zOff: 20 + Math.random() * 180,
        drift: (Math.random() - 0.5) * 1.8,
      });
    }
    this.scene.add(this.cloudGroup);
  }

  _initCyberTraffic() {
    this.trafficGroup = new THREE.Group();
    this.trafficItems = [];
    const streakGeo = new THREE.BoxGeometry(0.24, 0.14, 3.8);
    const cyanCarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const redCarMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const amberCarMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    for (let i = 0; i < 56; i++) {
      const isCrossBridge = i < 12;
      const side = i % 2 === 0 ? -1 : 1;
      const dir = i % 3 === 0 ? -1 : 1;
      const mat = isCrossBridge ? amberCarMat : dir > 0 ? cyanCarMat : redCarMat;
      const mesh = new THREE.Mesh(streakGeo, mat);

      if (isCrossBridge) mesh.rotation.y = Math.PI / 2;

      const item = {
        mesh,
        isCrossBridge,
        xLocal: isCrossBridge ? (Math.random() - 0.5) * 32 : side * (16.2 + Math.random() * 5.2),
        y: isCrossBridge ? 19.25 + (i % 2) * 0.35 : 15.0 + Math.random() * 20.0,
        zOff: 12 + Math.random() * 145,
        speed: isCrossBridge ? (16 + Math.random() * 14) * side : (22 + Math.random() * 28) * dir,
      };
      this.trafficGroup.add(mesh);
      this.trafficItems.push(item);
    }
    this.scene.add(this.trafficGroup);
  }

  _initWeatherStreaks() {
    const count = 520;
    this.streakCount = count;
    this.streakBase = new Float32Array(count * 3);
    const pos = new Float32Array(count * 2 * 3);
    const col = new Float32Array(count * 2 * 3);

    for (let i = 0; i < count; i++) {
      this.streakBase[i * 3] = (Math.random() - 0.5) * 36;
      this.streakBase[i * 3 + 1] = 0.8 + Math.random() * 16;
      this.streakBase[i * 3 + 2] = Math.random() * 110;

      const idx = i * 6;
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
        xLocal: (Math.random() - 0.5) * 26,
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
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sprayTex,
        color: 0xd0f0ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.sprayGroup.add(sp);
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

  _spawnSpray(wx, y, z, vx, boost) {
    const item = this.sprayPool.find((p) => p.life <= 0);
    if (!item) return;
    const altRatio = Math.max(0, 1.0 - (y - 1.4) / 4.4);
    item.life = 0.50 + Math.random() * 0.36;
    item.maxLife = item.life;
    item.size = (boost ? 2.5 : 1.75) * (0.7 + altRatio * 0.65) + Math.random() * 0.8;
    const side = Math.random() > 0.5 ? 1 : -1;
    item.vx = vx * 0.20 + side * (1.8 + Math.random() * 3.4);
    item.vy = 1.4 + altRatio * 2.2 + Math.random() * 1.4;
    item.vz = -5.5 - Math.random() * 4.5;
    item.sprite.position.set(wx + side * (0.5 + Math.random() * 1.1), 0.35 + Math.random() * 0.35, z - 1.1);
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
    this.mirrorRT.setSize(Math.max(256, Math.floor(w * 0.5)), Math.max(144, Math.floor(h * 0.5)));
  }

  addShake(amount) {
    this.shake = Math.min(1.0, this.shake + amount);
  }

  burstSonicBoom(x, y, z, colorRgb = [0.32, 0.90, 1.0]) {
    const col = new THREE.Color(colorRgb[0], colorRgb[1], colorRgb[2]);
    const wx = x + bendX(z);
    const shockMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.065, 8, 32), shockMat);
    shockRing.position.set(wx, y, z - 0.8);
    shockRing.rotation.y = bendYaw(z);
    this.sparkGroup.add(shockRing);
    this.shockwaves.push({ mesh: shockRing, mat: shockMat, life: 0.36, maxLife: 0.36 });
  }

  burstGate(x, y, z, colorRgb = [0.18, 0.92, 0.96]) {
    const col = new THREE.Color(colorRgb[0], colorRgb[1], colorRgb[2]);
    const wx = x + bendX(z);
    this.impactPulse = 1.0;

    const shockMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.085, 10, 36), shockMat);
    shockRing.position.set(wx, y, z);
    shockRing.rotation.y = bendYaw(z);
    this.sparkGroup.add(shockRing);
    this.shockwaves.push({ mesh: shockRing, mat: shockMat, life: 0.48, maxLife: 0.48 });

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
      sp.position.set(wx + Math.cos(ang) * 2.2, y + Math.sin(ang) * 2.2, z);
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
    this.impactPulse = Math.max(0, this.impactPulse - dt * 3.4);

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.sparkGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1.0 - sw.life / sw.maxLife;
      const s = 1.0 + p * 3.2;
      sw.mesh.scale.set(s, s, 1);
      sw.mat.opacity = (1.0 - p) * (1.0 - p) * 0.85;
    }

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

  _updateWingtipTrails(trails, drone, worldX, yaw) {
    const cosR = Math.cos(drone.roll);
    const sinR = Math.sin(drone.roll);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const highG = drone.boosting || Math.abs(drone.roll) > 0.28;
    const tipOffsets = [-2.78, 2.78];
    for (let i = 0; i < 2; i++) {
      const lx = tipOffsets[i];
      const ly = 0.04;
      const lz = -1.12;
      const rx = lx * cosR - ly * sinR;
      const ry = lx * sinR + ly * cosR;
      const wx = worldX + rx * cosY + lz * sinY;
      const wz = drone.z - rx * sinY + lz * cosY;
      trails[i].push(wx, drone.y + ry, wz, drone.roll, highG);
    }
  }

  _updateSensorFan(ai, aiWorldX, nextGate, showSensorRays, time) {
    if (!showSensorRays || !ai || !nextGate || nextGate.z < ai.z + 2.5) {
      this.sensorCone.visible = false;
      return;
    }
    const origin = new THREE.Vector3(aiWorldX, ai.y + 0.05, ai.z + 2.2);
    const target = new THREE.Vector3(nextGate.x + bendX(nextGate.z), nextGate.y, nextGate.z);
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
    this.scanUniforms.uOpacity.value = 0.13 * pulse;

    this.sensorCone.visible = true;
    this.sensorCone.position.copy(origin);
    this.sensorCone.lookAt(target);
    this.sensorCone.scale.set(0.55, 0.55, Math.min(dist, 20.0));
  }

  _renderMirrorReflection() {
    this.mirrorCam.fov = this.camera.fov;
    this.mirrorCam.aspect = this.camera.aspect;
    this.mirrorCam.near = this.camera.near;
    this.mirrorCam.far = this.camera.far;
    this.mirrorCam.position.set(this.camPos.x, -this.camPos.y, this.camPos.z);
    this.mirrorCam.lookAt(this.camLook.x, -this.camLook.y, this.camLook.z);
    this.mirrorCam.rotateZ(-this.camRoll);
    this.mirrorCam.updateProjectionMatrix();
    this.mirrorCam.updateMatrixWorld();

    this.reflectMatrix
      .copy(this.reflectBiasMatrix)
      .multiply(this.mirrorCam.projectionMatrix)
      .multiply(this.mirrorCam.matrixWorldInverse);

    this.waterMesh.visible = false;
    this.weatherStreaks.visible = false;
    this.sprayGroup.visible = false;
    this.skyDome.position.copy(this.mirrorCam.position);

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.clippingPlanes = [this.reflectClipPlane];
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.mirrorCam);
    this.renderer.clippingPlanes = [];
    this.renderer.setRenderTarget(prevTarget);

    this.skyDome.position.copy(this.camera.position);
    this.waterMesh.visible = true;
    this.weatherStreaks.visible = true;
    this.sprayGroup.visible = true;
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
      xrayActive = false,
      xrayTrajectory = null,
      xraySteerOut = null,
    } = state;

    this._syncCourse(course);

    const focus = focusDrone || player || ai || { x: 0, y: 4.8, z: 0, roll: 0, pitch: 0, boosting: false };
    const focusWx = focus.x + bendX(focus.z);
    const hideOtherInCloseup = this.debugCamera === 'craft-closeup';
    const isPortrait = this.aspect < 0.92;

    // 1. Update Hero & AI Craft along exact S-Bend Canyon Centerline!
    if (player) {
      const pWx = player.x + bendX(player.z);
      const pYaw = bendYaw(player.z);
      this.heroCraft.root.visible = true;
      this.heroCraft.update(player, time);
      this.heroCraft.root.position.set(pWx, player.y, player.z);
      this.heroCraft.root.rotation.set(player.pitch, pYaw, player.roll);
      this._updateWingtipTrails(this.heroTrails, player, pWx, pYaw);
      this.waterUniforms.uCraft1.value.set(pWx, player.y, player.z, player.boosting ? 1.0 : 0.0);
      if (player.boosting && !this.wasHeroBoosting && mode !== 'title' && !reducedMotion) {
        this.burstSonicBoom(player.x, player.y, player.z, [0.22, 0.88, 1.0]);
      }
      this.wasHeroBoosting = Boolean(player.boosting);
    } else {
      this.heroCraft.root.visible = false;
      this.waterUniforms.uCraft1.value.set(0, 99, 0, 0);
      this.wasHeroBoosting = false;
    }

    let aiWx = 0;
    if (ai && !(hideOtherInCloseup && player)) {
      aiWx = ai.x + bendX(ai.z);
      const aYaw = bendYaw(ai.z);
      this.aiCraft.root.visible = true;
      this.aiCraft.update(ai, time);
      this.aiCraft.root.position.set(aiWx, ai.y, ai.z);
      this.aiCraft.root.rotation.set(ai.pitch, aYaw, ai.roll);
      this._updateWingtipTrails(this.aiTrails, ai, aiWx, aYaw);
      this.waterUniforms.uCraft2.value.set(aiWx, ai.y, ai.z, ai.boosting ? 1.0 : 0.0);
      if (ai.boosting && !this.wasAiBoosting && (mode === 'solo' || mode === 'race') && !reducedMotion) {
        this.burstSonicBoom(ai.x, ai.y, ai.z, [0.98, 0.74, 0.20]);
      }
      this.wasAiBoosting = Boolean(ai.boosting);
    } else {
      this.aiCraft.root.visible = false;
      this.waterUniforms.uCraft2.value.set(0, 99, 0, 0);
      this.wasAiBoosting = false;
    }

    this.spraySpawnAcc += dt;
    if (this.spraySpawnAcc >= 0.020) {
      this.spraySpawnAcc = 0;
      if (player && player.y < 5.8) this._spawnSpray(player.x + bendX(player.z), player.y, player.z, player.vx || 0, player.boosting);
      if (ai && ai.y < 5.8) this._spawnSpray(ai.x + bendX(ai.z), ai.y, ai.z, ai.vx || 0, ai.boosting);
    }

    if (course && course.gates.length) {
      const upcoming = course.gates.filter((g) => g.z >= focus.z - 6).slice(0, 2);
      if (upcoming[0]) this.waterUniforms.uGate1.value.set(upcoming[0].x + bendX(upcoming[0].z), upcoming[0].y, upcoming[0].z, 1.0);
      else this.waterUniforms.uGate1.value.w = 0.0;
      if (upcoming[1]) this.waterUniforms.uGate2.value.set(upcoming[1].x + bendX(upcoming[1].z), upcoming[1].y, upcoming[1].z, 1.0);
      else this.waterUniforms.uGate2.value.w = 0.0;
    }

    // 2. Curved-Canyon Banking Chase Camera!
    const shakeX = reducedMotion ? 0 : (Math.random() - 0.5) * this.shake * 0.65;
    const shakeY = reducedMotion ? 0 : (Math.random() - 0.5) * this.shake * 0.65;

    let targetCamPos;
    let targetLook;
    const baseFov = isPortrait ? 75 : 62;
    let targetFov = focus.boosting ? baseFov + 10 : baseFov;
    let targetRoll = reducedMotion ? 0 : -focus.roll * 0.16;

    if (this.debugCamera === 'craft-closeup') {
      targetCamPos = new THREE.Vector3(focusWx + 3.5, focus.y + 1.45, focus.z - 4.0);
      targetLook = new THREE.Vector3(focusWx, focus.y + 0.12, focus.z + 0.35);
      targetFov = 46;
      targetRoll = 0;
    } else if (this.debugCamera === 'water-closeup') {
      targetCamPos = new THREE.Vector3(focusWx - 4.4, 2.35, focus.z - 9.2);
      targetLook = new THREE.Vector3(bendX(focus.z + 24) + focus.x + 2.4, 2.1, focus.z + 24);
      targetFov = 58;
      targetRoll = 0;
    } else if (mode === 'title') {
      const swayX = Math.sin(time * 0.38) * 1.4;
      const pullZ = isPortrait ? 13.5 : 10.6;
      targetCamPos = new THREE.Vector3(bendX(focus.z - pullZ) + focus.x - 1.8 + swayX, focus.y + 2.15, focus.z - pullZ);
      targetLook = new THREE.Vector3(bendX(focus.z + 24) + focus.x + 2.0, focus.y - 0.15, focus.z + 24);
      targetFov = isPortrait ? 74 : 58;
      targetRoll = -swayX * 0.012;
    } else {
      const pullZ = isPortrait ? 12.2 : 8.6;
      const liftY = isPortrait ? 2.55 : 1.95;
      targetCamPos = new THREE.Vector3(
        bendX(focus.z - pullZ) + focus.x * (isPortrait ? 0.68 : 0.56) + shakeX,
        Math.max(2.4, focus.y + liftY) + shakeY,
        focus.z - pullZ
      );
      targetLook = new THREE.Vector3(
        bendX(focus.z + 28) + focus.x * 0.86,
        focus.y + 0.30,
        focus.z + 28
      );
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
    this.camera.updateMatrixWorld();

    // Update tracking directional shadow frustum cleanly around the player!
    this.keyLight.position.set(focusWx + 18, 42, focus.z + 26);
    this.keyLight.target.position.set(focusWx, 2, focus.z + 10);
    this.keyLight.target.updateMatrixWorld();

    // 3. Pin Sky Dome & Snap Ocean Grid cleanly along curved X & Z!
    this.skyDome.position.copy(this.camera.position);
    this.skyUniforms.uTime.value = time;

    this.waterUniforms.uTime.value = time;
    this.waterUniforms.uCamPos.value.copy(this.camera.position);
    this.waterMesh.position.x = Math.floor(this.camera.position.x / this.waterStepX) * this.waterStepX;
    this.waterMesh.position.z = Math.floor((this.camera.position.z + 125) / this.waterStepZ) * this.waterStepZ;

    // 4. Recycle Curved S-Bend Canyon Tiles in Exact Even/Odd Pairs (Zero Seams!)
    const basePairIdx = Math.floor((this.camera.position.z - 40) / CURVE_PERIOD) * 2;
    for (let i = 0; i < this.tiles.length; i++) {
      this.tiles[i].position.z = (basePairIdx + i) * TILE_LEN;
    }
    for (let i = 0; i < this.holoMats.length; i++) {
      this.holoMats[i].opacity = 0.62 + 0.14 * Math.sin(time * 2.8 + i * 2.1);
    }

    // Animate sweeping canyon searchlight beams across the twilight sky!
    for (let i = 0; i < this.searchlights.length; i++) {
      const sl = this.searchlights[i];
      sl.pivot.rotation.z = sl.side * (0.20 + Math.sin(time * 0.55 + sl.phase) * 0.24);
      sl.pivot.rotation.x = Math.cos(time * 0.42 + sl.phase) * 0.18;
    }

    // 5. Animate Drifting High-Altitude Twilight Clouds & Elevated Cyber-Traffic along S-Curve!
    const camZ = this.camera.position.z;
    for (let i = 0; i < this.clouds.length; i++) {
      const cl = this.clouds[i];
      const cz = camZ + cl.zOff;
      cl.xOff += cl.drift * dt;
      if (cl.xOff > 36) cl.xOff = -36;
      if (cl.xOff < -36) cl.xOff = 36;
      cl.sprite.position.set(bendX(cz) + cl.xOff, cl.y, cz);
    }

    for (let i = 0; i < this.trafficItems.length; i++) {
      const tr = this.trafficItems[i];
      if (tr.isCrossBridge) {
        tr.xLocal += tr.speed * dt;
        if (tr.xLocal > 18) tr.xLocal = -18;
        if (tr.xLocal < -18) tr.xLocal = 18;
        const bridgeTile = Math.floor((camZ + 20) / CURVE_PERIOD) * CURVE_PERIOD + 60;
        const zTarget = bridgeTile + (i % 2) * CURVE_PERIOD;
        tr.mesh.position.set(bendX(zTarget) + tr.xLocal, tr.y, zTarget);
      } else {
        tr.zOff += tr.speed * dt;
        if (tr.zOff < -10) tr.zOff = 155;
        if (tr.zOff > 160) tr.zOff = 4;
        const tz = camZ + tr.zOff;
        tr.mesh.position.set(bendX(tz) + tr.xLocal, tr.y, tz);
        tr.mesh.rotation.y = bendYaw(tz);
      }
    }

    // 6. Animate Energy Gates & Hazard Pylons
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
      o.group.visible = mode !== 'title';
      if (!o.group.visible) continue;
      o.strobe.rotation.y = time * 3.0;
      o.warnMat.emissiveIntensity = 1.75 + Math.sin(time * 8 + i) * 0.55;
      for (let r = 0; r < o.rings.length; r++) {
        o.rings[r].position.y = 2.6 + r * 2.5 + Math.sin(time * 3.2 + r) * 0.30;
      }
    }

    // 7. Update Holographic AI Sensor Scan Fan + 3D Bullet-Time Neural X-Ray Spline
    const targetXrayMix = xrayActive && mode !== 'title' && mode !== 'paused' ? 1.0 : 0.0;
    this.xrayVfxMix += (targetXrayMix - this.xrayVfxMix) * Math.min(1, dt * 9.5);
    this._updateSensorFan(ai, aiWx, nextGate, showSensorRays && !hideOtherInCloseup, time);
    this._updateNeuralXray({
      mix: this.xrayVfxMix,
      trajectory: xrayTrajectory,
      ai,
      aiWx,
      windForce,
      steerOut: xraySteerOut,
      nextGate,
      time,
    });

    // 8. Update High-Speed 3D Rain/Mist Streaks centered along S-bend canyon
    const posArr = this.weatherStreaks.geometry.attributes.position.array;
    const streakLen = focus.boosting ? 2.65 : 1.35;
    const windTiltX = windForce * 0.16;
    for (let i = 0; i < this.streakCount; i++) {
      const bi = i * 3;
      this.streakBase[bi] += windForce * dt * 2.1;
      this.streakBase[bi + 1] -= dt * 3.2;

      if (this.streakBase[bi + 2] < camZ - 4) {
        this.streakBase[bi + 2] = camZ + 85 + Math.random() * 25;
        this.streakBase[bi] = (Math.random() - 0.5) * 36;
        this.streakBase[bi + 1] = 1.0 + Math.random() * 15;
      } else if (this.streakBase[bi + 2] > camZ + 115) {
        this.streakBase[bi + 2] = camZ + Math.random() * 105;
      }
      if (this.streakBase[bi] < -18) this.streakBase[bi] += 36;
      if (this.streakBase[bi] > 18) this.streakBase[bi] -= 36;
      if (this.streakBase[bi + 1] < 0.6) this.streakBase[bi + 1] = 16.0;

      const sz = this.streakBase[bi + 2];
      const sx = bendX(sz) + this.streakBase[bi];
      const sy = this.streakBase[bi + 1];
      const pi = i * 6;
      posArr[pi]     = sx;
      posArr[pi + 1] = sy;
      posArr[pi + 2] = sz;
      posArr[pi + 3] = sx - windTiltX;
      posArr[pi + 4] = sy + 0.18;
      posArr[pi + 5] = sz + streakLen;
    }
    this.weatherStreaks.geometry.attributes.position.needsUpdate = true;

    // 9. Animate Gossamer 3D Golden Crosswind Filaments along S-bend canyon
    const windMag = Math.abs(windForce);
    if (windMag > 1.2) {
      const dir = Math.sign(windForce);
      this.windUniforms.uTime.value = time;
      this.windUniforms.uDir.value = dir;
      this.windUniforms.uOpacity.value = Math.min(0.62, (windMag / 7.5) * 0.62);
      for (const r of this.windRibbons) {
        r.xLocal += dir * r.speed * (windMag / 6.0) * dt;
        if (r.xLocal > 14) r.xLocal = -14;
        if (r.xLocal < -14) r.xLocal = 14;
        const wz = camZ + r.zOff;
        r.mesh.position.set(
          bendX(wz) + r.xLocal,
          r.y + Math.sin(time * 4.0 + r.phase) * 0.40,
          wz
        );
      }
      this.windGroup.visible = true;
    } else {
      this.windGroup.visible = false;
    }

    // 10. Render Real-Time Planar Mirror Ocean Reflection Pass (adaptive cadence on software/mobile GPUs)!
    this.renderFrameIdx++;
    this.avgFrameMs = this.avgFrameMs * 0.9 + dt * 1000 * 0.1;
    if (!this.lowPowerMode && (this.isSoftwareGl || (this.renderFrameIdx > 12 && this.avgFrameMs > 34))) {
      this.lowPowerMode = true;
      this.renderer.setPixelRatio(this.isSoftwareGl ? 0.65 : 1);
      this.renderer.shadowMap.enabled = false;
    }
    if (!this.lowPowerMode || (this.isSoftwareGl ? this.renderFrameIdx === 1 : this.renderFrameIdx % 4 === 1)) {
      this._renderMirrorReflection();
    }

    // 11. Update Overdrive Speed-Lines + Chromatic Aberration + Bullet-Time X-Ray Uniforms & Render!
    const targetBoostMix = !reducedMotion && focus.boosting && mode !== 'title' ? 1.0 : 0.0;
    this.boostVfxMix += (targetBoostMix - this.boostVfxMix) * Math.min(1, dt * 8.0);
    this.boostVfxPass.uniforms.uTime.value = time;
    this.boostVfxPass.uniforms.uBoost.value = this.boostVfxMix;
    this.boostVfxPass.uniforms.uImpact.value = reducedMotion ? 0 : this.impactPulse;
    this.boostVfxPass.uniforms.uXray.value = reducedMotion ? this.xrayVfxMix * 0.45 : this.xrayVfxMix;

    this.composer.render();
  }
}
