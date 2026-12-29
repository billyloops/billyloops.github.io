/**
 * MoE Switchboard 3D — Three.js 8-Tower Neural Switchboard, Top-K Laser Arcs & Probability X-Ray
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { EXPERTS } from './moe-engine.js';

export class MoeSwitchboard3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.autoOrbit = !reducedMotion;
    this.orbitYaw = 0.0;
    this.orbitPitch = 0.42;
    this.orbitDist = 14.5;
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
    this.scene.fog = new THREE.FogExp2('#050a18', 0.025);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 120);

    const hemi = new THREE.HemisphereLight('#93c5fd', '#090d1a', 1.3);
    const key = new THREE.DirectionalLight('#f8fafc', 1.75);
    key.position.set(7, 14, 10);
    this.routerLight = new THREE.PointLight('#38bdf8', 3.5, 22);
    this.routerLight.position.set(0, 2.2, 3.6);
    this.scene.add(hemi, key, this.routerLight);

    this._buildFloor();
    this._buildRouterPrism();
    this._buildExpertTowers();
    this._buildRoutingBeams();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 480), 0.56, 0.44, 0.3);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._bindOrbit();
    this.resize();
  }

  _buildFloor() {
    const grid = new THREE.GridHelper(22, 22, '#1e3a5f', '#0d1a33');
    grid.position.y = -0.02;
    this.scene.add(grid);
  }

  _buildRouterPrism() {
    this.routerGroup = new THREE.Group();
    this.routerGroup.position.set(0, 1.4, 3.8);

    this.routerMat = new THREE.MeshStandardMaterial({
      color: '#34f5c5',
      emissive: '#34f5c5',
      emissiveIntensity: 0.75,
      metalness: 0.55,
      roughness: 0.2,
    });
    this.routerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), this.routerMat);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.055, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    this.routerGroup.add(this.routerCore, ring);
    this.scene.add(this.routerGroup);
  }

  _buildExpertTowers() {
    this.towers = [];
    const geo = new THREE.BoxGeometry(1.15, 1.0, 1.15);

    EXPERTS.forEach((exp, i) => {
      // Arrange 8 towers in a sleek forward semicircle arc
      const angle = -Math.PI * 0.42 + (i / (EXPERTS.length - 1)) * (Math.PI * 0.84);
      const radius = 6.2;
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius + 1.8;

      const mat = new THREE.MeshStandardMaterial({
        color: exp.color,
        emissive: exp.color,
        emissiveIntensity: 0.35,
        metalness: 0.45,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0.9, z);
      this.scene.add(mesh);

      // Floating beacon cap
      const capMat = new THREE.MeshStandardMaterial({
        color: exp.color,
        emissive: exp.color,
        emissiveIntensity: 0.9,
      });
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), capMat);
      cap.position.set(x, 2.2, z);
      this.scene.add(cap);

      this.towers.push({ exp, x, z, mesh, mat, cap, capMat, height: 1.5 });
    });
  }

  _buildRoutingBeams() {
    this.beams = [];
    this.tokenOrbs = [];
    const orbGeo = new THREE.SphereGeometry(0.24, 14, 14);

    for (let i = 0; i < 4; i++) {
      const pts = new Float32Array(2 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({ color: '#34f5c5', transparent: true, opacity: 0.95 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.scene.add(line);
      this.beams.push({ line, geo, mat });

      const oMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#34f5c5',
        emissiveIntensity: 1.3,
      });
      const orb = new THREE.Mesh(orbGeo, oMat);
      orb.visible = false;
      this.scene.add(orb);
      this.tokenOrbs.push({ orb, oMat });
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
      this.orbitPitch = Math.max(0.12, Math.min(0.95, this.orbitPitch + dy * 0.005));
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

  renderFrame({ routing, activeTokenIdx, pulseFrac }, dt = 0.016) {
    if (!this.reducedMotion) this.clock += dt;
    if (this.autoOrbit && !this.isDragging) {
      this.orbitYaw = Math.sin(this.clock * 0.25) * 0.32;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 1.2;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist + 1.4;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 1.4, -1.2);

    this.routerCore.rotation.y = this.clock * 1.1;
    this.routerCore.rotation.x = this.clock * 0.6;
    const routerCol = new THREE.Color(routing.collapsed ? '#f43f5e' : '#34f5c5');
    this.routerMat.color.copy(routerCol);
    this.routerMat.emissive.copy(routerCol);
    this.routerLight.color.copy(routerCol);
    this.bloomPass.strength = routing.collapsed ? 0.85 : 0.52;

    const activeRoute = routing.tokenRoutes[activeTokenIdx % routing.tokenRoutes.length];
    const activeSet = new Set(activeRoute ? activeRoute.experts : []);

    // Update 8 Expert Towers
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      const load = routing.expertLoads[i] || 0;
      const targetH = Math.max(0.85, 0.85 + load * 0.72);
      t.height += (targetH - t.height) * (this.reducedMotion ? 1 : Math.min(1, dt * 7));
      t.mesh.scale.y = t.height;
      t.mesh.position.y = t.height * 0.5;
      t.cap.position.y = t.height + 0.55 + Math.sin(this.clock * 3 + i) * 0.1;
      t.cap.rotation.y = this.clock * 1.6 + i;

      const isHot = activeSet.has(i);
      const isOverloaded = routing.collapsed && i === 0;
      const col = new THREE.Color(isOverloaded ? '#f43f5e' : t.exp.color);
      t.mat.color.copy(col);
      t.mat.emissive.copy(col);
      t.mat.emissiveIntensity = isOverloaded ? 1.25 : isHot ? 0.95 : 0.22;
      t.mat.wireframe = this.xrayActive && !isHot;
    }

    // Update Active Top-K Laser Beams & Flying Token Orbs
    const origin = this.routerGroup.position;
    for (let s = 0; s < this.beams.length; s++) {
      const b = this.beams[s];
      const o = this.tokenOrbs[s];
      if (activeRoute && s < activeRoute.experts.length) {
        const tower = this.towers[activeRoute.experts[s]];
        const arr = b.geo.attributes.position.array;
        arr[0] = origin.x; arr[1] = origin.y; arr[2] = origin.z;
        arr[3] = tower.x; arr[4] = tower.height + 0.4; arr[5] = tower.z;
        b.geo.attributes.position.needsUpdate = true;

        const beamCol = new THREE.Color(routing.collapsed && tower.exp.id === 0 ? '#f43f5e' : tower.exp.color);
        b.mat.color.copy(beamCol);
        b.line.visible = true;

        const p = this.reducedMotion ? 1 : Math.max(0, Math.min(1, pulseFrac));
        o.orb.position.set(
          origin.x + (tower.x - origin.x) * p,
          origin.y + (tower.height + 0.4 - origin.y) * p + Math.sin(p * Math.PI) * 1.1,
          origin.z + (tower.z - origin.z) * p
        );
        o.oMat.emissive.copy(beamCol);
        o.orb.visible = true;
      } else {
        b.line.visible = false;
        o.orb.visible = false;
      }
    }

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
