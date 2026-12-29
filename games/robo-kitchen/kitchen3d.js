/**
 * Robo-Kitchen 3D — Three.js PBR 4-DOF VLA Robot Arm, Kitchen Counter & Vision-Action X-Ray
 */
import * as THREE from 'three';
import { EffectComposer } from '../wingman/vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../wingman/vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../wingman/vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../wingman/vendor/postprocessing/OutputPass.js';
import { sampleArmTrajectory } from './vla-engine.js';

export class RoboKitchen3D {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.clock = 0;
    this.autoOrbit = !reducedMotion;
    this.orbitYaw = 0.0;
    this.orbitPitch = 0.36;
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
    this.scene.fog = new THREE.FogExp2('#050a18', 0.028);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);

    const hemi = new THREE.HemisphereLight('#bae6fd', '#090e1c', 1.35);
    this.keyLight = new THREE.DirectionalLight('#f8fafc', 1.65);
    this.keyLight.position.set(6, 12, 8);
    this.glareLight = new THREE.PointLight('#fbbf24', 0.2, 18);
    this.glareLight.position.set(-3.2, 4.4, 3.0);
    this.scene.add(hemi, this.keyLight, this.glareLight);

    this._buildKitchenCounter();
    this._buildRobotArm();
    this._buildTargetObject();
    this._buildXrayOverlays();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 480), 0.5, 0.42, 0.32);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._bindOrbit();
    this.resize();
  }

  _buildKitchenCounter() {
    const grid = new THREE.GridHelper(20, 20, '#1e3a5f', '#0d1a33');
    grid.position.y = -0.02;
    this.scene.add(grid);

    // Sleek cyber-kitchen counter slab
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.5, 3.8),
      new THREE.MeshStandardMaterial({ color: '#0f1c36', metalness: 0.4, roughness: 0.35 })
    );
    counter.position.set(0, 0.25, 0.2);
    this.scene.add(counter);

    // Left Pickup Pad
    const pickPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#38bdf8', emissiveIntensity: 0.35 })
    );
    pickPad.position.set(-2.7, 0.54, 0.2);
    this.scene.add(pickPad);

    // Right Prep Coaster / Target Plate
    this.plateMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#34f5c5',
      emissiveIntensity: 0.55,
    });
    const placePad = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.12, 0.12, 28), this.plateMat);
    placePad.position.set(2.7, 0.54, 0.2);
    this.scene.add(placePad);

    // Overhead VLA Vision Camera Pod
    const camPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.35, 0.55),
      new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#38bdf8', emissiveIntensity: 0.4 })
    );
    camPod.position.set(0, 5.4, -0.6);
    this.scene.add(camPod);
  }

  _buildRobotArm() {
    // Pedestal base at (0, 0.5, -0.9)
    this.armBase = new THREE.Vector3(0, 0.9, -0.9);
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.85, 0.7, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.25 })
    );
    ped.position.set(0, 0.85, -0.9);
    this.scene.add(ped);

    const segMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#0284c7',
      emissiveIntensity: 0.25,
      metalness: 0.7,
      roughness: 0.22,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#34f5c5',
      emissive: '#34f5c5',
      emissiveIntensity: 0.85,
    });

    this.upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1, 14), segMat);
    this.foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1, 14), segMat);
    this.elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), jointMat);
    this.wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), jointMat);

    // Pincer Gripper
    this.gripperGroup = new THREE.Group();
    const fingerGeo = new THREE.BoxGeometry(0.1, 0.52, 0.14);
    const fingerMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.75 });
    this.leftFinger = new THREE.Mesh(fingerGeo, fingerMat);
    this.rightFinger = new THREE.Mesh(fingerGeo, fingerMat);
    this.leftFinger.position.set(-0.24, -0.26, 0);
    this.rightFinger.position.set(0.24, -0.26, 0);
    this.gripperGroup.add(this.leftFinger, this.rightFinger);

    this.scene.add(this.upperArm, this.foreArm, this.elbowJoint, this.wristJoint, this.gripperGroup);
  }

  _buildTargetObject() {
    this.objMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.25,
    });
    this.mugMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.68, 22), this.objMat);
    this.appleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 20), this.objMat);
    this.cubeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), this.objMat);

    this.objGroup = new THREE.Group();
    this.objGroup.add(this.mugMesh, this.appleMesh, this.cubeMesh);
    this.scene.add(this.objGroup);
  }

  _buildXrayOverlays() {
    // Predicted VLA Action-Chunk Trajectory Arc
    const arcPts = new Float32Array(25 * 3);
    this.arcGeo = new THREE.BufferGeometry();
    this.arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPts, 3));
    this.arcLine = new THREE.Line(
      this.arcGeo,
      new THREE.LineBasicMaterial({ color: '#34f5c5', transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.arcLine);

    // Overhead Camera Vision Frustum Rays (shown in X-Ray mode)
    const rayPts = new Float32Array(6 * 3);
    this.rayGeo = new THREE.BufferGeometry();
    this.rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPts, 3));
    this.rayLines = new THREE.LineSegments(
      this.rayGeo,
      new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.65 })
    );
    this.rayLines.visible = false;
    this.scene.add(this.rayLines);
  }

  _placeCylinderBetween(mesh, a, b) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.05, dir.length());
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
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
      this.orbitPitch = Math.max(0.14, Math.min(0.92, this.orbitPitch + dy * 0.005));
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

  renderFrame({ policy, phase }, dt = 0.016) {
    if (!this.reducedMotion) this.clock += dt;
    if (this.autoOrbit && !this.isDragging) {
      this.orbitYaw = Math.sin(this.clock * 0.24) * 0.34;
    }

    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = Math.sin(this.orbitPitch) * this.orbitDist + 1.4;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist + 0.4;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 1.8, 0.0);

    // Sim-to-Real harsh kitchen glare light shift
    this.glareLight.intensity = policy.realWorldShift ? 5.2 + Math.sin(this.clock * 4) * 1.4 : 0.25;
    this.bloomPass.strength = policy.simToRealFailed ? 0.78 : 0.48;

    // Shape & color for active kitchen object
    this.mugMesh.visible = policy.task.objectShape === 'mug';
    this.appleMesh.visible = policy.task.objectShape === 'apple';
    this.cubeMesh.visible = policy.task.objectShape === 'cube';
    this.objMat.color.set(policy.task.objectColor);
    this.objMat.emissive.set(policy.task.objectColor);
    this.objMat.wireframe = this.xrayActive;

    const traj = sampleArmTrajectory(phase, policy);
    const tip = new THREE.Vector3(traj.tip.x, traj.tip.y, traj.tip.z);
    const elbow = new THREE.Vector3(
      (this.armBase.x + tip.x) * 0.5,
      Math.max(this.armBase.y, tip.y) + 1.65,
      (this.armBase.z + tip.z) * 0.5 - 0.35
    );

    this._placeCylinderBetween(this.upperArm, this.armBase, elbow);
    this._placeCylinderBetween(this.foreArm, elbow, tip);
    this.elbowJoint.position.copy(elbow);
    this.wristJoint.position.copy(tip);
    this.gripperGroup.position.copy(tip);

    const fingerSpread = traj.gripClosed ? 0.14 : 0.3;
    this.leftFinger.position.x = -fingerSpread;
    this.rightFinger.position.x = fingerSpread;

    this.objGroup.position.set(traj.obj.x, traj.obj.y, traj.obj.z);
    this.plateMat.emissive.set(traj.placed ? '#34f5c5' : policy.simToRealFailed ? '#f43f5e' : '#38bdf8');
    const contact = traj.placed && !this.reducedMotion ? Math.max(0, 1 - (phase - 0.72) * 16) : 0;
    this.plateMat.emissiveIntensity = traj.placed ? 1.05 + contact * 0.7 : 0.45;

    // Update predicted action-chunk arc
    const arcArr = this.arcGeo.attributes.position.array;
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const sample = sampleArmTrajectory(0.28 + f * 0.46, policy);
      arcArr[i * 3] = sample.tip.x;
      arcArr[i * 3 + 1] = sample.tip.y;
      arcArr[i * 3 + 2] = sample.tip.z;
    }
    this.arcGeo.attributes.position.needsUpdate = true;
    this.arcLine.visible = this.xrayActive || policy.chunkSize >= 8;

    // Update overhead camera vision cone rays in X-Ray mode
    this.rayLines.visible = this.xrayActive;
    if (this.xrayActive) {
      const rArr = this.rayGeo.attributes.position.array;
      const cam = [0, 5.2, -0.6];
      const targets = [
        [traj.obj.x, traj.obj.y, traj.obj.z],
        [-2.7, 0.6, 0.2],
        [2.7, 0.6, 0.2],
      ];
      targets.forEach((pt, idx) => {
        rArr[idx * 6] = cam[0]; rArr[idx * 6 + 1] = cam[1]; rArr[idx * 6 + 2] = cam[2];
        rArr[idx * 6 + 3] = pt[0]; rArr[idx * 6 + 4] = pt[1]; rArr[idx * 6 + 5] = pt[2];
      });
      this.rayGeo.attributes.position.needsUpdate = true;
    }

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
