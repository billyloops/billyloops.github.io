/**
 * Wingman AI — Pass 2 Sculpted Pro-Grade 3D Interceptor Craft & Volumetric Mach Plumes
 *
 * Addresses every Pass 1 art-direction critique:
 * - True lofted tapered 3D airfoil delta wings & canted vertical tail stabilizers (zero flat slabs!)
 * - Machined multi-ring metallic turbine housings with recessed exhaust petals (zero floating collars!)
 * - Custom Fresnel + Mach shock-diamond volumetric jet exhaust shader (zero blinding white blobs!)
 * - Sleek dark clearcoat bubble canopy with zero clipping spine rails & flush wingtip nav-strobe slits
 * - Silky, slender feathered aerodynamic wingtip vapor trails
 */
import * as THREE from 'three';

/* ---------------- Custom Volumetric Mach-Diamond Jet Plume Shader ---------------- */
const PLUME_VERT = /* glsl */ `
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
`;

const PLUME_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uColor;
uniform float uBoost;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  // vUv.y = 1.0 at nozzle exit, 0.0 at trailing plume tip
  float t = clamp(vUv.y, 0.0, 1.0);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  // Soft volumetric edge falloff (Fresnel-like silhouette fade — zero hard cone edge!)
  float edge = pow(abs(dot(N, V)), 1.45);

  // Flickering supersonic Mach shock-diamond standing waves
  float shock = pow(0.5 + 0.5 * sin(t * 20.0 - uTime * 32.0), 3.0);
  float lengthFade = smoothstep(0.0, 0.35, t) * smoothstep(1.0, 0.88, t);
  float coreHeat = smoothstep(0.45, 0.96, t) * edge;

  vec3 hotWhite = vec3(0.92, 0.98, 1.0);
  vec3 col = mix(uColor * 0.95, hotWhite, clamp(coreHeat * 0.72 + shock * 0.38 * t, 0.0, 1.0));
  float alpha = edge * lengthFade * (0.48 + shock * 0.28 + uBoost * 0.22);

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
}
`;

/* ---------------- Supersonic Prandtl-Glauert Mach Vapor Condensation Cone ---------------- */
const MACH_CONE_VERT = /* glsl */ `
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
`;

const MACH_CONE_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uMix;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  // vUv.y = 1.0 at forward apex, 0.0 at aft vapor skirt
  float t = clamp(vUv.y, 0.0, 1.0);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float rim = 1.0 - abs(dot(N, V));
  float fresnel = smoothstep(0.12, 0.92, rim);

  // Feathered forward compression onset & trailing vapor dissipation (zero polygon edge!)
  float axial = smoothstep(0.0, 0.38, t) * smoothstep(1.0, 0.68, t);
  float striation = 0.65 + 0.35 * sin(vUv.x * 62.8318 + uTime * 18.0 - t * 14.0);
  float ripple = 0.75 + 0.25 * cos(t * 22.0 - uTime * 26.0);

  vec3 mist = mix(vec3(0.86, 0.95, 1.0), uTint, 0.35);
  float alpha = axial * (0.28 + fresnel * 0.72) * striation * ripple * uMix * 0.46;
  gl_FragColor = vec4(mist, clamp(alpha, 0.0, 0.55));
}
`;

/* ---------------- Lofted 3D Tapered Airfoil Wing Geometry ---------------- */
function buildLoftedWing(side = 1) {
  // 5 spanwise airfoil stations from root (x=0.42) to sleek swept wingtip (x=2.76)
  const stations = [
    { x: 0.42, zLead: 1.08, zTrail: -1.16, thick: 0.21, y: 0.03 },
    { x: 0.95, zLead: 0.72, zTrail: -1.12, thick: 0.16, y: 0.02 },
    { x: 1.65, zLead: 0.18, zTrail: -1.08, thick: 0.105, y: 0.00 },
    { x: 2.35, zLead: -0.36, zTrail: -1.08, thick: 0.062, y: -0.02 },
    { x: 2.78, zLead: -0.68, zTrail: -1.18, thick: 0.036, y: -0.04 },
  ];

  // 10-point closed symmetrical cambered airfoil cross-section around chord [0..1]
  const airfoil = [
    [0.00,  0.00],  // leading edge
    [0.14,  0.46],
    [0.36,  0.54],  // peak upper camber
    [0.68,  0.34],
    [1.00,  0.02],  // sharp trailing edge top
    [1.00, -0.02],  // sharp trailing edge bottom
    [0.68, -0.24],
    [0.36, -0.38],
    [0.14, -0.34],
    [0.00,  0.00],
  ];

  const positions = [];
  const uvs = [];
  const indices = [];
  const ringPts = airfoil.length;

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const uSpan = s / (stations.length - 1);
    for (let p = 0; p < ringPts; p++) {
      const [cFrac, yFrac] = airfoil[p];
      const z = st.zLead + (st.zTrail - st.zLead) * cFrac;
      const y = st.y + yFrac * st.thick;
      positions.push(side * st.x, y, z);
      uvs.push(uSpan * 0.65 + 0.15, cFrac * 0.7 + 0.15);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let p = 0; p < ringPts - 1; p++) {
      const a = s * ringPts + p;
      const b = a + 1;
      const c = (s + 1) * ringPts + p;
      const d = c + 1;
      if (side > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  // Cap wingtip cleanly
  const tipStart = (stations.length - 1) * ringPts;
  for (let p = 1; p < ringPts - 2; p++) {
    if (side > 0) indices.push(tipStart, tipStart + p + 1, tipStart + p);
    else indices.push(tipStart, tipStart + p, tipStart + p + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- Lofted 3D Tapered Vertical Tail Stabilizer ---------------- */
function buildLoftedFin() {
  const stations = [
    { y: 0.00, zLead: 0.05, zTrail: -0.96, thick: 0.105 },
    { y: 0.34, zLead: -0.14, zTrail: -0.98, thick: 0.072 },
    { y: 0.72, zLead: -0.38, zTrail: -1.02, thick: 0.044 },
    { y: 1.02, zLead: -0.58, zTrail: -1.06, thick: 0.024 },
  ];
  const prof = [
    [0.00,  0.00],
    [0.25,  0.50],
    [0.65,  0.38],
    [1.00,  0.00],
    [0.65, -0.38],
    [0.25, -0.50],
    [0.00,  0.00],
  ];

  const positions = [];
  const uvs = [];
  const indices = [];
  const rp = prof.length;

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const v = s / (stations.length - 1);
    for (let p = 0; p < rp; p++) {
      const [cFrac, xFrac] = prof[p];
      const z = st.zLead + (st.zTrail - st.zLead) * cFrac;
      const x = xFrac * st.thick;
      positions.push(x, st.y, z);
      uvs.push(cFrac * 0.5 + 0.25, v * 0.7 + 0.18);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let p = 0; p < rp - 1; p++) {
      const a = s * rp + p;
      const b = a + 1;
      const c = (s + 1) * rp + p;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- Sculpted Forward Canard Geometry ---------------- */
function buildLoftedCanard(side = 1) {
  const stations = [
    { x: 0.28, zLead: 1.62, zTrail: 1.12, thick: 0.065 },
    { x: 0.92, zLead: 1.30, zTrail: 1.06, thick: 0.026 },
  ];
  const prof = [
    [0.0, 0.0],
    [0.3, 0.5],
    [1.0, 0.0],
    [0.3, -0.45],
    [0.0, 0.0],
  ];
  const positions = [];
  const uvs = [];
  const indices = [];
  const rp = prof.length;
  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    for (let p = 0; p < rp; p++) {
      const [c, yf] = prof[p];
      positions.push(side * st.x, 0.02 + yf * st.thick, st.zLead + (st.zTrail - st.zLead) * c);
      uvs.push(s, c);
    }
  }
  for (let p = 0; p < rp - 1; p++) {
    const a = p;
    const b = p + 1;
    const c = rp + p;
    const d = rp + p + 1;
    if (side > 0) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Construct a Pass 2 sculpted 3D Aero-Drone Interceptor facing +Z.
 */
export function buildInterceptorCraft({ variant = 'hero', hullTex, glowTex }) {
  const isHero = variant === 'hero';
  const root = new THREE.Group();

  const accentHex = isHero ? 0x22d3ee : 0xf59e0b;
  const trimHex = isHero ? 0xea580c : 0xdb2777;

  const hullMat = new THREE.MeshStandardMaterial({
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.68,
    envMapIntensity: 1.45,
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.4,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    roughness: 0.55,
    metalness: 0.65,
    envMapIntensity: 0.9,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.30,
    metalness: 0.48,
    envMapIntensity: 1.15,
  });

  // Controlled HDR emissive (glows crisply without blowing into blinding white balls!)
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.55,
    roughness: 0.15,
    metalness: 0.1,
  });

  // 1. Sculpted Aerodynamic Fuselage
  const profile = [
    new THREE.Vector2(0.0, 2.58),
    new THREE.Vector2(0.14, 2.22),
    new THREE.Vector2(0.38, 1.52),
    new THREE.Vector2(0.62, 0.62),
    new THREE.Vector2(0.70, -0.32),
    new THREE.Vector2(0.62, -1.24),
    new THREE.Vector2(0.42, -1.82),
    new THREE.Vector2(0.0, -1.96),
  ];
  const fuseGeo = new THREE.LatheGeometry(profile, 28);
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.scale(1.14, 0.64, 1.0);
  root.add(new THREE.Mesh(fuseGeo, hullMat));

  // Machined metallic pitot nosecone
  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.50, 18), gunmetalMat);
  noseTip.rotation.x = Math.PI / 2;
  noseTip.position.set(0, 0, 2.42);
  root.add(noseTip);

  // Dorsal spine fairing strictly BEHIND the bubble canopy (z = -0.52 to -1.72 — ZERO canopy clipping!)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 1.25), gunmetalMat);
  spine.position.set(0, 0.34, -1.12);
  root.add(spine);

  const spineGlow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 1.05), glowMat);
  spineGlow.position.set(0, 0.42, -1.12);
  root.add(spineGlow);

  // 2. Dark Clearcoated Teardrop Canopy + Sculpted Interior Cockpit Seat & Pilot Silhouette
  const canopyGeo = new THREE.SphereGeometry(0.47, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  canopyGeo.scale(0.84, 0.78, 1.92);
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: isHero ? 0x061224 : 0x180922,
    roughness: 0.04,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 2.5,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.22, 0.48);
  root.add(canopy);

  // Sleek flushed dark canopy sill & twin bow frames
  const sillGeo = new THREE.TorusGeometry(0.40, 0.035, 8, 24);
  sillGeo.rotateX(Math.PI / 2);
  sillGeo.scale(0.95, 1, 2.02);
  const sill = new THREE.Mesh(sillGeo, gunmetalMat);
  sill.position.set(0, 0.23, 0.48);
  root.add(sill);

  const frameRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.025, 8, 20, Math.PI), gunmetalMat);
  frameRing.position.set(0, 0.23, 0.26);
  frameRing.scale.set(0.95, 0.88, 1);
  root.add(frameRing);

  // Sculpted cockpit headrest + subtle pilot helmet silhouette (Hero) or subtle AI neural ring
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.10), darkCarbonMat);
  seatBack.position.set(0, 0.30, 0.16);
  seatBack.rotation.x = -0.22;
  root.add(seatBack);

  let aiCoreOrb = null;
  if (isHero) {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.26, metalness: 0.42 })
    );
    helmet.position.set(0, 0.36, 0.38);
    root.add(helmet);
    // Subtle dark reflective flight visor (no glowing pill!)
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 12, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.34),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.8 })
    );
    visor.position.set(0, 0.36, 0.42);
    root.add(visor);
  } else {
    aiCoreOrb = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 18), glowMat);
    aiCoreOrb.position.set(0, 0.36, 0.42);
    root.add(aiCoreOrb);
  }

  // 3. Lofted Tapered Airfoil Delta Wings + Animated Banking Elevons + Forward Canards + Wingtip Fences
  const elevons = [];
  for (const side of [-1, 1]) {
    root.add(new THREE.Mesh(buildLoftedWing(side), hullMat));
    root.add(new THREE.Mesh(buildLoftedCanard(side), gunmetalMat));

    // Animated trailing-edge control surface (deflects realistically with pitch & roll!)
    const elevon = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.042, 0.24), gunmetalMat);
    elevon.position.set(side * 1.66, -0.01, -1.16);
    root.add(elevon);
    elevons.push({ mesh: elevon, side });

    // Sleek canted aerodynamic wingtip fence (tapered, seated flush at wingtip)
    const tipFence = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.56), gunmetalMat);
    tipFence.position.set(side * 2.78, 0.08, -0.94);
    tipFence.rotation.z = side * -0.28;
    root.add(tipFence);

    // Razor-thin flush LED nav-strobe slit (replaces giant lightbulb sphere!)
    const navCol = side < 0 ? 0xff3b5c : 0x22d3ee;
    const navMat = new THREE.MeshStandardMaterial({
      color: navCol,
      emissive: new THREE.Color(navCol),
      emissiveIntensity: 2.0,
    });
    const navSlit = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.04, 0.22), navMat);
    navSlit.position.set(side * 2.83, 0.22, -0.88);
    navSlit.rotation.z = side * -0.28;
    root.add(navSlit);
  }

  // 4. Twin Lofted Tapered Canted Vertical Tail-Fins
  const finGeo = buildLoftedFin();
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(side * 0.58, 0.16, -0.68);
    fin.rotation.z = side * -0.28;
    root.add(fin);
  }

  // 5. Twin Machined Stepped Turbine Nacelles + Exhaust Petals + Volumetric Mach-Diamond Plumes
  const rotors = [];
  const plumes = [];
  const plumeUniformsList = [];
  const flares = [];

  const mainShroudGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.56, 22, 1, false);
  mainShroudGeo.rotateX(Math.PI / 2);
  const intakeLipGeo = new THREE.TorusGeometry(0.285, 0.042, 10, 24);
  const exhaustRingGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.34, 20, 1, true);
  exhaustRingGeo.rotateX(Math.PI / 2);
  const innerChamberGeo = new THREE.CylinderGeometry(0.20, 0.22, 0.30, 16, 1, false);
  innerChamberGeo.rotateX(Math.PI / 2);

  // Tapered open-ended cylinder for smooth volumetric Mach-diamond exhaust plume
  const plumeGeo = new THREE.CylinderGeometry(0.20, 0.03, 1.95, 18, 12, true);
  plumeGeo.rotateX(-Math.PI / 2);
  plumeGeo.translate(0, 0, -0.975);

  const plumeColor = new THREE.Color(accentHex);

  for (const side of [-1, 1]) {
    const nx = side * 0.68;
    const ny = -0.02;
    const nz = -0.82;

    // Main brushed gunmetal turbine housing
    const shroud = new THREE.Mesh(mainShroudGeo, gunmetalMat);
    shroud.position.set(nx, ny, nz);
    root.add(shroud);

    // Sculpted flush forward intake lip + recessed dark intake duct
    const lip = new THREE.Mesh(intakeLipGeo, gunmetalMat);
    lip.position.set(nx, ny, nz + 0.78);
    root.add(lip);

    const accentStripe = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 8, 22), trimMat);
    accentStripe.position.set(nx, ny, nz + 0.42);
    root.add(accentStripe);

    // Recessed dark exhaust chamber & stepped outer nozzle shroud
    const exhaustShroud = new THREE.Mesh(exhaustRingGeo, gunmetalMat);
    exhaustShroud.position.set(nx, ny, nz - 0.90);
    root.add(exhaustShroud);

    const chamber = new THREE.Mesh(innerChamberGeo, darkCarbonMat);
    chamber.position.set(nx, ny, nz - 0.80);
    root.add(chamber);

    // 8 Machined metallic vectoring exhaust petals around nozzle perimeter!
    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.26), gunmetalMat);
      petal.position.set(
        nx + Math.cos(ang) * 0.255,
        ny + Math.sin(ang) * 0.255,
        nz - 1.00
      );
      petal.rotation.z = ang + Math.PI / 2;
      root.add(petal);
    }

    // Crisp recessed glowing afterburner stator ring (controlled HDR so petals stay sharp!)
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 8, 20), glowMat);
    glowRing.position.set(nx, ny, nz - 0.96);
    root.add(glowRing);

    // Spinning recessed turbine fan blades
    const fanGroup = new THREE.Group();
    fanGroup.position.set(nx, ny, nz - 0.92);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.018), glowMat);
      blade.rotation.z = (b / 6) * Math.PI;
      fanGroup.add(blade);
    }
    root.add(fanGroup);
    rotors.push(fanGroup);

    // Custom Volumetric Fresnel + Mach-Diamond Exhaust Plume
    const pUniforms = {
      uTime: { value: 0 },
      uColor: { value: plumeColor.clone() },
      uBoost: { value: 0 },
    };
    const plumeMat = new THREE.ShaderMaterial({
      vertexShader: PLUME_VERT,
      fragmentShader: PLUME_FRAG,
      uniforms: pUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
    plumeMesh.position.set(nx, ny, nz - 1.00);
    root.add(plumeMesh);
    plumes.push(plumeMesh);
    plumeUniformsList.push(pUniforms);

    // Subtle controlled nozzle glow (preserves sharp turbine petals & circular bezel!)
    const flareMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: accentHex,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.position.set(nx, ny, nz - 1.06);
    flare.scale.set(0.68, 0.68, 1);
    root.add(flare);
    flares.push(flare);
  }

  const engineLight = new THREE.PointLight(accentHex, 2.6, 15, 1.8);
  engineLight.position.set(0, -0.1, -1.85);
  root.add(engineLight);

  // 6. Supersonic Prandtl-Glauert Mach Vapor Condensation Cone + Afterburner Plasma Halo
  const machUniforms = {
    uTime: { value: 0 },
    uMix: { value: 0 },
    uTint: { value: new THREE.Color(accentHex) },
  };
  const machConeGeo = new THREE.ConeGeometry(2.05, 2.35, 32, 1, true);
  machConeGeo.rotateX(Math.PI / 2); // Apex forward (+Z), vapor skirt aft (-Z) over delta wings
  const machConeMat = new THREE.ShaderMaterial({
    vertexShader: MACH_CONE_VERT,
    fragmentShader: MACH_CONE_FRAG,
    uniforms: machUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const machCone = new THREE.Mesh(machConeGeo, machConeMat);
  machCone.position.set(0, 0.04, -0.12);
  machCone.visible = false;
  root.add(machCone);

  const shockHaloMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockHalo = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.026, 8, 28), shockHaloMat);
  shockHalo.position.set(0, -0.02, -1.86);
  shockHalo.visible = false;
  root.add(shockHalo);

  let boostMix = 0;

  return {
    root,
    hullMat,
    rotors,
    plumes,
    flares,
    engineLight,
    aiCoreOrb,
    machCone,
    update(drone, time) {
      root.position.set(drone.x, drone.y, drone.z);
      root.rotation.set(drone.pitch, 0, drone.roll);

      // Deflect wing elevons realistically with banking roll & climb pitch
      for (const el of elevons) {
        el.mesh.rotation.x = drone.pitch * 0.9 + el.side * drone.roll * 0.65;
      }

      for (let i = 0; i < rotors.length; i++) {
        rotors[i].rotation.z = time * (drone.boosting ? 28 : 14) * (i % 2 ? 1 : -1);
      }

      const targetMix = drone.boosting ? 1.0 : 0.0;
      boostMix += (targetMix - boostMix) * 0.16;

      const boostScale = drone.boosting ? 1.85 : 0.92;
      const flicker = 0.92 + 0.10 * Math.sin(time * 42) + 0.05 * Math.cos(time * 73);
      for (let i = 0; i < plumes.length; i++) {
        plumes[i].scale.set(
          drone.boosting ? 1.18 : 0.94,
          drone.boosting ? 1.18 : 0.94,
          boostScale * flicker
        );
        plumeUniformsList[i].uTime.value = time;
        plumeUniformsList[i].uBoost.value = boostMix;
      }
      for (const fl of flares) {
        const s = (drone.boosting ? 1.12 : 0.65) * flicker;
        fl.scale.set(s, s, 1);
      }
      engineLight.intensity = 2.4 + boostMix * 3.0;

      // Animate supersonic Mach vapor cone & twin-exhaust plasma halo
      if (boostMix > 0.02) {
        machCone.visible = true;
        machUniforms.uTime.value = time;
        machUniforms.uMix.value = boostMix;
        const pulse = 0.96 + 0.06 * Math.sin(time * 28.0);
        machCone.scale.set(pulse, pulse * 0.82, 0.85 + boostMix * 0.30);

        shockHalo.visible = true;
        const hScale = 0.88 + boostMix * 0.24 + 0.05 * Math.sin(time * 36.0);
        shockHalo.scale.set(hScale, hScale * 0.72, 1);
        shockHaloMat.opacity = boostMix * 0.34;
      } else {
        machCone.visible = false;
        shockHalo.visible = false;
      }

      if (aiCoreOrb) {
        aiCoreOrb.rotation.y = time * 2.2;
        aiCoreOrb.rotation.x = time * 1.4;
      }

      if (drone.hitFlash > 0) {
        hullMat.emissive.setHex(0xff2244);
        hullMat.emissiveIntensity = drone.hitFlash * 1.8;
      } else {
        hullMat.emissive.setHex(0x000000);
        hullMat.emissiveIntensity = 0;
      }
    },
  };
}

/**
 * Slender Feathered Aerodynamic Wingtip Contrail Ribbon.
 */
export class RibbonTrail {
  constructor(maxPoints = 32, width = 0.13, colorHex = 0x22d3ee, trailTex = null) {
    this.maxPoints = maxPoints;
    this.width = width;
    this.points = [];

    const positions = new Float32Array(maxPoints * 2 * 3);
    const uvs = new Float32Array(maxPoints * 2 * 2);
    const colors = new Float32Array(maxPoints * 2 * 3);
    const indices = [];
    for (let i = 0; i < maxPoints; i++) {
      const u = i / (maxPoints - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.geo.setIndex(indices);
    this.baseColor = new THREE.Color(colorHex);

    const mat = new THREE.MeshBasicMaterial({
      map: trailTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
  }

  clear() {
    this.points.length = 0;
    this.geo.setDrawRange(0, 0);
  }

  push(x, y, z, roll = 0, boost = false) {
    this.points.push({ x, y, z, roll, boost });
    if (this.points.length > this.maxPoints) this.points.shift();
    const n = this.points.length;
    if (n < 2) {
      this.geo.setDrawRange(0, 0);
      return;
    }

    const pos = this.geo.attributes.position.array;
    const col = this.geo.attributes.color.array;
    const br = this.baseColor.r;
    const bg = this.baseColor.g;
    const bb = this.baseColor.b;

    for (let i = 0; i < n; i++) {
      const p = this.points[i];
      const t = i / (n - 1);
      const tipTaper = i === n - 1 ? 0.45 : 1.0;
      const halfW = this.width * (0.14 + 0.86 * t) * tipTaper * (p.boost ? 1.35 : 1.0);
      const rx = Math.cos(p.roll) * halfW;
      const ry = Math.sin(p.roll) * halfW;

      const idx = i * 6;
      pos[idx]     = p.x - rx;
      pos[idx + 1] = p.y - ry;
      pos[idx + 2] = p.z;
      pos[idx + 3] = p.x + rx;
      pos[idx + 4] = p.y + ry;
      pos[idx + 5] = p.z;

      const fade = Math.pow(t, 2.4) * (p.boost ? 0.92 : 0.62);
      col[idx]     = br * fade;
      col[idx + 1] = bg * fade;
      col[idx + 2] = bb * fade;
      col[idx + 3] = br * fade;
      col[idx + 4] = bg * fade;
      col[idx + 5] = bb * fade;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
  }
}
