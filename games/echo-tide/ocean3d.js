/**
 * Echo Tide: Abyssal Swarm 3D — Three.js Arctic Storm Ocean, Bioluminescent Wakes & Swarm X-Ray Renderer
 *
 * Features:
 * - Animated 3D Gerstner-displaced storm ocean mesh with deep indigo troughs & bioluminescent teal crests
 * - Wave-bobbing Arctic icebergs, Rescue Icebreaker with rotating searchlight, and Amber survivor flare beams
 * - 6 Autonomous 3D Rescue Drones with spinning rotors, status LEDs, and glowing cyan bioluminescent wakes
 * - Bullet-Time Swarm X-Ray (`TAB` / `0.25x`) illuminating 3D peer-to-peer acoustic mesh relay lines,
 *   3D separation/goal force vectors, and expanding 3D sonar shockwave rings
 * - Automatic software-WebGL adaptation (`SwiftShader` / `Basic Render Driver`) for smooth frame times
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../wingman/vendor/postprocessing/ShaderPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { waveHeight } from './swarm-sim.js';

const SONAR_XRAY_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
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
    uniform float uXray;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uXray > 0.01) {
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float bright = smoothstep(0.32, 0.78, max(max(col.r, col.g), col.b));
        vec3 sonarTint = mix(vec3(luma * 0.25, luma * 0.78, luma * 1.15) + vec3(0.0, 0.04, 0.09), col * 1.14, bright);
        col = mix(col, sonarTint, uXray * 0.72);
        float ring = sin(length(vUv - 0.5) * 42.0 - uTime * 6.0) * 0.5 + 0.5;
        col += vec3(0.02, 0.14, 0.22) * ring * 0.06 * uXray;
      }
      float dist = length(vUv - 0.5);
      col *= 1.0 - smoothstep(0.42, 0.94, dist) * 0.28;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class EchoOceanRenderer3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.xrayBlend = 0;
    this.xrayTarget = 0;
    this.orbitYaw = 0.14;
    this.orbitPitch = 0.62;
    this.orbitDist = 22.5;
    this.cameraMode = 'overview'; // 'overview' | 'chase'
    this.isDragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });

    let rendererInfo = '';
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch {}
    this.isSoftwareGl = /SwiftShader|Basic Render Driver|llvmpipe|Software/i.test(rendererInfo);

    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.7 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040a18');
    this.scene.fog = new THREE.FogExp2('#040a18', 0.024);

    this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 140);
    this.cameraTarget = new THREE.Vector3(0, 0.4, 0);

    const hemi = new THREE.HemisphereLight('#7dd3fc', '#030816', 1.25);
    const moon = new THREE.DirectionalLight('#bae6fd', 1.8);
    moon.position.set(-8, 16, 10);
    this.scene.add(hemi, moon);

    this._buildStormOcean();
    this._buildSnowSquall();
    this._buildIcebreakerShip();
    this._buildDynamicGroups();
    this._setupPostProcessing();
    this._bindControls();
    this.resize();
  }

  _buildStormOcean() {
    const segs = this.isSoftwareGl ? 28 : 48;
    this.oceanGeo = new THREE.PlaneGeometry(40, 28, segs, segs);
    this.oceanGeo.rotateX(-Math.PI / 2);

    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#082f49',
      emissive: '#041d31',
      emissiveIntensity: 0.65,
      roughness: 0.24,
      metalness: 0.55,
      flatShading: true,
    });
    this.oceanMesh = new THREE.Mesh(this.oceanGeo, oceanMat);
    this.scene.add(this.oceanMesh);

    // Subtle bioluminescent ocean surface wireframe grid overlay
    const wire = new THREE.Mesh(
      this.oceanGeo,
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        wireframe: true,
        transparent: true,
        opacity: 0.09,
      })
    );
    wire.position.y = 0.03;
    this.scene.add(wire);
  }

  _buildSnowSquall() {
    const count = this.isSoftwareGl ? 120 : 280;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pts[i * 3] = (Math.random() - 0.5) * 32;
      pts[i * 3 + 1] = Math.random() * 11;
      pts[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.snowPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.11, transparent: true, opacity: 0.6 })
    );
    this.scene.add(this.snowPoints);
  }

  _buildIcebreakerShip() {
    this.shipGroup = new THREE.Group();
    this.scene.add(this.shipGroup);

    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.9, 1.65),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4, metalness: 0.35 })
    );
    hull.position.y = 0.35;

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.15, 1.2),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3, metalness: 0.2 })
    );
    bridge.position.set(-0.4, 1.2, 0);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#34f5c5' })
    );
    beacon.position.set(-0.4, 2.05, 0);

    this.shipBeaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#34f5c5', transparent: true, opacity: 0.55 })
    );
    this.shipBeaconRing.rotation.x = Math.PI / 2;
    this.shipBeaconRing.position.y = 0.25;

    const shipLight = new THREE.PointLight('#34f5c5', 2.8, 12);
    shipLight.position.set(0.5, 2.2, 0);

    this.shipGroup.add(hull, bridge, beacon, this.shipBeaconRing, shipLight);
  }

  _buildDynamicGroups() {
    this.bergGroup = new THREE.Group();
    this.survivorGroup = new THREE.Group();
    this.droneGroup = new THREE.Group();
    this.sonarGroup = new THREE.Group();
    this.meshLineGroup = new THREE.Group();
    this.scene.add(this.bergGroup, this.survivorGroup, this.droneGroup, this.sonarGroup, this.meshLineGroup);

    this.bergMeshes = [];
    this.survivorEntries = [];
    this.droneEntries = [];
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540),
      this.isSoftwareGl ? 0.24 : 0.48,
      0.42,
      0.74
    );
    this.composer.addPass(this.bloomPass);
    this.sonarShaderPass = new ShaderPass(SONAR_XRAY_SHADER);
    this.composer.addPass(this.sonarShaderPass);
    this.composer.addPass(new OutputPass());
  }

  _bindControls() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
      this.orbitYaw = Math.max(-1.2, Math.min(1.2, this.orbitYaw - dx * 0.006));
      this.orbitPitch = Math.max(0.28, Math.min(1.28, this.orbitPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this.orbitDist = Math.max(12, Math.min(30, this.orbitDist + e.deltaY * 0.01));
      },
      { passive: true }
    );
  }

  setXrayActive(active) {
    this.xrayTarget = active ? 1 : 0;
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
  }

  loadMissionScene(world) {
    for (const grp of [this.bergGroup, this.survivorGroup, this.droneGroup]) {
      grp.traverse(obj => {
        obj.geometry?.dispose();
        obj.material?.dispose();
      });
      grp.clear();
    }
    this.bergMeshes = [];
    this.survivorEntries = [];
    this.droneEntries = [];

    const m = world.mission;
    this.scene.fog.density = m.fogDensity;
    this.shipGroup.position.set(m.shipPos.x, 0, m.shipPos.z);

    // Jagged Arctic Icebergs
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.15,
      flatShading: true,
    });
    for (const b of world.icebergs) {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(b.r, b.h, 6), iceMat);
      mesh.position.set(b.x, b.h * 0.35, b.z);
      this.bergGroup.add(mesh);
      this.bergMeshes.push(mesh);
    }

    // Stranded Life-Rafts + Amber Emergency Flare Pillars
    for (const s of world.survivors) {
      const g = new THREE.Group();
      const raft = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.16, 10, 20),
        new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.55 })
      );
      raft.rotation.x = Math.PI / 2;

      const flareBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.24, 3.8, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#fbbf24',
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      flareBeam.position.y = 1.9;
      g.add(raft, flareBeam);
      g.position.set(s.x, 0.3, s.z);
      this.survivorGroup.add(g);
      this.survivorEntries.push({ group: g, flareBeam, raft });
    }

    // 6 Autonomous Rescue Drones + Bioluminescent Wake Trails
    for (const d of world.drones) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.OctahedronGeometry(d.isLead ? 0.52 : 0.38, 1),
        new THREE.MeshStandardMaterial({
          color: d.isLead ? '#f8fafc' : '#38bdf8',
          emissive: d.isLead ? '#0ea5e9' : '#0284c7',
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.6,
        })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(d.isLead ? 0.68 : 0.5, 0.045, 8, 20),
        new THREE.MeshBasicMaterial({ color: d.isLead ? '#34f5c5' : '#7dd3fc' })
      );
      ring.rotation.x = Math.PI / 2;
      g.add(body, ring);
      this.droneGroup.add(g);

      const trailPts = Array.from({ length: 18 }, () => new THREE.Vector3(d.x, 0.2, d.z));
      const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts);
      const trailLine = new THREE.Line(
        trailGeo,
        new THREE.LineBasicMaterial({ color: d.isLead ? '#34f5c5' : '#38bdf8', transparent: true, opacity: 0.68 })
      );
      this.droneGroup.add(trailLine);

      this.droneEntries.push({ group: g, ring, trailPts, trailGeo });
    }
  }

  renderFrame(world, dt) {
    if (!this.reducedMotion) this.clock += dt;
    this.xrayBlend += (this.xrayTarget - this.xrayBlend) * Math.min(1, dt * 8);

    const m = world.mission;
    const rescued = world.survivors.filter(raft => raft.rescued).length;
    if (rescued > this.previousRescued) this.arrival = 1;
    this.previousRescued = rescued;
    this.arrival = Math.max(0, (this.arrival || 0) - 2.5 * dt);

    // 1. Displace 3D Gerstner Storm Ocean Vertices
    const posAttr = this.oceanGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, waveHeight(vx, vz, world.time, m.waveAmp));
    }
    posAttr.needsUpdate = true;
    this.oceanGeo.computeVertexNormals();

    // 2. Animate Snow Squall
    if (!this.reducedMotion) {
      const sPos = this.snowPoints.geometry.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        let y = sPos.getY(i) - dt * 2.8;
        let x = sPos.getX(i) + dt * 1.4;
        if (y < 0) y = 10.5;
        if (x > 16) x = -16;
        sPos.setX(i, x);
        sPos.setY(i, y);
      }
      sPos.needsUpdate = true;
    }

    // 3. Bob Icebreaker & Icebergs
    const shipY = waveHeight(m.shipPos.x, m.shipPos.z, world.time, m.waveAmp * 0.65);
    this.shipGroup.position.set(m.shipPos.x, shipY, m.shipPos.z);
    this.shipGroup.rotation.z = this.reducedMotion ? 0 : Math.sin(world.time * 1.4) * 0.05;
    this.shipBeaconRing.material.color.set(rescued ? '#fef08a' : '#34f5c5');
    this.shipBeaconRing.scale.setScalar(this.reducedMotion ? 1 : 1 + this.arrival * 0.38);

    for (let i = 0; i < world.icebergs.length; i++) {
      const b = world.icebergs[i];
      const mesh = this.bergMeshes[i];
      if (!mesh) continue;
      mesh.position.set(b.x, b.y + b.h * 0.28, b.z);
      mesh.rotation.z = Math.sin(world.time * 1.1 + i) * 0.04;
    }

    // 4. Sync Survivors & Emergency Flare Pillars
    for (let i = 0; i < world.survivors.length; i++) {
      const s = world.survivors[i];
      const entry = this.survivorEntries[i];
      if (!entry) continue;
      entry.group.visible = !s.rescued && (s.discovered || this.xrayBlend > 0.2);
      entry.group.position.set(s.x, s.y, s.z);
      entry.flareBeam.visible = s.discovered && s.escortedBy < 0;
      entry.raft.material.color.set(s.escortedBy < 0 ? '#f97316' : '#34f5c5');
      entry.raft.material.emissive.set(s.escortedBy < 0 ? '#ea580c' : '#059669');
      entry.flareBeam.material.opacity = this.reducedMotion ? 0.4 : 0.36 + Math.sin(this.clock * 6 + i) * 0.16;
    }

    // 5. Sync Autonomous Drones + Bioluminescent Wake Trails
    for (let i = 0; i < world.drones.length; i++) {
      const d = world.drones[i];
      const e = this.droneEntries[i];
      if (!e) continue;
      e.group.position.set(d.x, d.y, d.z);
      e.group.rotation.y = d.yaw;
      e.ring.material.color.set(
        d.carryingSurvivorId >= 0 ? '#fbbf24' : d.connectedToShip ? '#34f5c5' : '#ff4d6d'
      );

      for (let k = e.trailPts.length - 1; k > 0; k--) {
        e.trailPts[k].copy(e.trailPts[k - 1]);
      }
      e.trailPts[0].set(d.x, d.y - 0.35, d.z);
      e.trailGeo.setFromPoints(e.trailPts);
    }

    // Reuse the small number of simultaneous pulses and mesh links.
    // Allocating fresh WebGL geometry on every frame exhausts mobile GPUs.
    this.sonarGroup.children.forEach(ring => { ring.visible = false; });
    world.sonarPulses.forEach((pulse, i) => {
      let ring = this.sonarGroup.children[i];
      if (!ring) {
        ring = new THREE.Mesh(
          new THREE.RingGeometry(0.97, 1, 36),
          new THREE.MeshBasicMaterial({ color: '#34f5c5', transparent: true, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        this.sonarGroup.add(ring);
      }
      ring.visible = true;
      ring.scale.setScalar(pulse.radius);
      ring.position.set(pulse.x, 0.35, pulse.z);
      ring.material.opacity = pulse.alpha * 0.85;
    });

    this.meshLineGroup.children.forEach(line => { line.visible = false; });
    if (this.xrayBlend > 0.05 || world.rules.radioBlackout) {
      world.meshLinks.forEach((link, i) => {
        let line = this.meshLineGroup.children[i];
        if (!line) {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
          line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ transparent: true }));
          line.frustumCulled = false;
          this.meshLineGroup.add(line);
        }
        const pos = line.geometry.attributes.position;
        pos.setXYZ(0, link.ax, link.ay, link.az);
        pos.setXYZ(1, link.bx, link.by, link.bz);
        pos.needsUpdate = true;
        line.material.color.set(link.isShipLink ? '#34f5c5' : '#38bdf8');
        line.material.opacity = 0.22 + this.xrayBlend * 0.72;
        line.visible = true;
      });
    }

    // 8. Camera Framing
    if (this.cameraMode === 'chase') {
      const lead = world.drones[0];
      const desired = new THREE.Vector3(lead.x - 6.5, 5.2, lead.z + 6.5);
      this.camera.position.lerp(desired, Math.min(1, dt * 5));
      this.cameraTarget.lerp(new THREE.Vector3(lead.x + 1.5, 0.5, lead.z), Math.min(1, dt * 6));
      this.camera.lookAt(this.cameraTarget);
    } else {
      const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const cy = Math.sin(this.orbitPitch) * this.orbitDist;
      const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      this.camera.position.set(cx, Math.max(4.5, cy), cz);
      this.cameraTarget.lerp(new THREE.Vector3(-0.5, 0.4, 0), Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraTarget);
    }

    this.sonarShaderPass.uniforms.uTime.value = this.clock;
    this.sonarShaderPass.uniforms.uXray.value = this.xrayBlend;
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
