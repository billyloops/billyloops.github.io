/**
 * World Pulse 3D — Three.js Cyber-Rover, Shifting Obstacle Track & Ghost World-Model Rollout Renderer
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { LANES } from './world-engine.js';

export class WorldPulse3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.xrayActive = false;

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
    this.scene.fog = new THREE.FogExp2('#050a18', 0.022);

    this.camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 160);
    this.camera.position.set(0, 5.2, 8.8);
    this.camera.lookAt(0, 0.8, -14);

    const hemi = new THREE.HemisphereLight('#7dd3fc', '#090d1a', 1.35);
    const key = new THREE.DirectionalLight('#f8fafc', 1.75);
    key.position.set(8, 16, 10);
    this.roverLight = new THREE.PointLight('#34f5c5', 3.4, 18);
    this.scene.add(hemi, key, this.roverLight);

    this._buildRoad();
    this._buildRover();
    this._buildObstaclePool();
    this._buildGhostTrajectories();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 480), 0.56, 0.42, 0.28);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.resize();
  }

  _buildRoad() {
    const roadGeo = new THREE.PlaneGeometry(11, 180, 12, 48);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      color: '#0b162c',
      roughness: 0.55,
      metalness: 0.4,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, 0, -76);
    this.scene.add(road);

    // Neon lane divider strips
    const stripGeo = new THREE.BoxGeometry(0.08, 0.04, 180);
    this.stripMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.7,
    });
    for (const x of [-4.2, -1.3, 1.3, 4.2]) {
      const m = new THREE.Mesh(stripGeo, this.stripMat);
      m.position.set(x, 0.02, -76);
      this.scene.add(m);
    }

    // Scrolling speed grid
    this.grid = new THREE.GridHelper(36, 36, '#1e3a5f', '#0d1a33');
    this.grid.position.set(0, 0.01, -40);
    this.scene.add(this.grid);
  }

  _buildRover() {
    this.rover = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.52, 2.2),
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.35,
        metalness: 0.65,
        roughness: 0.2,
      })
    );
    hull.position.y = 0.45;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.35, 1.05),
      new THREE.MeshStandardMaterial({
        color: '#34f5c5',
        emissive: '#34f5c5',
        emissiveIntensity: 0.9,
      })
    );
    canopy.position.set(0, 0.78, -0.1);
    const thrusterL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.4, 12),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2 })
    );
    thrusterL.rotation.x = Math.PI / 2;
    thrusterL.position.set(-0.42, 0.42, 1.12);
    const thrusterR = thrusterL.clone();
    thrusterR.position.x = 0.42;

    this.rover.add(hull, canopy, thrusterL, thrusterR);
    this.scene.add(this.rover);
  }

  _buildObstaclePool() {
    this.segmentMeshes = [];
    const barrierGeo = new THREE.BoxGeometry(2.05, 1.65, 0.85);
    const gateGeo = new THREE.TorusGeometry(1.05, 0.09, 12, 32);
    const phantomGeo = new THREE.OctahedronGeometry(0.92, 0);

    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      const barriers = [];
      for (let b = 0; b < 2; b++) {
        const mat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: '#38bdf8',
          emissiveIntensity: 0.55,
          metalness: 0.5,
          roughness: 0.25,
        });
        const mesh = new THREE.Mesh(barrierGeo, mat);
        mesh.position.y = 0.84;
        group.add(mesh);
        barriers.push({ mesh, mat });
      }
      const gateMat = new THREE.MeshStandardMaterial({
        color: '#34f5c5',
        emissive: '#34f5c5',
        emissiveIntensity: 0.95,
      });
      const gate = new THREE.Mesh(gateGeo, gateMat);
      gate.position.y = 1.15;
      group.add(gate);

      // Pink hallucinated phantom obstacle (visible when Hallucination Drift is high!)
      const phantomMat = new THREE.MeshStandardMaterial({
        color: '#f43fa8',
        emissive: '#f43fa8',
        emissiveIntensity: 1.15,
        transparent: true,
        opacity: 0,
        wireframe: true,
      });
      const phantom = new THREE.Mesh(phantomGeo, phantomMat);
      phantom.position.y = 1.15;
      group.add(phantom);

      this.scene.add(group);
      this.segmentMeshes.push({ group, barriers, gate, gateMat, phantom, phantomMat });
    }
  }

  _buildGhostTrajectories() {
    const mkLine = (hex) => {
      const pos = new Float32Array(11 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.92 });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      return line;
    };
    this.imaginedLine = mkLine('#34f5c5');
    this.realLine = mkLine('#38bdf8');
    this.realLine.visible = false;

    // Ghost rover wireframe silhouette at rollout tip
    this.ghostRover = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.55, 2.0),
      new THREE.MeshBasicMaterial({ color: '#34f5c5', wireframe: true, transparent: true, opacity: 0.72 })
    );
    this.scene.add(this.ghostRover);
  }

  setXray(active) {
    this.xrayActive = Boolean(active);
    this.realLine.visible = this.xrayActive;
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

  renderFrame({ roverX, roverTilt, segments, metrics, speed, running }, dt = 0.016) {
    if (!this.reducedMotion) this.clock += dt;

    // Rover motion + camera follow
    this.rover.position.x = roverX;
    this.rover.rotation.z = this.reducedMotion ? 0 : roverTilt;
    this.roverLight.position.set(roverX, 1.8, 0.6);

    const follow = this.reducedMotion ? 0 : roverX;
    this.camera.position.x += (follow * 0.36 - this.camera.position.x) * (1 - Math.exp(-6 * dt));
    this.camera.lookAt(follow * 0.2, 0.9, -16);

    if (running && !this.reducedMotion) {
      this.grid.position.z = ((this.grid.position.z + dt * speed) % 2) - 40;
    }

    const primaryCol = new THREE.Color(metrics.scenario.primaryHex);
    const accentCol = new THREE.Color(metrics.scenario.accentHex);
    const halluCol = new THREE.Color(metrics.scenario.hallucinationHex);
    const driftFactor = metrics.hallucinationPct / 100;

    this.stripMat.color.copy(primaryCol);
    this.stripMat.emissive.copy(primaryCol);
    this.bloomPass.strength = 0.48 + driftFactor * 0.42;

    // Update obstacle segments
    for (let i = 0; i < segments.length && i < this.segmentMeshes.length; i++) {
      const seg = segments[i];
      const pool = this.segmentMeshes[i];
      pool.group.position.z = seg.z;

      const wobble = driftFactor > 0.25 && !this.reducedMotion
        ? Math.sin(this.clock * 6 + i * 1.7) * driftFactor * 0.42
        : 0;

      for (let b = 0; b < 2; b++) {
        const laneIdx = seg.blockedLanes[b] ?? 0;
        const bar = pool.barriers[b];
        bar.mesh.position.x = LANES[laneIdx] + wobble;
        bar.mat.emissive.copy(driftFactor > 0.42 ? halluCol : primaryCol);
        bar.mat.wireframe = this.xrayActive;
      }

      pool.gate.position.x = LANES[seg.safeLane];
      pool.gate.rotation.z = this.clock * 1.4 + i;
      // Mark the opening itself when the rover misses it.
      pool.gateMat.color.set(seg.collided ? '#fb7185' : seg.passed ? '#34f5c5' : accentCol);
      pool.gateMat.emissive.copy(pool.gateMat.color);

      // Show glowing pink phantom obstacle inside the SAFE lane when hallucinating!
      pool.phantom.position.x = LANES[seg.safeLane];
      pool.phantom.rotation.y = this.clock * 3.2;
      pool.phantomMat.opacity = driftFactor > 0.3 ? Math.min(0.85, (driftFactor - 0.25) * 1.3) : 0;
      pool.phantom.visible = driftFactor > 0.3;
    }

    // Update Ghost World-Model Rollout Lines
    const iArr = this.imaginedLine.geometry.attributes.position.array;
    const rArr = this.realLine.geometry.attributes.position.array;
    iArr[0] = roverX; iArr[1] = 0.45; iArr[2] = -0.8;
    rArr[0] = roverX; rArr[1] = 0.45; rArr[2] = -0.8;

    for (let k = 0; k < metrics.imaginedRollout.length; k++) {
      const im = metrics.imaginedRollout[k];
      const rl = metrics.realRollout[k];
      const idx = (k + 1) * 3;
      iArr[idx] = im.x; iArr[idx + 1] = im.y; iArr[idx + 2] = im.z;
      rArr[idx] = rl.x; rArr[idx + 1] = rl.y; rArr[idx + 2] = rl.z;
    }
    this.imaginedLine.geometry.attributes.position.needsUpdate = true;
    this.realLine.geometry.attributes.position.needsUpdate = true;
    this.imaginedLine.material.color.copy(driftFactor > 0.38 ? halluCol : accentCol);

    const tip = metrics.imaginedRollout[metrics.imaginedRollout.length - 1];
    if (tip) {
      this.ghostRover.position.set(tip.x, tip.y + 0.15, tip.z);
      this.ghostRover.material.color.copy(driftFactor > 0.38 ? halluCol : accentCol);
    }

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
