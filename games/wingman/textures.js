/**
 * Wingman AI — Pass 2 Studio-Grade Procedural PBR Texture & Normal Map Generator
 *
 * - High-resolution seamless 512x512 ocean wave normal map (zero blurry 2D noise!)
 * - Disciplined cyberpunk megacity skyscraper curtain walls (dense horizontal cool glass
 *   bands + metallic mullions + sparse amber offices — zero rainbow confetti!)
 * - Brushed aerospace titanium hull albedo, bump, and roughness maps
 * - Crisp angular columnar basalt rock albedo, bump, and wet-waterline roughness maps
 * - Feathered aerodynamic vapor-trail & turbulent sea-spray textures
 */
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function configureTex(tex, repeatX = 1, repeatY = 1, srgb = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Twilight-aurora studio environment map for crisp metallic hull & clearcoat canopy speculars.
 */
export function createTwilightEnvMap(renderer) {
  const { canvas, ctx } = makeCanvas(512, 256);
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0.0, '#040917');
  sky.addColorStop(0.26, '#0d2044');
  sky.addColorStop(0.45, '#194d72');
  sky.addColorStop(0.50, '#44b4d4');
  sky.addColorStop(0.55, '#341d52');
  sky.addColorStop(0.74, '#0b1830');
  sky.addColorStop(1.0, '#030712');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);

  const addBand = (x, y, rx, ry, col) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  addBand(256, 118, 180, 34, 'rgba(100, 232, 255, 0.85)');
  addBand(126, 74, 130, 28, 'rgba(45, 224, 188, 0.65)');
  addBand(384, 82, 135, 30, 'rgba(195, 76, 228, 0.58)');
  addBand(256, 38, 210, 28, 'rgba(180, 222, 255, 0.34)');

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Tileable 256x256 high-frequency multi-directional ocean ripple normal map.
 * Periodic integer harmonics guarantee 100% seamless wrapping with razor-sharp
 * glistening specular water facets at every viewing distance!
 */
export function createWaterNormalMap() {
  const size = 256;
  const hMap = new Float32Array(size * size);
  const tau = Math.PI * 2;

  // Deterministic multi-octave periodic wave harmonics (exact integer wave numbers -> seamless tile!)
  const waves = [
    { fx: 2, fy: 3, amp: 0.34, ph: 0.4 },
    { fx: -4, fy: 2, amp: 0.24, ph: 1.7 },
    { fx: 5, fy: -5, amp: 0.18, ph: 2.9 },
    { fx: -7, fy: -4, amp: 0.13, ph: 0.8 },
    { fx: 9, fy: 6, amp: 0.10, ph: 4.1 },
    { fx: -11, fy: 8, amp: 0.075, ph: 2.2 },
    { fx: 14, fy: -12, amp: 0.055, ph: 5.3 },
    { fx: -17, fy: -15, amp: 0.042, ph: 1.1 },
    { fx: 23, fy: 19, amp: 0.030, ph: 3.6 },
    { fx: -29, fy: 24, amp: 0.022, ph: 0.5 },
  ];

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0;
      for (let i = 0; i < waves.length; i++) {
        const w = waves[i];
        const a = (u * w.fx + v * w.fy) * tau + w.ph;
        // Sharpened trochoidal wave crest (sin + 0.25*sin(2a)) for crisp real water facets!
        h += (Math.sin(a) + 0.26 * Math.sin(2.0 * a - 0.6)) * w.amp;
      }
      hMap[y * size + x] = h;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (hMap[y * size + xp] - hMap[y * size + xm]) * strength;
      const dy = (hMap[yp * size + x] - hMap[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Aerospace brushed-titanium hull PBR maps with disciplined squadron livery,
 * crisp recessed panel seams, and subtle satin-to-matte roughness contrast.
 */
export function createHullTextures(variant = 'hero') {
  const w = 512;
  const h = 512;
  const alb = makeCanvas(w, h);
  const bump = makeCanvas(w, h);
  const rough = makeCanvas(w, h);

  const isHero = variant === 'hero';
  const baseGrad = alb.ctx.createLinearGradient(0, 0, 0, h);
  if (isHero) {
    baseGrad.addColorStop(0.0, '#101d35');
    baseGrad.addColorStop(0.16, '#d6e3f0');
    baseGrad.addColorStop(0.58, '#9cb4ce');
    baseGrad.addColorStop(0.84, '#1c2f4d');
    baseGrad.addColorStop(1.0, '#0c1628');
  } else {
    baseGrad.addColorStop(0.0, '#181228');
    baseGrad.addColorStop(0.16, '#ecc368');
    baseGrad.addColorStop(0.56, '#b87f24');
    baseGrad.addColorStop(0.84, '#2d1c3d');
    baseGrad.addColorStop(1.0, '#120d20');
  }
  alb.ctx.fillStyle = baseGrad;
  alb.ctx.fillRect(0, 0, w, h);

  // Fine brushed aerospace grain
  for (let i = 0; i < 3600; i++) {
    const x = (i * 73) % w;
    const y = (i * 131 + Math.floor(i / 11) * 17) % h;
    alb.ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(5,10,22,0.045)';
    alb.ctx.fillRect(x, y, 1, 16);
  }

  // Clean twin squadron accent stripes + charcoal wing root panel
  alb.ctx.fillStyle = isHero ? '#0c1a30' : '#181024';
  alb.ctx.fillRect(0, 96, w, 12);
  alb.ctx.fillStyle = isHero ? '#0ea5e9' : '#db2777';
  alb.ctx.fillRect(0, 112, w, 18);
  alb.ctx.fillStyle = isHero ? '#ea580c' : '#38bdf8';
  alb.ctx.fillRect(0, 134, w, 7);

  alb.ctx.fillStyle = isHero ? '#0d192e' : '#171026';
  alb.ctx.fillRect(0, 392, w, 36);
  alb.ctx.fillStyle = isHero ? '#38bdf8' : '#f59e0b';
  alb.ctx.fillRect(0, 430, w, 5);

  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, w, h);
  rough.ctx.fillStyle = '#4e4e4e'; // Satin painted aerospace finish (~0.30)
  rough.ctx.fillRect(0, 0, w, h);

  // Matte tactical nosecone & rear thruster diffuser zones
  rough.ctx.fillStyle = '#9e9e9e';
  rough.ctx.fillRect(0, 0, w, 82);
  rough.ctx.fillRect(0, 412, w, 100);

  const drawSeam = (x1, y1, x2, y2, alpha = 0.30) => {
    alb.ctx.strokeStyle = `rgba(6, 12, 24, ${alpha})`;
    alb.ctx.lineWidth = 1.5;
    alb.ctx.beginPath();
    alb.ctx.moveTo(x1, y1);
    alb.ctx.lineTo(x2, y2);
    alb.ctx.stroke();

    bump.ctx.strokeStyle = '#3c3c3c';
    bump.ctx.lineWidth = 2;
    bump.ctx.beginPath();
    bump.ctx.moveTo(x1, y1);
    bump.ctx.lineTo(x2, y2);
    bump.ctx.stroke();
  };

  [86, 192, 304, 392].forEach((y) => drawSeam(0, y, w, y, 0.34));
  [128, 256, 384].forEach((x) => drawSeam(x, 86, x, 392, 0.22));

  bump.ctx.fillStyle = '#a8a8a8';
  alb.ctx.fillStyle = 'rgba(8, 14, 28, 0.28)';
  [86, 192, 304].forEach((y) => {
    for (let x = 20; x < w; x += 28) {
      bump.ctx.fillRect(x, y - 5, 2, 2);
      alb.ctx.fillRect(x, y - 5, 2, 2);
    }
  });

  return {
    map: configureTex(new THREE.CanvasTexture(alb.canvas), 1, 1, true),
    bumpMap: configureTex(new THREE.CanvasTexture(bump.canvas), 1, 1, false),
    roughnessMap: configureTex(new THREE.CanvasTexture(rough.canvas), 1, 1, false),
  };
}

/**
 * Disciplined AAA Cyberpunk Megacity Skyscraper Facade (matching assets/wingman/cover.webp!).
 * Dense, fine-scale horizontal glass curtain-wall strips, brushed slate-steel mullions
 * that catch twilight rim light (NOT pitch-black boxes!), cool steel-blue/ice-cyan office bands
 * with sparse muted warm-amber accents — ZERO rainbow confetti squares!
 */
export function createBuildingTextures(variant = 0) {
  const w = 512;
  const h = 512;
  const alb = makeCanvas(w, h);
  const em = makeCanvas(w, h);
  const rough = makeCanvas(w, h);

  // Subtle metallic blue-slate concrete/steel facade (catches directional rim light cleanly!)
  alb.ctx.fillStyle = variant === 0 ? '#18243b' : variant === 1 ? '#1b2038' : '#15263a';
  alb.ctx.fillRect(0, 0, w, h);
  em.ctx.fillStyle = '#000000';
  em.ctx.fillRect(0, 0, w, h);
  rough.ctx.fillStyle = '#888888';
  rough.ctx.fillRect(0, 0, w, h);

  // Vertical architectural structural ribs (4 heavy piers per facade)
  const ribW = 14;
  for (let rx = 0; rx < w; rx += 128) {
    alb.ctx.fillStyle = '#0f182a';
    alb.ctx.fillRect(rx, 0, ribW, h);
    alb.ctx.fillStyle = 'rgba(110, 170, 220, 0.12)';
    alb.ctx.fillRect(rx + ribW, 0, 3, h);
    rough.ctx.fillStyle = '#a8a8a8';
    rough.ctx.fillRect(rx, 0, ribW, h);
  }

  // Dense, realistic high-rise floor bands (32 narrow horizontal stories!)
  const rows = 32;
  const cols = variant === 2 ? 16 : 14;
  const cellH = h / rows;
  const cellW = w / cols;

  // Disciplined cohesive architectural window lighting palettes (cool ice/slate + sparse warm amber)
  const palettes = [
    ['#67d6f2', '#93c5fd', '#bae6fd', '#d6e8f8', '#f6c881'],
    ['#7dd3fc', '#93c5fd', '#c7d2fe', '#a5f3fc', '#eab676'],
    ['#5eead4', '#7dd3fc', '#bae6fd', '#cbd5e1', '#f3c178'],
  ];
  const pal = palettes[variant % palettes.length];

  let seed = 104729 + variant * 7919;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const ry = r * cellH;
    // Horizontal steel spandrel ledge
    alb.ctx.fillStyle = '#0d1524';
    alb.ctx.fillRect(0, ry, w, 4);

    // Mechanical equipment louver floor every 10th story
    if (r % 10 === 0) {
      alb.ctx.fillStyle = '#111b2e';
      alb.ctx.fillRect(0, ry + 4, w, cellH - 4);
      if (rnd() > 0.45) {
        em.ctx.fillStyle = variant === 1 ? '#38bdf8' : '#22d3ee';
        em.ctx.globalAlpha = 0.55;
        em.ctx.fillRect(18, ry + cellH * 0.48, w - 36, 2);
        em.ctx.globalAlpha = 1.0;
      }
      continue;
    }

    // Whole-floor office ribbon occupancy (realistic clustered horizontal bands, not random confetti!)
    const floorLitProb = rnd() < 0.35 ? 0.52 : 0.14;
    let stripActive = rnd() < floorLitProb;
    let stripCol = pal[Math.floor(rnd() * (pal.length - 1))];
    if (rnd() < 0.14) stripCol = pal[pal.length - 1]; // Sparse warm amber desk glow

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 3;
      const wy = ry + 5;
      const ww = cellW - 5;
      const wh = cellH - 7;

      // Skip directly over heavy structural vertical piers
      if ((wx % 128) < ribW) continue;

      // Glass panes have low roughness -> catch twilight reflections!
      rough.ctx.fillStyle = '#1d1d1d';
      rough.ctx.fillRect(wx, wy, ww, wh);

      // Coherent office suites (2-4 adjacent bays lit together!)
      if (rnd() < 0.24) {
        stripActive = rnd() < floorLitProb;
        if (stripActive) {
          stripCol = rnd() < 0.14 ? pal[pal.length - 1] : pal[Math.floor(rnd() * (pal.length - 1))];
        }
      }

      if (stripActive) {
        const br = 0.26 + rnd() * 0.44;
        alb.ctx.fillStyle = stripCol;
        alb.ctx.globalAlpha = 0.65;
        alb.ctx.fillRect(wx, wy, ww, wh);
        alb.ctx.globalAlpha = 1.0;

        em.ctx.globalAlpha = br;
        em.ctx.fillStyle = stripCol;
        em.ctx.fillRect(wx, wy, ww, wh);
        // Subtle venetian blind / ceiling recess shadow
        em.ctx.globalAlpha = 0.52;
        em.ctx.fillStyle = '#060c18';
        em.ctx.fillRect(wx, wy + wh * 0.55, ww, wh * 0.45);
        em.ctx.globalAlpha = 1.0;
      } else {
        // Dark reflective twilight blue-gray glass
        alb.ctx.fillStyle = '#1b2c49';
        alb.ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  return {
    map: configureTex(new THREE.CanvasTexture(alb.canvas), 1, 2.2, true),
    emissiveMap: configureTex(new THREE.CanvasTexture(em.canvas), 1, 2.2, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(rough.canvas), 1, 2.2, false),
  };
}

/**
 * Crisp stratified columnar basalt cliff texture + high-detail bump + wet-waterline roughness map.
 */
export function createCliffTextures() {
  const w = 512;
  const h = 512;
  const alb = makeCanvas(w, h);
  const bump = makeCanvas(w, h);
  const rough = makeCanvas(w, h);

  // UV.y = 0 at top ridge (frosted sapphire-slate), UV.y = 1 at bottom waterline (wet dark basalt)
  const grad = alb.ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#3a5780');
  grad.addColorStop(0.28, '#213554');
  grad.addColorStop(0.72, '#132138');
  grad.addColorStop(1.0, '#070e1c');
  alb.ctx.fillStyle = grad;
  alb.ctx.fillRect(0, 0, w, h);

  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, w, h);

  const rGrad = rough.ctx.createLinearGradient(0, 0, 0, h);
  rGrad.addColorStop(0.0, '#d2d2d2');
  rGrad.addColorStop(0.76, '#b4b4b4');
  rGrad.addColorStop(1.0, '#2e2e2e'); // Glossy wet basalt at shoreline!
  rough.ctx.fillStyle = rGrad;
  rough.ctx.fillRect(0, 0, w, h);

  let s = 424242;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Vertical columnar basalt fractures + crisp diagonal glacial/geological striations
  for (let x = 0; x < w; x += 22) {
    const shade = rnd();
    alb.ctx.fillStyle = shade > 0.5 ? 'rgba(130, 185, 238, 0.08)' : 'rgba(4, 8, 18, 0.22)';
    alb.ctx.fillRect(x, 0, 10 + rnd() * 14, h);
    bump.ctx.fillStyle = shade > 0.5 ? '#9c9c9c' : '#525252';
    bump.ctx.fillRect(x, 0, 3, h);
  }

  for (let i = 0; i < 680; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rw = 12 + rnd() * 52;
    const rh = 6 + rnd() * 28;
    const light = rnd();
    alb.ctx.fillStyle =
      light > 0.72
        ? `rgba(145, 200, 245, ${0.09 + rnd() * 0.14})`
        : `rgba(3, 7, 16, ${0.18 + rnd() * 0.26})`;
    alb.ctx.beginPath();
    alb.ctx.moveTo(x, y);
    alb.ctx.lineTo(x + rw, y + (rnd() - 0.5) * 10);
    alb.ctx.lineTo(x + rw * 0.85, y + rh);
    alb.ctx.lineTo(x - rw * 0.1, y + rh * 0.9);
    alb.ctx.closePath();
    alb.ctx.fill();

    const bv = Math.floor(42 + light * 168);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bump.ctx.fillRect(x, y, rw * 0.7, rh * 0.55);
  }

  return {
    map: configureTex(new THREE.CanvasTexture(alb.canvas), 1, 1, true),
    bumpMap: configureTex(new THREE.CanvasTexture(bump.canvas), 1, 1, false),
    roughnessMap: configureTex(new THREE.CanvasTexture(rough.canvas), 1, 1, false),
  };
}

/**
 * Soft radial glow sprite for sparks, beacons, and reticle flares.
 */
export function createGlowSpriteTexture(inner = '#ffffff', mid = '#38bdf8') {
  const { canvas, ctx } = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 62);
  g.addColorStop(0.0, inner);
  g.addColorStop(0.22, mid);
  g.addColorStop(0.54, 'rgba(34, 211, 238, 0.10)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Silky feathered vapor-trail texture for aerodynamic wingtip contrails.
 */
export function createRibbonTrailTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.30, 'rgba(255, 255, 255, 0.32)');
  g.addColorStop(0.50, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.70, 'rgba(255, 255, 255, 0.32)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Turbulent frothy sea-spray mist sprite for low-altitude rooster-tail ocean wakes.
 */
export function createSpraySpriteTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  for (let i = 0; i < 26; i++) {
    const ox = 64 + Math.cos(i * 2.3) * (6 + (i % 5) * 7.5);
    const oy = 64 + Math.sin(i * 1.9) * (6 + (i % 4) * 7.5);
    const r = 10 + (i % 5) * 6;
    const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, r);
    g.addColorStop(0, 'rgba(220, 245, 255, 0.34)');
    g.addColorStop(0.5, 'rgba(145, 212, 248, 0.14)');
    g.addColorStop(1, 'rgba(90, 175, 225, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sleek translucent cyberpunk holographic skyscraper banner texture (disciplined cyan/magenta/amber).
 */
export function createHoloBillboardTexture(variant = 0) {
  const { canvas, ctx } = makeCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);

  const primary = variant === 0 ? '#22d3ee' : variant === 1 ? '#f472b6' : '#fbbf24';
  const secondary = variant === 0 ? '#38bdf8' : variant === 1 ? '#38bdf8' : '#22d3ee';

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, 'rgba(8, 20, 42, 0.14)');
  bg.addColorStop(0.5, 'rgba(12, 32, 62, 0.50)');
  bg.addColorStop(1, 'rgba(8, 20, 42, 0.14)');
  ctx.fillStyle = bg;
  ctx.fillRect(10, 10, 236, 492);

  ctx.strokeStyle = primary;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 484);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let y = 18; y < 494; y += 8) {
    ctx.fillRect(16, y, 224, 2);
  }

  ctx.save();
  ctx.translate(128, 150);
  ctx.strokeStyle = primary;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * 62;
    const y = Math.sin(a) * 62;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(22, 16);
  ctx.lineTo(0, 8);
  ctx.lineTo(-22, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const labels = ['AERO // 07', 'NEURAL BAY', 'ECHO FJORD'];
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labels[variant % labels.length], 128, 282);

  ctx.fillStyle = secondary;
  for (let i = 0; i < 12; i++) {
    const bh = 18 + Math.abs(Math.sin(i * 1.1 + variant)) * 78;
    ctx.fillRect(36 + i * 16, 410 - bh, 10, bh);
  }

  ctx.fillStyle = primary;
  ctx.fillRect(32, 434, 192, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
