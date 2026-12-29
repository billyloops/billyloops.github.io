/**
 * Latent Odyssey 3D — Three.js Real-Time Morphing 3D World & Vector Basis Renderer
 *
 * Smoothly morphs:
 *  - Undulating 3D crystalline terrain grid (flat architectural terraces <-> jagged entropy peaks)
 *  - 24 floating monolith spires (chaotic swirling cloud <-> concentric crystal cathedral ring)
 *  - Central resonating Latent Core Orb + orbiting gyro-rings (turns golden on >=94% Resonance!)
 *  - 240 weather particles (rising Zero-G aurora embers <-> heavy downward neon rain)
 *  - `TAB` Latent Vector X-Ray showing 3D X/Y/Z embedding basis arrows & live vector pointer
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { deriveWorldParams } from './latent-engine.js';

export class LatentWorld3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.autoOrbit = !reducedMotion;
    this.orbitYaw = 0.35;
    this.orbitPitch = 0.42;
    this.orbitDist = 16.5;
    this.xrayActive = false;
    this.isDragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });

    let info = '';
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      info = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch {}
    this.isSoftwareGl = /SwiftShader|Basic Render Driver|llvmpipe|Software/i.test(info);

    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.7 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060e20');
    this.scene.fog = new THREE.FogExp2('#060e20', 0.028);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 120);

    this.hemiLight = new THREE.HemisphereLight('#7dd3fc', '#090d1a', 1.25);
    this.keyLight = new THREE.DirectionalLight('#f8fafc', 1.7);
    this.keyLight.position.set(7, 14, 8);
    this.coreLight = new THREE.PointLight('#38bdf8', 3.4, 24);
    this.coreLight.position.set(0, 2.4, 0);
    this.scene.add(this.hemiLight, this.keyLight, this.coreLight);

    this._buildMorphingTerrain();
    this._buildMonolithRing();
    this._buildLatentCore();
    this._buildWeatherParticles();
    this._buildVectorBasisAxes();
    this._setupPostProcessing();
    this._bindControls();
    this.resize();
  }

  _buildMorphingTerrain() {
    const segs = this.isSoftwareGl ? 24 : 40;
    this.terrainGeo = new THREE.PlaneGeometry(34, 34, segs, segs);
    this.terrainGeo.rotateX(-Math.PI / 2);

    this.terrainMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.62,
      flatShading: true,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.position.y = -2.6;
    this.scene.add(this.terrainMesh);

    this.wireMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    });
    const wire = new THREE.Mesh(this.terrainGeo, this.wireMat);
    wire.position.y = -2.56;
    this.scene.add(wire);
  }

  _buildMonolithRing() {
    this.monoliths = [];
    this.monolithMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#38bdf8',
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.68,
    });

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const ringR = i % 2 === 0 ? 5.6 : 8.4;
      const h = 1.4 + (i % 4) * 0.65;
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), this.monolithMat);
      mesh.scale.set(0.7, h, 0.7);
      this.scene.add(mesh);

      // Deterministic chaos offset per monolith
      const chaosAng = (i * 137.5 * Math.PI) / 180;
      const chaosR = 3.2 + ((i * 7) % 10) * 0.85;
      this.monoliths.push({
        mesh,
        orderPos: new THREE.Vector3(Math.cos(ang) * ringR, 0.6 + (i % 3) * 0.45, Math.sin(ang) * ringR),
        chaosPos: new THREE.Vector3(
          Math.cos(chaosAng) * chaosR,
          ((i * 13) % 7) - 1.2,
          Math.sin(chaosAng) * chaosR
        ),
        phase: i * 0.65,
      });
    }
  }

  _buildLatentCore() {
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.set(0, 1.8, 0);
    this.scene.add(this.coreGroup);

    this.coreMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#34f5c5',
      emissiveIntensity: 0.9,
      roughness: 0.14,
      metalness: 0.5,
    });
    this.coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), this.coreMat);

    this.gyro1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.06, 10, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    this.gyro2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.045, 10, 36),
      new THREE.MeshBasicMaterial({ color: '#34f5c5' })
    );
    this.coreGroup.add(this.coreMesh, this.gyro1, this.gyro2);
  }

  _buildWeatherParticles() {
    const count = this.isSoftwareGl ? 100 : 240;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pts[i * 3] = (Math.random() - 0.5) * 26;
      pts[i * 3 + 1] = Math.random() * 14 - 2;
      pts[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: '#7dd3fc', size: 0.14, transparent: true, opacity: 0.72 });
    this.weatherPoints = new THREE.Points(geo, this.weatherMat);
    this.scene.add(this.weatherPoints);
  }

  _buildVectorBasisAxes() {
    this.axesGroup = new THREE.Group();
    this.axesGroup.visible = false;
    this.scene.add(this.axesGroup);

    const mkAxis = (to, col) => {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.8, 0), new THREE.Vector3(...to)]);
      return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: col }));
    };
    this.axesGroup.add(
      mkAxis([6.2, 1.8, 0], '#f43f5e'),
      mkAxis([0, 7.6, 0], '#34f5c5'),
      mkAxis([0, 1.8, 6.2], '#38bdf8')
    );

    this.vecLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.8, 0),
      new THREE.Vector3(2, 3.2, 2),
    ]);
    this.vecLine = new THREE.Line(this.vecLineGeo, new THREE.LineBasicMaterial({ color: '#fbbf24' }));
    this.axesGroup.add(this.vecLine);
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540),
      this.isSoftwareGl ? 0.25 : 0.56,
      0.44,
      0.72
    );
    this.composer.addPass(this.bloomPass);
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
      this.autoOrbit = false;
      this.orbitYaw -= dx * 0.007;
      this.orbitPitch = Math.max(0.18, Math.min(1.18, this.orbitPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
    this.canvas.addEventListener('wheel', (e) => {
      this.orbitDist = Math.max(9.5, Math.min(26, this.orbitDist + e.deltaY * 0.009));
    }, { passive: true });
  }

  setXray(on) {
    this.xrayActive = Boolean(on);
    this.axesGroup.visible = this.xrayActive;
  }

  renderFrame(vec, resonanceLocked, dt) {
    if (!this.reducedMotion) this.clock += dt;
    const p = deriveWorldParams(vec);

    // Smoothly morph sky, fog, lights & emissives
    this.scene.background.set(p.skyHex);
    this.scene.fog.color.set(p.skyHex);
    this.wireMat.color.set(p.accentHex);
    this.monolithMat.emissive.set(p.accentHex);
    this.coreLight.color.set(resonanceLocked ? '#fbbf24' : p.secondaryHex);
    this.coreMat.emissive.set(resonanceLocked ? '#fbbf24' : p.secondaryHex);
    this.gyro1.material.color.set(p.accentHex);
    this.gyro2.material.color.set(resonanceLocked ? '#fbbf24' : p.secondaryHex);
    this.weatherMat.color.set(p.accentHex);

    // Morph 3D terrain vertices live
    const pos = this.terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const wave =
        Math.sin(x * 0.35 + this.clock * (0.45 + (1 - p.orderFactor) * 0.9)) *
        Math.cos(z * 0.35 - this.clock * 0.4) *
        p.terrainRoughness;
      pos.setY(i, wave);
    }
    pos.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();

    // Morph 24 monoliths between Chaos scatter and Ordered Cathedral ring + Zero-G lift!
    for (const m of this.monoliths) {
      const targetX = m.chaosPos.x + (m.orderPos.x - m.chaosPos.x) * p.orderFactor;
      const targetZ = m.chaosPos.z + (m.orderPos.z - m.chaosPos.z) * p.orderFactor;
      const baseY = m.chaosPos.y + (m.orderPos.y - m.chaosPos.y) * p.orderFactor;
      const floatWave = Math.sin(this.clock * (1.2 + (1 - p.gravityFactor)) + m.phase) * (0.18 + (1 - p.gravityFactor) * 0.55);
      const y = baseY + p.floatAltitude * 0.65 + floatWave;

      m.mesh.position.set(targetX, y, targetZ);
      const chaoticRot = (1 - p.orderFactor) * (this.clock * 0.8 + m.phase);
      m.mesh.rotation.set(chaoticRot * 0.5, this.clock * 0.3 + m.phase, chaoticRot * 0.35);
    }

    // Spin central Latent Core
    this.coreGroup.position.y = 1.6 + p.floatAltitude * 0.4;
    if (!this.reducedMotion) {
      this.coreMesh.rotation.y += dt * 0.85;
      this.gyro1.rotation.x = this.clock * 0.9;
      this.gyro1.rotation.y = this.clock * 0.5;
      this.gyro2.rotation.y = -this.clock * 0.7;
      this.gyro2.rotation.z = this.clock * 0.4;

      // Weather particles rise in Zero-G and fall fast in Heavy Gravity!
      const velY = (0.5 - p.gravityFactor) * 6.5;
      const wp = this.weatherPoints.geometry.attributes.position;
      for (let i = 0; i < wp.count; i++) {
        let y = wp.getY(i) + velY * dt;
        if (y > 12) y = -2;
        if (y < -2) y = 12;
        wp.setY(i, y);
      }
      wp.needsUpdate = true;
    }

    // Update 3D Latent Vector pointer in X-Ray mode
    if (this.xrayActive) {
      this.vecLineGeo.setFromPoints([
        new THREE.Vector3(0, 1.8, 0),
        new THREE.Vector3(vec.biome * 5.2, 1.8 + vec.structure * 4.5, vec.gravity * 5.2),
      ]);
    }

    if (this.autoOrbit && !this.isDragging) {
      this.orbitYaw += dt * 0.14;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 1.2;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 1.4, 0);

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
