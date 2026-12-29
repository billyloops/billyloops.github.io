/**
 * 3D Diffusion Forge — Three.js PBR Crystal Voxel & Score-Field Vector Renderer
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { VOXEL_COUNT } from './diffusion-engine.js';

export class DiffusionForge3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.autoOrbit = !reducedMotion;
    this.orbitYaw = 0.45;
    this.orbitPitch = 0.26;
    this.orbitDist = 11.4;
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
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050a18');
    this.scene.fog = new THREE.FogExp2('#050a18', 0.032);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 100);

    const hemi = new THREE.HemisphereLight('#93c5fd', '#090d1a', 1.25);
    const key = new THREE.DirectionalLight('#f8fafc', 1.8);
    key.position.set(6, 12, 9);
    this.coreLight = new THREE.PointLight('#38bdf8', 3.6, 22);
    this.coreLight.position.set(0, 1.5, 2.5);
    this.scene.add(hemi, key, this.coreLight);

    this._buildPedestal();
    this._buildVoxelField();
    this._buildScoreVectorLines();
    this._buildAmbientDust();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 480), 0.55, 0.45, 0.3);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._bindPointerOrbit();
    this.resize();
  }

  _buildPedestal() {
    const ringGeo = new THREE.TorusGeometry(4.4, 0.055, 16, 72);
    this.ringMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.75,
      metalness: 0.65,
      roughness: 0.25,
    });
    this.pedestalRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.pedestalRing.rotation.x = Math.PI / 2;
    this.pedestalRing.position.y = -3.45;
    this.scene.add(this.pedestalRing);

    const grid = new THREE.GridHelper(16, 16, '#1e3a5f', '#0f1d36');
    grid.position.y = -3.5;
    this.scene.add(grid);
  }

  _buildVoxelField() {
    const geo = new THREE.OctahedronGeometry(0.32, 0);
    this.voxels = [];
    this.voxelGroup = new THREE.Group();
    for (let i = 0; i < VOXEL_COUNT; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.5,
        metalness: 0.45,
        roughness: 0.22,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.voxelGroup.add(mesh);
      this.voxels.push({ mesh, mat });
    }
    this.scene.add(this.voxelGroup);
  }

  _buildScoreVectorLines() {
    // 120 line segments from noisy position -> target position showing -eps_theta(x_t, t)
    const positions = new Float32Array(VOXEL_COUNT * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#34f5c5',
      transparent: true,
      opacity: 0.72,
    });
    this.scoreLines = new THREE.LineSegments(geo, mat);
    this.scoreLines.visible = false;
    this.scene.add(this.scoreLines);
  }

  _buildAmbientDust() {
    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.sin(i * 12.9898) * 9.5);
      pos[i * 3 + 1] = ((i / count) - 0.5) * 9.0;
      pos[i * 3 + 2] = (Math.cos(i * 78.233) * 9.5);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#7dd3fc',
      size: 0.08,
      transparent: true,
      opacity: 0.5,
    });
    this.dust = new THREE.Points(geo, mat);
    this.scene.add(this.dust);
  }

  _bindPointerOrbit() {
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
      this.orbitYaw -= dx * 0.008;
      this.orbitPitch = Math.max(-0.35, Math.min(0.85, this.orbitPitch + dy * 0.006));
    });
    const end = () => { this.isDragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  setXray(active) {
    this.xrayActive = Boolean(active);
    this.scoreLines.visible = this.xrayActive;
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
      this.orbitYaw += dt * 0.24;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 0.3;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 0.2, 0);

    const primaryColor = new THREE.Color(state.cfgRegime === 'burn' ? state.prompt.burnHex : state.prompt.primaryHex);
    const accentColor = new THREE.Color(state.locked ? '#34f5c5' : state.prompt.accentHex);

    this.coreLight.color.copy(state.locked ? accentColor : primaryColor);
    this.ringMat.color.copy(state.locked ? accentColor : primaryColor);
    this.ringMat.emissive.copy(state.locked ? accentColor : primaryColor);
    this.bloomPass.strength = state.cfgRegime === 'burn' ? 0.95 : state.locked ? 0.72 : 0.5;

    const linePos = this.scoreLines.geometry.attributes.position.array;

    for (let i = 0; i < state.voxels.length; i++) {
      const v = state.voxels[i];
      const item = this.voxels[i];
      const jitter = state.noiseCoeff * 0.14;
      const jx = this.reducedMotion ? 0 : Math.sin(this.clock * 4.2 + i) * jitter;
      const jy = this.reducedMotion ? 0 : Math.cos(this.clock * 3.8 + i * 1.3) * jitter;

      item.mesh.position.set(v.x + jx, v.y + jy, v.z);
      const scale = state.cfgRegime === 'burn' ? 1.18 : 0.72 + state.signalCoeff * 0.45;
      item.mesh.scale.setScalar(scale);
      item.mesh.rotation.x = this.clock * (0.4 + state.noiseCoeff * 2.2) + i * 0.2;
      item.mesh.rotation.y = this.clock * (0.5 + state.noiseCoeff * 1.8) + i * 0.1;

      const col = v.role === 'accent' ? accentColor : primaryColor;
      item.mat.color.copy(col);
      item.mat.emissive.copy(col);
      item.mat.emissiveIntensity = state.cfgRegime === 'burn' ? 1.1 : 0.32 + state.signalCoeff * 0.55;

      // Update Score-Field vector lines (from current noisy voxel -> target sculpture coordinate)
      const baseIdx = i * 6;
      linePos[baseIdx] = v.x + jx;
      linePos[baseIdx + 1] = v.y + jy;
      linePos[baseIdx + 2] = v.z;
      linePos[baseIdx + 3] = v.tx;
      linePos[baseIdx + 4] = v.ty;
      linePos[baseIdx + 5] = v.tz;
    }

    if (this.xrayActive) {
      this.scoreLines.geometry.attributes.position.needsUpdate = true;
    }

    this.dust.rotation.y = this.clock * 0.08;
    this.dust.material.opacity = 0.2 + state.noiseCoeff * 0.55;

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
