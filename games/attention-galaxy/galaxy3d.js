/**
 * Attention Galaxy 3D — Three.js PBR Q·K·V Star Constellation, RoPE Helix & Softmax Arcs
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';

export class AttentionGalaxy3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.autoOrbit = !reducedMotion;
    this.orbitYaw = 0.0;
    this.orbitPitch = 0.28;
    this.orbitDist = 13.8;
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
    this.renderer.toneMappingExposure = 1.22;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040816');
    this.scene.fog = new THREE.FogExp2('#040816', 0.022);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 140);

    const hemi = new THREE.HemisphereLight('#a5b4fc', '#050814', 1.35);
    const key = new THREE.DirectionalLight('#f8fafc', 1.7);
    key.position.set(8, 12, 9);
    this.centerLight = new THREE.PointLight('#38bdf8', 3.5, 26);
    this.scene.add(hemi, key, this.centerLight);

    this._buildStarfield();
    this._buildRoPEHelixGuide();
    this._buildTokenStars(8);
    this._buildAttentionArcs(8);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 480), 0.62, 0.45, 0.28);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._bindOrbit();
    this.resize();
  }

  _buildStarfield() {
    const count = 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 14 + ((i * 37) % 24);
      const a = i * 2.39996;
      const y = (((i * 19) % 100) / 100 - 0.5) * 24;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: '#93c5fd', size: 0.12, transparent: true, opacity: 0.7 });
    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  _buildRoPEHelixGuide() {
    const pts = new Float32Array(8 * 3);
    this.helixGeo = new THREE.BufferGeometry();
    this.helixGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.helixMat = new THREE.LineBasicMaterial({ color: '#f472b6', transparent: true, opacity: 0.42 });
    this.helixLine = new THREE.Line(this.helixGeo, this.helixMat);
    this.scene.add(this.helixLine);
  }

  _buildTokenStars(n) {
    this.stars = [];
    const sphereGeo = new THREE.IcosahedronGeometry(0.54, 1);
    const ringGeo = new THREE.TorusGeometry(0.84, 0.04, 10, 36);

    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.55,
        metalness: 0.45,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      const haloMat = new THREE.MeshStandardMaterial({
        color: '#34f5c5',
        emissive: '#34f5c5',
        emissiveIntensity: 0.85,
      });
      const halo = new THREE.Mesh(ringGeo, haloMat);
      halo.rotation.x = Math.PI * 0.42;
      mesh.add(halo);
      this.scene.add(mesh);

      this.stars.push({ mesh, mat, halo, haloMat, pos: new THREE.Vector3() });
    }
  }

  _buildAttentionArcs(n) {
    this.arcs = [];
    const orbGeo = new THREE.SphereGeometry(0.18, 12, 12);

    for (let i = 0; i < n; i++) {
      const segs = 16;
      const arr = new Float32Array((segs + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5 });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);

      const oMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#34f5c5',
        emissiveIntensity: 1.4,
      });
      const orb = new THREE.Mesh(orbGeo, oMat);
      this.scene.add(orb);

      this.arcs.push({ line, geo, mat, orb, oMat, segs });
    }
  }

  _bindOrbit() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.autoOrbit = false;
      this.orbitYaw -= dx * 0.007;
      this.orbitPitch = Math.max(-0.55, Math.min(0.85, this.orbitPitch + dy * 0.005));
    });
    const end = () => { this.isDragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  setXray(active) {
    this.xrayActive = Boolean(active);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 640));
    const h = Math.max(220, Math.round(rect.height || 420));
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  renderFrame(state, dt = 0.016) {
    if (!this.reducedMotion) this.clock += dt;
    if (this.autoOrbit && !this.isDragging) {
      this.orbitYaw += dt * 0.16;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 0.6;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 0.2, 0);

    this.starfield.rotation.y = this.clock * 0.025;

    const headColor = new THREE.Color(state.head.color);
    this.centerLight.color.copy(headColor);
    this.helixMat.color.set(state.ropeEnabled ? '#f472b6' : '#475569');

    const helixArr = this.helixGeo.attributes.position.array;

    // Smoothly morph star positions between 3D RoPE Helix & flat order-blind ring
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const target = state.positions[i] || { x: 0, y: 0, z: 0 };
      s.pos.x += (target.x - s.pos.x) * (this.reducedMotion ? 1 : Math.min(1, dt * 6));
      s.pos.y += (target.y - s.pos.y) * (this.reducedMotion ? 1 : Math.min(1, dt * 6));
      s.pos.z += (target.z - s.pos.z) * (this.reducedMotion ? 1 : Math.min(1, dt * 6));

      s.mesh.position.copy(s.pos);
      s.mesh.rotation.y = this.clock * 0.8 + i;
      s.halo.rotation.z = this.clock * 1.4 - i;

      helixArr[i * 3] = s.pos.x;
      helixArr[i * 3 + 1] = s.pos.y;
      helixArr[i * 3 + 2] = s.pos.z;

      const isQuery = i === state.queryIdx;
      const w = state.weights[i] || 0;
      const scale = isQuery ? 1.32 : 0.72 + w * 1.45;
      s.mesh.scale.setScalar(scale);

      if (isQuery) {
        s.mat.color.set('#fbbf24');
        s.mat.emissive.set('#fbbf24');
        s.mat.emissiveIntensity = 1.25;
        s.halo.visible = true;
        s.haloMat.color.set('#fbbf24');
        s.haloMat.emissive.set('#fbbf24');
      } else {
        s.mat.color.copy(headColor);
        s.mat.emissive.copy(headColor);
        s.mat.emissiveIntensity = 0.22 + w * 1.6;
        s.halo.visible = w >= 0.14;
        s.haloMat.color.copy(headColor);
        s.haloMat.emissive.copy(headColor);
      }
      s.mat.wireframe = this.xrayActive && !isQuery && w < 0.14;
    }
    this.helixGeo.attributes.position.needsUpdate = true;

    // Update curved Softmax Attention Arcs & traveling signal pulses
    const qPos = this.stars[state.queryIdx]?.pos || new THREE.Vector3();
    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      const w = state.weights[i] || 0;
      if (i === state.queryIdx || w < 0.04) {
        a.line.visible = false;
        a.orb.visible = false;
        continue;
      }

      const kPos = this.stars[i].pos;
      const mid = new THREE.Vector3().addVectors(qPos, kPos).multiplyScalar(0.5);
      mid.y += 1.2 + w * 1.4;

      const arr = a.geo.attributes.position.array;
      for (let s = 0; s <= a.segs; s++) {
        const t = s / a.segs;
        const inv = 1 - t;
        arr[s * 3] = inv * inv * qPos.x + 2 * inv * t * mid.x + t * t * kPos.x;
        arr[s * 3 + 1] = inv * inv * qPos.y + 2 * inv * t * mid.y + t * t * kPos.y;
        arr[s * 3 + 2] = inv * inv * qPos.z + 2 * inv * t * mid.z + t * t * kPos.z;
      }
      a.geo.attributes.position.needsUpdate = true;
      a.mat.color.copy(headColor);
      a.mat.opacity = i === state.topKeyIdx ? 1 : Math.min(0.65, 0.14 + w);
      a.line.visible = true;

      const p = (this.clock * (0.45 + w * 1.2) + i * 0.17) % 1;
      const inv = 1 - p;
      a.orb.position.set(
        inv * inv * qPos.x + 2 * inv * p * mid.x + p * p * kPos.x,
        inv * inv * qPos.y + 2 * inv * p * mid.y + p * p * kPos.y,
        inv * inv * qPos.z + 2 * inv * p * mid.z + p * p * kPos.z
      );
      a.orb.scale.setScalar(0.55 + w * 1.4);
      a.oMat.emissive.copy(headColor);
      a.orb.visible = !this.reducedMotion && i === state.topKeyIdx;
    }

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
