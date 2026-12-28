/**
 * 3D RAG Vector-Space & Cosine-Similarity Laser Beam Renderer (Three.js)
 *
 * Renders:
 * - Holographic 3D Semantic Coordinate Grid (Facts/Numbers X · Rules Y · Context Z)
 * - Floating Document Chunk Crystals (Emerald = Retrieved Top-K, Amber = Near-Miss, Slate = Background)
 * - Pulsing Cyan Query Prism at the live Query Embedding Vector
 * - Glowing 3D Retrieval Laser Beams whose radius & pulse intensity scale with Cosine Similarity!
 * - Automatic `SwiftShader` / Software-WebGL DPR adaptation for silky 60 FPS everywhere
 */
import * as THREE from 'three';
import { EffectComposer } from '../games/wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../games/wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../games/wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../games/wingman/vendor/postprocessing/OutputPass.js';

export class RagVector3DViewer {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.orbitYaw = 0.42;
    this.orbitPitch = 0.36;
    this.orbitDist = 11.4;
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

    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.72 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050a16');
    this.scene.fog = new THREE.FogExp2('#050a16', 0.032);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 80);

    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.2);
    const key = new THREE.DirectionalLight('#f8fafc', 1.6);
    key.position.set(6, 9, 6);
    this.scene.add(hemi, key);

    this._buildCoordinateGrid();
    this._buildDynamicGroups();
    this._setupPostProcessing();
    this._bindControls();
    this.resize();
  }

  _buildCoordinateGrid() {
    const grid = new THREE.GridHelper(12, 12, '#38bdf8', '#1e293b');
    grid.position.y = -3.1;
    this.scene.add(grid);

    // Subtle 3D semantic axes
    const makeAxis = (a, b, color) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...a),
        new THREE.Vector3(...b),
      ]);
      return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.42 }));
    };
    this.scene.add(
      makeAxis([-4.8, 0, 0], [4.8, 0, 0], '#38bdf8'),
      makeAxis([0, -3.1, 0], [0, 3.6, 0], '#34f5c5'),
      makeAxis([0, 0, -4.4], [0, 0, 4.4], '#a78bfa')
    );

    // Ambient floating embedding dust motes
    const dustPts = [];
    for (let i = 0; i < 90; i++) {
      const a = (i * 137.5 * Math.PI) / 180;
      const r = 3.2 + (i % 7) * 0.72;
      dustPts.push(Math.cos(a) * r, ((i * 19) % 60) / 10 - 2.8, Math.sin(a) * r);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPts, 3));
    this.dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: '#7dd3fc', size: 0.08, transparent: true, opacity: 0.45 })
    );
    this.scene.add(this.dust);
  }

  _buildDynamicGroups() {
    this.chunkGroup = new THREE.Group();
    this.beamGroup = new THREE.Group();
    this.scene.add(this.chunkGroup, this.beamGroup);

    // Glowing Cyan Query Prism + Outer Gyro Ring
    this.queryGroup = new THREE.Group();
    this.queryCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.0,
        roughness: 0.15,
        metalness: 0.35,
      })
    );
    this.queryRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.035, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
    );
    this.queryGroup.add(this.queryCore, this.queryRing);
    this.scene.add(this.queryGroup);

    this.chunkEntries = [];
    this.beamEntries = [];
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.canvas.clientWidth || 640, this.canvas.clientHeight || 360),
      this.isSoftwareGl ? 0.25 : 0.48,
      0.4,
      0.75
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
      this.orbitYaw -= dx * 0.008;
      this.orbitPitch = Math.max(-0.4, Math.min(1.15, this.orbitPitch + dy * 0.006));
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this.orbitDist = Math.max(6.5, Math.min(18, this.orbitDist + e.deltaY * 0.007));
      },
      { passive: true }
    );
  }

  /**
   * Update 3D Chunk Crystals & Cosine-Similarity Laser Beams from live `runRagRetrieval()` output.
   */
  updateRetrievalState(ragState) {
    while (this.chunkGroup.children.length > 0) this.chunkGroup.remove(this.chunkGroup.children[0]);
    while (this.beamGroup.children.length > 0) this.beamGroup.remove(this.beamGroup.children[0]);
    this.chunkEntries = [];
    this.beamEntries = [];

    const q = ragState.queryPos;
    const qVec = new THREE.Vector3(q.x, q.y, q.z);
    this.queryGroup.position.copy(qVec);
    this.queryCore.material.emissive.set(ragState.ragEnabled ? '#0ea5e9' : '#f43f5e');

    for (const ch of ragState.chunks) {
      const cVec = new THREE.Vector3(ch.pos.x, ch.pos.y, ch.pos.z);
      const isHit = ch.retrieved && ragState.ragEnabled;
      const isNear = !isHit && ch.similarity >= 0.16 && ragState.ragEnabled;

      const color = isHit ? '#34f5c5' : isNear ? '#fbbf24' : '#475569';
      const emissive = isHit ? '#10b981' : isNear ? '#d97706' : '#1e293b';
      const radius = isHit ? 0.34 + ch.similarity * 0.14 : 0.24;

      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(radius, 0),
        new THREE.MeshStandardMaterial({
          color,
          emissive,
          emissiveIntensity: isHit ? 0.95 : isNear ? 0.45 : 0.2,
          roughness: 0.25,
          metalness: 0.45,
        })
      );
      mesh.position.copy(cVec);
      this.chunkGroup.add(mesh);

      // Subtle vertical drop-line to the semantic floor grid
      const dropGeo = new THREE.BufferGeometry().setFromPoints([
        cVec,
        new THREE.Vector3(cVec.x, -3.1, cVec.z),
      ]);
      const dropLine = new THREE.Line(
        dropGeo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: isHit ? 0.35 : 0.12 })
      );
      this.chunkGroup.add(dropLine);
      this.chunkEntries.push({ mesh, baseY: cVec.y, isHit, idx: ch.id });

      // Fire glowing 3D Retrieval Laser Beam to Top-K matched crystals!
      if (isHit) {
        const curve = new THREE.LineCurve3(qVec, cVec);
        const beamRadius = 0.032 + ch.similarity * 0.055;
        const beamMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 12, beamRadius, 8, false),
          new THREE.MeshBasicMaterial({
            color: '#34f5c5',
            transparent: true,
            opacity: 0.88,
          })
        );
        this.beamGroup.add(beamMesh);
        this.beamEntries.push({ mesh: beamMesh, sim: ch.similarity });
      }
    }
  }

  render(dt) {
    this.clock += dt;
    if (!this.reducedMotion && !this.isDragging) {
      this.orbitYaw += dt * 0.18;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 0.4;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 0, 0);

    if (!this.reducedMotion) {
      this.queryCore.rotation.y += dt * 1.4;
      this.queryRing.rotation.x = this.clock * 1.6;
      this.queryRing.rotation.y = this.clock * 0.9;
      this.dust.rotation.y += dt * 0.04;

      for (const entry of this.chunkEntries) {
        entry.mesh.rotation.y += dt * (entry.isHit ? 1.5 : 0.5);
        entry.mesh.position.y = entry.baseY + Math.sin(this.clock * 2.2 + entry.idx) * 0.07;
      }
      for (const b of this.beamEntries) {
        b.mesh.material.opacity = 0.65 + Math.sin(this.clock * 7.0) * 0.25;
      }
    }

    this.composer.render();
  }

  resize() {
    const w = Math.max(260, this.canvas.clientWidth || 640);
    const h = Math.max(240, this.canvas.clientHeight || 360);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }
}
