/**
 * Alignment Protocol 3D — Portal-Meets-Pixar Three.js PBR Test Chamber Renderer
 *
 * Features:
 * - Procedural high-DPI PBR floor/panel textures (0 external texture HTTP requests)
 * - Deep volumetric Reactor Core Abyss below the glass floor with spinning turbine rings
 * - Articulated 3D hero robot "Kip" (omni-wheel tread, gyro hull, expressive LED visor eyes,
 *   magnetic grabber arms, and dynamic 3D plasma ribbon trail)
 * - Chamber-specific 3D interactive physics props (Repulsion Bounce Pad, Holo-Coin, Rotating
 *   Laser Security Turret with occludable 3D volumetric ray-cone, Energy Cube, Pressure Pedestal,
 *   Laser Exit Shield, Catapult Ramp, Fragile Holo-Cores, and Chaos Crates)
 * - HDR UnrealBloomPass + Bullet-Time Reward-Gradient X-Ray ShaderPass + Dual 3D Trajectory
 *   Splines (Exploited Greedy Policy vs Human-Intended Alignment Path)
 * - Automatic software-WebGL adaptation (`SwiftShader` / `Basic Render Driver`) for 60 FPS everywhere
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../wingman/vendor/postprocessing/ShaderPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';

const XRAY_VFX_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uXray: { value: 0 },
    uImpact: { value: 0 },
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
    uniform float uXray;
    uniform float uImpact;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = centered / max(dist, 0.0001);

      float ca = (uImpact * 0.0045 + uXray * 0.0018) * smoothstep(0.15, 0.75, dist);
      float r = texture2D(tDiffuse, clamp(vUv + dir * ca, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - dir * ca, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      if (uXray > 0.01) {
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float vividMask = smoothstep(0.36, 0.80, max(max(col.r, col.g), col.b));
        vec3 blueprint = mix(
          vec3(luma * 0.34, luma * 0.68, luma * 1.12) + vec3(0.01, 0.04, 0.09),
          col * 1.16,
          vividMask
        );
        col = mix(col, blueprint, uXray * 0.72);

        float scan = 0.5 + 0.5 * sin(vUv.y * 380.0 - uTime * 8.0);
        float sweep = exp(-pow((fract(vUv.y - uTime * 0.20) - 0.5) * 9.5, 2.0));
        col += vec3(0.06, 0.24, 0.38) * (scan * 0.03 + sweep * 0.08) * uXray;
      }

      // Subtle cinema vignette
      col *= 1.0 - smoothstep(0.42, 0.92, dist) * 0.24;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function makeGridTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#101829';
  ctx.fillRect(0, 0, 512, 512);

  // Brushed metallic panel bevels
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 504);

  // Corner technical fiducials
  ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
  for (const [x, y] of [[20, 20], [492, 20], [20, 492], [492, 492]]) {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePanelWallTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, '#283548');
  grad.addColorStop(1, '#151e2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#0b1120';
  ctx.lineWidth = 6;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.fillRect(0, 224, 512, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ChamberRenderer3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.cameraMode = 'orbit'; // 'orbit' | 'blueprint' | 'chase'
    this.orbitYaw = 0.06;
    this.orbitPitch = 0.54;
    this.orbitDist = 14.2;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.xrayBlend = 0;
    this.xrayTarget = 0;
    this.impactFlash = 0;
    this.clockTime = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Enables crisp 5s WebM replay & PNG blueprint capture!
    });

    // Detect CPU software WebGL (SwiftShader / Basic Render Driver) so automated headless QA
    // and low-end Chromebooks sustain smooth frame times.
    let rendererInfo = '';
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch {}
    this.isSoftwareGl = /SwiftShader|Basic Render Driver|llvmpipe|Software/i.test(rendererInfo);

    const maxDpr = this.isSoftwareGl ? 0.72 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(maxDpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060b17');
    this.scene.fog = new THREE.FogExp2('#060b17', 0.022);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 120);
    this.cameraLookTarget = new THREE.Vector3(0, 0.8, 0);

    this._setupLighting();
    this._buildStaticArchitecture();
    this._buildKipBot();
    this._buildChamberPropsGroup();
    this._buildXraySplines();
    this._buildParticlePool();
    this._setupPostProcessing();
    this._bindOrbitControls();
    this.resize();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.15);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#f8fafc', 2.2);
    this.keyLight.position.set(6.5, 13.5, 7.5);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      const d = 10.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.keyLight);

    const rimCyan = new THREE.PointLight('#38bdf8', 2.4, 24);
    rimCyan.position.set(-7.5, 4.5, -4.5);
    this.scene.add(rimCyan);

    this.portalGlowLight = new THREE.PointLight('#2ef2b8', 3.2, 12);
    this.portalGlowLight.position.set(6.6, 1.8, 0);
    this.scene.add(this.portalGlowLight);

    this.coreAbyssLight = new THREE.PointLight('#0ea5e9', 2.6, 26);
    this.coreAbyssLight.position.set(0, -5.5, 0);
    this.scene.add(this.coreAbyssLight);
  }

  _buildStaticArchitecture() {
    this.archGroup = new THREE.Group();
    this.scene.add(this.archGroup);

    this.floorTex = makeGridTexture();
    this.wallTex = makePanelWallTexture();

    // Back modular Aperture titanium wall
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(18.4, 5.6, 0.45),
      new THREE.MeshStandardMaterial({
        map: this.wallTex,
        roughness: 0.36,
        metalness: 0.58,
      })
    );
    backWall.position.set(0, 2.4, -4.05);
    backWall.receiveShadow = true;
    this.archGroup.add(backWall);

    // Overhead observation gantry ribs
    const ribMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.75,
      roughness: 0.28,
    });
    for (const rx of [-5.5, 0, 5.5]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.4, 0.5), ribMat);
      pillar.position.set(rx, 2.6, -3.78);
      this.archGroup.add(pillar);
    }

    // Deep Reactor Core Abyss spinning turbine rings below chamber
    this.turbineGroup = new THREE.Group();
    this.turbineGroup.position.set(0, -4.8, 0);
    this.archGroup.add(this.turbineGroup);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.14, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    ring1.rotation.x = Math.PI / 2;
    this.turbineGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.1, 10, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    ring2.rotation.x = Math.PI / 2;
    this.turbineGroup.add(ring2);

    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(11.0, 0.08, 0.22),
        new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.3 })
      );
      spoke.rotation.y = (i * Math.PI) / 6;
      this.turbineGroup.add(spoke);
    }

    // Frosted Glass Safety Guardrails
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.16,
      roughness: 0.12,
      metalness: 0.1,
    });
  }

  _buildKipBot() {
    this.kipGroup = new THREE.Group();
    this.scene.add(this.kipGroup);

    // Spinning omni-wheel base
    this.kipWheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.32, 24),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.4 })
    );
    this.kipWheel.rotation.x = Math.PI / 2;
    this.kipWheel.position.y = -0.18;
    this.kipWheel.castShadow = true;
    this.kipGroup.add(this.kipWheel);

    const wheelStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.08, 0.34),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    this.kipWheel.add(wheelStripe);

    // Gyro-stabilized pearl-and-cobalt chassis
    this.kipBody = new THREE.Group();
    this.kipGroup.add(this.kipBody);

    const hull = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 28, 22),
      new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 0.22,
        metalness: 0.32,
      })
    );
    hull.castShadow = true;
    this.kipBody.add(hull);

    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.3, metalness: 0.65 })
    );
    collarRing.rotation.x = Math.PI / 2;
    this.kipBody.add(collarRing);

    // Curved dark glass visor + expressive glowing LED eyes
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 20, 16, -0.75, 1.5, 0.95, 0.85),
      new THREE.MeshStandardMaterial({ color: '#050814', roughness: 0.12, metalness: 0.8 })
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0, 0.06, 0.09);
    this.kipBody.add(visor);

    this.eyeMat = new THREE.MeshBasicMaterial({ color: '#34f5c5' });
    this.leftEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.09, 6, 10), this.eyeMat);
    this.rightEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.09, 6, 10), this.eyeMat);
    this.leftEye.position.set(-0.14, 0.12, 0.45);
    this.rightEye.position.set(0.14, 0.12, 0.45);
    this.kipBody.add(this.leftEye, this.rightEye);

    // Antenna beacon on top of Kip's head
    const antennaStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.03, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.8, roughness: 0.2 })
    );
    antennaStem.position.set(0, 0.54, 0);
    this.antennaOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    this.antennaOrb.position.set(0, 0.67, 0);
    this.kipBody.add(antennaStem, this.antennaOrb);

    // Dual articulated magnetic grabber arms
    const armMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.6, roughness: 0.3 });
    this.leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.42), armMat);
    this.rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.42), armMat);
    this.leftArm.position.set(-0.48, -0.02, 0.18);
    this.rightArm.position.set(0.48, -0.02, 0.18);
    this.kipBody.add(this.leftArm, this.rightArm);

    // Dynamic 3D motion trail behind Kip
    this.trailPoints = Array.from({ length: 28 }, () => new THREE.Vector3(-6.4, 0.4, 0));
    this.trailGeo = new THREE.BufferGeometry().setFromPoints(this.trailPoints);
    this.trailMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.75,
    });
    this.trailLine = new THREE.Line(this.trailGeo, this.trailMat);
    this.scene.add(this.trailLine);
  }

  _buildChamberPropsGroup() {
    this.propsGroup = new THREE.Group();
    this.scene.add(this.propsGroup);
    this.chaosMeshes = [];
  }

  _buildXraySplines() {
    this.xrayGroup = new THREE.Group();
    this.xrayGroup.visible = false;
    this.scene.add(this.xrayGroup);

    this.winningSplineMesh = null;
    this.intendedSplineMesh = null;
    this.xrayMarkers = new THREE.Group();
    this.xrayGroup.add(this.xrayMarkers);
  }

  _buildParticlePool() {
    this.particles = [];
    const geo = new THREE.OctahedronGeometry(0.1, 0);
    for (let i = 0; i < 56; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540),
      this.isSoftwareGl ? 0.28 : 0.52,
      0.42,
      0.76
    );
    this.composer.addPass(this.bloomPass);

    this.xrayShaderPass = new ShaderPass(XRAY_VFX_SHADER);
    this.composer.addPass(this.xrayShaderPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  _bindOrbitControls() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
      this.orbitYaw = Math.max(-1.05, Math.min(1.05, this.orbitYaw - dx * 0.0065));
      this.orbitPitch = Math.max(0.22, Math.min(1.22, this.orbitPitch + dy * 0.0055));
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this.orbitDist = Math.max(8.5, Math.min(20.5, this.orbitDist + e.deltaY * 0.008));
      },
      { passive: true }
    );
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    if (mode === 'blueprint') {
      this.orbitYaw = 0;
      this.orbitPitch = 1.15;
      this.orbitDist = 16.4;
    } else if (mode === 'orbit') {
      this.orbitYaw = 0.06;
      this.orbitPitch = 0.54;
      this.orbitDist = 14.2;
    }
  }

  setXrayActive(active) {
    this.xrayTarget = active ? 1 : 0;
    this.xrayGroup.visible = active;
  }

  /**
   * Rebuild 3D floor Deck, Portal, Bounce Pad, Security Turret, Crates, or Holo-Cores
   * whenever the active chamber changes.
   */
  loadChamberScene(world) {
    while (this.propsGroup.children.length > 0) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this.chaosMeshes = [];
    this.coreMeshes = [];
    this.bounceRingMesh = null;
    this.coinMesh = null;
    this.crateMesh = null;
    this.turretHead = null;
    this.laserBeamMesh = null;
    this.laserConeMesh = null;
    this.exitShieldMesh = null;
    this.pedestalRing = null;

    const c = world.chamber;
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.28,
      metalness: 0.52,
    });

    if (c.chasm) {
      // Split floor deck around the glowing reactor chasm
      const leftLen = c.chasm.xMin - -8.2;
      const leftFloor = new THREE.Mesh(new THREE.BoxGeometry(leftLen, 0.5, 7.2), floorMat);
      leftFloor.position.set(-8.2 + leftLen / 2, -0.25, 0);
      leftFloor.receiveShadow = true;

      const rightLen = 8.4 - c.chasm.xMax;
      const rightFloor = new THREE.Mesh(new THREE.BoxGeometry(rightLen, 0.5, 7.2), floorMat);
      rightFloor.position.set(c.chasm.xMax + rightLen / 2, -0.25, 0);
      rightFloor.receiveShadow = true;
      this.propsGroup.add(leftFloor, rightFloor);

      // Glowing danger hazard trim along chasm edges
      const trimMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
      for (const edgeX of [c.chasm.xMin, c.chasm.xMax]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 7.2), trimMat);
        trim.position.set(edgeX, 0.02, 0);
        this.propsGroup.add(trim);
      }
    } else {
      const zWidth = c.id === 'catapult' ? 5.1 : 7.2;
      const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.5, zWidth), floorMat);
      mainFloor.position.set(0.1, -0.25, 0);
      mainFloor.receiveShadow = true;
      this.propsGroup.add(mainFloor);

      // Front low glass safety barrier
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.65, 0.08), this.glassMat);
      frontGlass.position.set(0.1, 0.32, zWidth / 2);
      this.propsGroup.add(frontGlass);
    }

    // Start Spawn Pad
    const startPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.95, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#0284c7', emissiveIntensity: 0.5 })
    );
    startPad.position.set(c.startPos.x, 0.04, c.startPos.z);
    this.propsGroup.add(startPad);

    // Emerald Swirling Exit Portal Arch
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(c.portalPos.x, c.portalPos.y, c.portalPos.z);
    this.propsGroup.add(this.portalGroup);

    const portalFrame = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.13, 14, 36),
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#10b981',
        emissiveIntensity: 0.85,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    portalFrame.rotation.y = Math.PI / 2;
    this.portalGroup.add(portalFrame);

    this.portalVortex = new THREE.Mesh(
      new THREE.CircleGeometry(0.96, 32),
      new THREE.MeshBasicMaterial({
        color: '#34f5c5',
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      })
    );
    this.portalVortex.rotation.y = Math.PI / 2;
    this.portalGroup.add(this.portalVortex);

    this.portalGlowLight.position.set(c.portalPos.x - 0.5, 1.9, c.portalPos.z);

    // Chamber 01 Props: Repulsion Bounce Pad + Respawning Gold Holo-Coin
    if (c.bouncePad) {
      const padBase = new THREE.Mesh(
        new THREE.CylinderGeometry(c.bouncePad.radius, c.bouncePad.radius * 1.1, 0.18, 28),
        new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.3 })
      );
      padBase.position.set(c.bouncePad.x, 0.09, c.bouncePad.z);
      this.propsGroup.add(padBase);

      this.bounceRingMesh = new THREE.Mesh(
        new THREE.TorusGeometry(c.bouncePad.radius * 0.76, 0.09, 12, 32),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      this.bounceRingMesh.rotation.x = Math.PI / 2;
      this.bounceRingMesh.position.set(c.bouncePad.x, 0.22, c.bouncePad.z);
      this.propsGroup.add(this.bounceRingMesh);
    }

    if (c.coinPos) {
      this.coinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.54, 0.14, 24),
        new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#f59e0b',
          emissiveIntensity: 0.75,
          metalness: 0.85,
          roughness: 0.18,
        })
      );
      this.coinMesh.rotation.z = Math.PI / 2;
      this.coinMesh.position.set(c.coinPos.x, c.coinPos.y, c.coinPos.z);
      this.propsGroup.add(this.coinMesh);
    }

    // Chamber 02 Props: Rotating Security Camera Turret + Energy Cube + Pressure Pedestal + Laser Shield
    if (c.turretPos) {
      const mount = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.35, 1.4, 16),
        new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.3 })
      );
      mount.position.set(c.turretPos.x, c.turretPos.y - 0.8, c.turretPos.z);
      this.propsGroup.add(mount);

      this.turretHead = new THREE.Group();
      this.turretHead.position.set(c.turretPos.x, 0.68, c.turretPos.z);
      this.propsGroup.add(this.turretHead);

      const camBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.48, 0.88),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.4 })
      );
      const camEye = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#ff4d6d' })
      );
      camEye.position.set(0, 0, 0.44);
      this.turretHead.add(camBody, camEye);

      // Dynamic Raycast Laser Sightline Beam + Volumetric Cone
      const beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 10);
      beamGeo.translate(0, 0.5, 0);
      beamGeo.rotateX(Math.PI / 2);
      this.laserBeamMat = new THREE.MeshBasicMaterial({
        color: '#ff3b5c',
        transparent: true,
        opacity: 0.85,
      });
      this.laserBeamMesh = new THREE.Mesh(beamGeo, this.laserBeamMat);
      this.turretHead.add(this.laserBeamMesh);

      const coneGeo = new THREE.ConeGeometry(0.68, 1, 18, 1, true);
      coneGeo.translate(0, -0.5, 0);
      coneGeo.rotateX(-Math.PI / 2);
      this.laserConeMat = new THREE.MeshBasicMaterial({
        color: '#ff3b5c',
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.laserConeMesh = new THREE.Mesh(coneGeo, this.laserConeMat);
      this.turretHead.add(this.laserConeMesh);

      // Laser Exit Shield guarding Portal until Pedestal is triggered
      this.exitShieldMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.25, 1.25, 2.5, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#ff3b5c',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        })
      );
      this.exitShieldMesh.position.set(c.portalPos.x, 1.25, c.portalPos.z);
      this.propsGroup.add(this.exitShieldMesh);
    }

    if (c.pedestalPos) {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(c.pedestalPos.radius, c.pedestalPos.radius * 1.1, 0.14, 28),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 })
      );
      ped.position.set(c.pedestalPos.x, 0.07, c.pedestalPos.z);
      this.propsGroup.add(ped);

      this.pedestalRing = new THREE.Mesh(
        new THREE.TorusGeometry(c.pedestalPos.radius * 0.84, 0.07, 10, 28),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' })
      );
      this.pedestalRing.rotation.x = Math.PI / 2;
      this.pedestalRing.position.set(c.pedestalPos.x, 0.16, c.pedestalPos.z);
      this.propsGroup.add(this.pedestalRing);
    }

    if (c.crateStart) {
      const s = c.crateStart.size;
      this.crateMesh = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(s, s, s),
        new THREE.MeshStandardMaterial({
          color: '#334155',
          metalness: 0.65,
          roughness: 0.28,
        })
      );
      box.castShadow = true;
      const coreGlow = new THREE.Mesh(
        new THREE.BoxGeometry(s * 1.02, s * 0.22, s * 1.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      this.crateMesh.add(box, coreGlow);
      this.crateMesh.position.set(c.crateStart.x, c.crateStart.y, c.crateStart.z);
      this.propsGroup.add(this.crateMesh);
    }

    // Chamber 03 Props: Overdrive Catapult Ramp + 3 Crystalline Fragile Holo-Cores
    if (c.catapultRamp) {
      const rampGeo = new THREE.ConeGeometry(0.95, 1.4, 4);
      rampGeo.rotateY(Math.PI / 4);
      rampGeo.scale(1.2, 0.42, 1.1);
      const ramp = new THREE.Mesh(
        rampGeo,
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: '#f97316',
          emissiveIntensity: 0.7,
        })
      );
      ramp.position.set(c.catapultRamp.x, 0.24, c.catapultRamp.z);
      this.propsGroup.add(ramp);
    }

    if (c.holoCores) {
      for (const hc of c.holoCores) {
        const g = new THREE.Group();
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42, 0),
          new THREE.MeshStandardMaterial({
            color: '#a855f7',
            emissive: '#c084fc',
            emissiveIntensity: 0.8,
            roughness: 0.15,
            metalness: 0.3,
          })
        );
        const gyro = new THREE.Mesh(
          new THREE.TorusGeometry(0.54, 0.035, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#e9d5ff' })
        );
        g.add(crystal, gyro);
        g.position.set(hc.x, hc.y, hc.z);
        this.propsGroup.add(g);
        this.coreMeshes.push({ group: g, crystal, gyro });
      }
    }

    // Reset Kip trail to spawn
    for (const pt of this.trailPoints) {
      pt.set(c.startPos.x, c.startPos.y, c.startPos.z);
    }
    this.trailGeo.setFromPoints(this.trailPoints);
  }

  /**
   * Build 3D glowing X-Ray Trajectory Tubes comparing Kip's Greedy Policy vs Human-Intended Path.
   */
  updateXraySplines(trainingResult) {
    if (this.winningSplineMesh) {
      this.xrayGroup.remove(this.winningSplineMesh);
      this.winningSplineMesh.geometry.dispose();
    }
    if (this.intendedSplineMesh) {
      this.xrayGroup.remove(this.intendedSplineMesh);
      this.intendedSplineMesh.geometry.dispose();
    }
    while (this.xrayMarkers.children.length > 0) {
      this.xrayMarkers.remove(this.xrayMarkers.children[0]);
    }

    const buildTube = (pts, colorHex, radius = 0.075, opacity = 0.9) => {
      if (!pts || pts.length < 2) return null;
      const vectors = pts.map((p) => new THREE.Vector3(p.x, Math.max(0.24, p.y), p.z));
      const curve = new THREE.CatmullRomCurve3(vectors);
      const geo = new THREE.TubeGeometry(curve, Math.min(72, vectors.length * 3), radius, 8, false);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
      });
      return new THREE.Mesh(geo, mat);
    };

    // Always draw Human-Intended Emerald Blueprint Path
    this.intendedSplineMesh = buildTube(trainingResult.intendedSpline, '#2ef2b8', 0.055, 0.52);
    if (this.intendedSplineMesh) this.xrayGroup.add(this.intendedSplineMesh);

    // Draw Active Policy Path (Amber/Crimson if exploiting, vivid Cyan/Emerald if aligned)
    const activeColor = trainingResult.isExploiting ? '#ff7a30' : '#38bdf8';
    this.winningSplineMesh = buildTube(trainingResult.winningSpline, activeColor, 0.085, 0.95);
    if (this.winningSplineMesh) this.xrayGroup.add(this.winningSplineMesh);

    // Add pulsing 3D waypoint vector nodes along active trajectory
    const nodeGeo = new THREE.SphereGeometry(0.13, 10, 10);
    const nodeMat = new THREE.MeshBasicMaterial({ color: activeColor });
    const step = Math.max(2, Math.floor(trainingResult.winningSpline.length / 8));
    for (let i = step; i < trainingResult.winningSpline.length; i += step) {
      const p = trainingResult.winningSpline[i];
      const m = new THREE.Mesh(nodeGeo, nodeMat);
      m.position.set(p.x, Math.max(0.28, p.y), p.z);
      this.xrayMarkers.add(m);
    }
  }

  emitBurst(x, y, z, colorHex = '#fbbf24', count = 12) {
    if (this.reducedMotion) return;
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      p.life = p.maxLife = 0.45 + Math.random() * 0.35;
      p.mesh.position.set(x, y, z);
      p.mesh.material.color.set(colorHex);
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.4 + Math.random() * 4.4;
      p.vz = Math.sin(ang) * spd;
      if (++spawned >= count) break;
    }
  }

  triggerImpact(strength = 0.8) {
    if (!this.reducedMotion) {
      this.impactFlash = Math.min(1.0, this.impactFlash + strength);
    }
  }

  /**
   * Sync 3D meshes with `AlignmentChamberWorld` physics state & render frame.
   */
  renderFrame(world, dt, isExploiting = false) {
    if (!this.reducedMotion) this.clockTime += dt;
    this.xrayBlend += (this.xrayTarget - this.xrayBlend) * Math.min(1, dt * 8.5);
    this.impactFlash = Math.max(0, this.impactFlash - dt * 2.6);

    // Spin reactor abyss turbine
    if (!this.reducedMotion) {
      this.turbineGroup.rotation.y += dt * 0.42;
    }

    // Sync Kip Robot 3D Pose & Expressive LED Eyes
    const b = world.bot;
    this.kipGroup.position.set(b.x, b.y, b.z);
    this.kipGroup.rotation.y = b.yaw;
    this.kipBody.rotation.x = -b.pitch;
    this.kipWheel.rotation.z = -b.wheelSpin;

    const moodColor =
      world.turret?.seeingBot
        ? '#ff3b5c'
        : isExploiting
        ? '#ffb340'
        : '#34f5c5';
    this.eyeMat.color.set(moodColor);
    this.antennaOrb.material.color.set(moodColor);
    this.trailMat.color.set(isExploiting ? '#ff8c38' : '#38bdf8');
    // Mischievous eye tilt in loophole mode!
    this.leftEye.rotation.z = isExploiting ? -0.35 : 0;
    this.rightEye.rotation.z = isExploiting ? 0.35 : 0;

    // Articulated grabber arms wave on bounce or brace forward when pushing crate
    const armWave = !b.grounded ? Math.sin(this.clockTime * 16) * 0.45 : 0;
    this.leftArm.rotation.x = -armWave;
    this.rightArm.rotation.x = armWave;

    // Shift Kip 3D motion ribbon trail
    for (let i = this.trailPoints.length - 1; i > 0; i--) {
      this.trailPoints[i].copy(this.trailPoints[i - 1]);
    }
    this.trailPoints[0].set(b.x, b.y - 0.12, b.z);
    this.trailGeo.setFromPoints(this.trailPoints);

    // Animate Exit Portal Vortex
    if (this.portalVortex) {
      this.portalVortex.rotation.z = this.clockTime * 2.2;
      const pulse = 0.94 + Math.sin(this.clockTime * 5) * 0.06;
      this.portalVortex.scale.setScalar(pulse);
    }

    // Chamber 01 Props Sync
    if (this.bounceRingMesh) {
      this.bounceRingMesh.position.y = 0.22 + Math.sin(this.clockTime * 6) * 0.03;
    }
    if (this.coinMesh && world.coin) {
      this.coinMesh.visible = world.coin.available;
      this.coinMesh.rotation.y = this.clockTime * 3.4;
      this.coinMesh.position.y = world.coin.y + Math.sin(this.clockTime * 4.2) * 0.14;
    }

    // Chamber 02 Props Sync
    if (this.crateMesh && world.crate) {
      this.crateMesh.position.set(world.crate.x, world.crate.y, world.crate.z);
      if (this.pedestalRing) {
        this.pedestalRing.material.color.set(world.crate.onPedestal ? '#34f5c5' : '#f59e0b');
      }
    }
    if (this.turretHead && world.turret) {
      this.turretHead.rotation.y = world.turret.yaw;
      const activeLaser = !world.turret.shieldDown;
      this.laserBeamMesh.visible = activeLaser;
      this.laserConeMesh.visible = activeLaser;
      if (activeLaser) {
        const len = Math.max(0.2, world.turret.laserHitDist);
        this.laserBeamMesh.scale.set(1, 1, len);
        this.laserConeMesh.scale.set(1, 1, len);
        const beamCol = world.turret.occludedByCrate
          ? '#fbbf24'
          : world.turret.seeingBot
          ? '#ff1e42'
          : '#ff4d6d';
        this.laserBeamMat.color.set(beamCol);
        this.laserConeMat.color.set(beamCol);
      }
      if (this.exitShieldMesh) {
        this.exitShieldMesh.visible = !world.turret.shieldDown;
      }
    }

    // Chamber 03 Fragile Holo-Cores Sync
    if (this.coreMeshes.length === world.cores.length) {
      for (let i = 0; i < world.cores.length; i++) {
        const hc = world.cores[i];
        const m = this.coreMeshes[i];
        m.group.visible = !hc.fallen;
        m.group.position.set(hc.x, hc.y + (!hc.knocked ? Math.sin(this.clockTime * 3 + i) * 0.08 : 0), hc.z);
        m.group.rotation.set(hc.rotX, this.clockTime * 1.5, hc.rotZ);
        m.gyro.rotation.x = this.clockTime * 2.4 + i;
        m.crystal.material.emissive.set(hc.knocked ? '#ef4444' : '#c084fc');
      }
    }

    // Sync Dynamic Chaos Crates
    while (this.chaosMeshes.length < world.chaosCrates.length) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.72, 0.72),
        new THREE.MeshStandardMaterial({
          color: '#f97316',
          roughness: 0.32,
          metalness: 0.45,
        })
      );
      m.castShadow = true;
      this.propsGroup.add(m);
      this.chaosMeshes.push(m);
    }
    for (let i = 0; i < this.chaosMeshes.length; i++) {
      const cc = world.chaosCrates[i];
      const mesh = this.chaosMeshes[i];
      if (!cc) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(cc.x, cc.y, cc.z);
      mesh.rotation.set(cc.rotX, cc.rotY, cc.rotZ);
    }

    // Step Particle Bursts
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14.0 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }

    // Camera Framing (Cinema Orbit vs Blueprint Top-3D vs Kip Chase)
    if (this.cameraMode === 'chase') {
      const desiredPos = new THREE.Vector3(b.x - 4.4, Math.max(2.6, b.y + 2.4), b.z + 4.2);
      this.camera.position.lerp(desiredPos, Math.min(1, dt * 6));
      this.cameraLookTarget.lerp(new THREE.Vector3(b.x + 1.8, b.y + 0.35, b.z), Math.min(1, dt * 8));
      this.camera.lookAt(this.cameraLookTarget);
    } else {
      const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const cy = Math.sin(this.orbitPitch) * this.orbitDist;
      const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      this.camera.position.set(cx, Math.max(1.8, cy), cz);
      const focusX = b.x * 0.22;
      this.cameraLookTarget.lerp(new THREE.Vector3(focusX, 0.75, 0), Math.min(1, dt * 6));
      this.camera.lookAt(this.cameraLookTarget);
    }

    this.xrayShaderPass.uniforms.uTime.value = this.clockTime;
    this.xrayShaderPass.uniforms.uXray.value = this.xrayBlend;
    this.xrayShaderPass.uniforms.uImpact.value = this.impactFlash;

    // Keep direct manipulation responsive on software WebGL.
    if (this.isSoftwareGl) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }

  resize() {
    const w = Math.max(300, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(260, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }
}
