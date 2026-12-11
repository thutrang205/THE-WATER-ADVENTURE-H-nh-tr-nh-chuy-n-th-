import * as THREE from 'three';
import { MascotMood } from '../data/curriculum';
import { createContactShadow } from './engine';

export interface Mascot3DController {
  group: THREE.Group;
  setMood: (mood: MascotMood) => void;
  setPointing: (pointing: boolean) => void;
  setTargetPosition: (x: number, y: number, z: number, immediate?: boolean) => void;
  lookAtPoint: (x: number, z: number) => void;
  triggerHop: (height?: number) => void;
  getHeadAnchor: (out: THREE.Vector3) => THREE.Vector3;
  update: (dt: number, elapsed: number) => void;
}

export function createMascot3D(): Mascot3DController {
  const root = new THREE.Group();

  // Contact shadow on ground (y = 0.02)
  const shadow = createContactShadow(0.62, 0.36);
  root.add(shadow);

  // Body pivot for bounce/hop/tilt animations
  const body = new THREE.Group();
  root.add(body);

  // Materials (varied roughness/metalness per skill guide)
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0x16a8f5,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.68,
    metalness: 0.02,
  });

  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.52,
    metalness: 0.05,
  });

  const handMat = new THREE.MeshPhysicalMaterial({
    color: 0x67d2ff,
    roughness: 0.22,
    clearcoat: 0.8,
  });

  const goggleFrameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.15,
  });

  const goggleLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xbef2ff,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.55,
  });

  const darkEyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
  });

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
  });

  // 1. Lab coat flared skirt/torso (LatheGeometry, y: 0.05 -> 0.72)
  const coatPoints = [
    new THREE.Vector2(0.01, 0.04),
    new THREE.Vector2(0.42, 0.05),
    new THREE.Vector2(0.38, 0.32),
    new THREE.Vector2(0.31, 0.66),
    new THREE.Vector2(0.24, 0.74),
    new THREE.Vector2(0.01, 0.74),
  ];
  const coatGeo = new THREE.LatheGeometry(coatPoints, 24);
  const coatMesh = new THREE.Mesh(coatGeo, coatMat);
  coatMesh.castShadow = true;
  coatMesh.receiveShadow = true;
  body.add(coatMesh);

  // Coat collar & buttons
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 24), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.72, 0.02);
  body.add(collar);

  for (let i = 0; i < 2; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), strapMat);
    btn.position.set(0, 0.48 - i * 0.16, 0.35 + i * 0.03);
    body.add(btn);
  }

  // Droplet pocket emblem
  const emblem = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 12), dropMat);
  emblem.position.set(0.17, 0.52, 0.31);
  body.add(emblem);

  // 2. Two cute boots sitting flush at y=0.04
  const bootGeo = new THREE.SphereGeometry(0.11, 14, 12);
  bootGeo.scale(1, 0.68, 1.35);
  const leftBoot = new THREE.Mesh(bootGeo, strapMat);
  leftBoot.position.set(-0.16, 0.06, 0.08);
  leftBoot.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, strapMat);
  rightBoot.position.set(0.16, 0.06, 0.08);
  rightBoot.castShadow = true;
  body.add(leftBoot, rightBoot);

  // 3. Teardrop 3D Head (LatheGeometry, y: 0.68 -> 1.78)
  const dropPoints = [
    new THREE.Vector2(0.0, 0.68),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.5, 0.92),
    new THREE.Vector2(0.51, 1.15),
    new THREE.Vector2(0.41, 1.38),
    new THREE.Vector2(0.24, 1.58),
    new THREE.Vector2(0.08, 1.72),
    new THREE.Vector2(0.0, 1.79),
  ];
  const headGeo = new THREE.LatheGeometry(dropPoints, 32);
  const headMesh = new THREE.Mesh(headGeo, dropMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  body.add(headMesh);

  // Head facial container so head/face tilt nicely
  const faceGroup = new THREE.Group();
  faceGroup.position.set(0, 1.08, 0.45);
  body.add(faceGroup);

  // 4. Expressive Eyes + Pupils + Sparkles
  const makeEye = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.06, 0.03);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), whiteMat);
    sclera.scale.set(1, 1.12, 0.55);
    g.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), darkEyeMat);
    pupil.scale.set(1, 1.05, 0.55);
    pupil.position.set(0, 0, 0.042);
    g.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), whiteMat);
    glint.position.set(0.024, 0.028, 0.07);
    g.add(glint);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.11, 4, 8), strapMat);
    brow.rotation.z = Math.PI / 2;
    brow.position.set(0, 0.14, 0.03);
    g.add(brow);

    return { g, brow, pupil };
  };

  const leftEye = makeEye(-0.17);
  const rightEye = makeEye(0.17);
  faceGroup.add(leftEye.g, rightEye.g);

  // Rosy cheeks
  const cheekMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.45,
  });
  const lCheek = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), cheekMat);
  lCheek.position.set(-0.28, -0.06, 0.03);
  lCheek.rotation.y = -0.35;
  const rCheek = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), cheekMat);
  rCheek.position.set(0.28, -0.06, 0.03);
  rCheek.rotation.y = 0.35;
  faceGroup.add(lCheek, rCheek);

  // Mouth curve
  const mouthArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.018, 8, 16, Math.PI),
    darkEyeMat
  );
  mouthArc.position.set(0, -0.09, 0.045);
  mouthArc.rotation.z = Math.PI;
  faceGroup.add(mouthArc);

  // 5. Safety Goggles (frames + translucent lenses + bridge + wrap strap)
  const goggleGroup = new THREE.Group();
  goggleGroup.position.set(0, 0.06, 0.09);

  const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 10, 22), goggleFrameMat);
  lRing.position.set(-0.17, 0, 0);
  const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 10, 22), goggleFrameMat);
  rRing.position.set(0.17, 0, 0);
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), goggleFrameMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.01, 0);

  const lLens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 20), goggleLensMat);
  lLens.position.set(-0.17, 0, 0.005);
  const rLens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 20), goggleLensMat);
  rLens.position.set(0.17, 0, 0.005);

  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.028, 8, 32), strapMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, 0.0, -0.52);

  goggleGroup.add(lRing, rRing, bridge, lLens, rLens, strap);
  faceGroup.add(goggleGroup);

  // 6. Articulated Arms + Hands
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.62, 0.02);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 10), coatMat);
    sleeve.position.set(side * 0.08, -0.14, 0);
    sleeve.rotation.z = side * 0.42;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 12), handMat);
    hand.position.set(side * 0.16, -0.28, 0.03);
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Kinematic State
  const targetPos = new THREE.Vector3(0, 0, 0);
  const lookTarget = new THREE.Vector3(0, 0, 5);
  let currentMood: MascotMood = 'happy';
  let isPointing = false;
  let hopTimer = 0;
  let hopPeak = 0;

  const applyMoodGeometry = (mood: MascotMood) => {
    currentMood = mood;
    if (mood === 'happy' || mood === 'encouraging') {
      mouthArc.rotation.z = Math.PI;
      mouthArc.scale.set(1, 1, 1);
      leftEye.brow.rotation.z = Math.PI / 2;
      rightEye.brow.rotation.z = Math.PI / 2;
      leftEye.g.scale.set(1, 1, 1);
      rightEye.g.scale.set(1, 1, 1);
    } else if (mood === 'cheering') {
      mouthArc.rotation.z = Math.PI;
      mouthArc.scale.set(1.25, 1.35, 1);
      leftEye.brow.rotation.z = Math.PI / 2 + 0.18;
      rightEye.brow.rotation.z = Math.PI / 2 - 0.18;
      leftEye.g.scale.set(1.1, 1.15, 1);
      rightEye.g.scale.set(1.1, 1.15, 1);
    } else if (mood === 'curious' || mood === 'thinking') {
      mouthArc.rotation.z = Math.PI;
      mouthArc.scale.set(0.55, 0.65, 1);
      leftEye.brow.rotation.z = Math.PI / 2 + 0.22;
      rightEye.brow.rotation.z = Math.PI / 2 + 0.06;
    } else if (mood === 'sad') {
      mouthArc.rotation.z = 0;
      mouthArc.scale.set(0.95, 0.9, 1);
      leftEye.brow.rotation.z = Math.PI / 2 - 0.22;
      rightEye.brow.rotation.z = Math.PI / 2 + 0.22;
    }
  };

  applyMoodGeometry('happy');

  return {
    group: root,
    setMood(mood) {
      applyMoodGeometry(mood);
    },
    setPointing(pointing) {
      isPointing = pointing;
    },
    setTargetPosition(x, y, z, immediate = false) {
      targetPos.set(x, y, z);
      if (immediate) {
        root.position.set(x, y, z);
      }
    },
    lookAtPoint(x, z) {
      lookTarget.set(x, 0, z);
    },
    triggerHop(height = 0.65) {
      hopTimer = 0.55;
      hopPeak = height;
    },
    getHeadAnchor(out: THREE.Vector3) {
      const s = root.scale.x || 1;
      return out.set(root.position.x, root.position.y + body.position.y + 1.85 * s, root.position.z);
    },
    update(dt, elapsed) {
      // Smooth exponential position damping in 3D space
      const prevX = root.position.x;
      const prevZ = root.position.z;
      root.position.x = THREE.MathUtils.damp(root.position.x, targetPos.x, 5.2, dt);
      root.position.y = THREE.MathUtils.damp(root.position.y, targetPos.y, 6.0, dt);
      root.position.z = THREE.MathUtils.damp(root.position.z, targetPos.z, 5.2, dt);

      const moveDist = Math.hypot(root.position.x - prevX, root.position.z - prevZ);
      const isMoving = moveDist > 0.004;

      // Face movement direction or look target
      let desiredYaw = Math.atan2(lookTarget.x - root.position.x, lookTarget.z - root.position.z);
      if (isMoving) {
        desiredYaw = Math.atan2(targetPos.x - root.position.x, targetPos.z - root.position.z);
      }
      // Shortest angular interpolation
      let diff = desiredYaw - root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      root.rotation.y += diff * Math.min(1, dt * 7);

      // Hop / Bounce kinematics
      let hopY = 0;
      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt);
        const p = 1 - hopTimer / 0.55;
        hopY = Math.sin(p * Math.PI) * hopPeak;
      } else if (isMoving) {
        hopY = Math.abs(Math.sin(elapsed * 11)) * 0.24;
      } else {
        hopY = Math.sin(elapsed * 2.6) * 0.04;
      }

      body.position.y = hopY;
      shadow.scale.setScalar(Math.max(0.55, 1 - hopY * 0.35));

      // Arm & Head Expressive Animation
      if (isPointing) {
        leftArm.rotation.z = 0.15;
        rightArm.rotation.z = 1.55;
        rightArm.rotation.x = -0.85 + Math.sin(elapsed * 6) * 0.14;
        body.rotation.z = 0.04;
      } else if (currentMood === 'cheering') {
        rightArm.rotation.x = 0;
        leftArm.rotation.z = -1.9 + Math.sin(elapsed * 10) * 0.25;
        rightArm.rotation.z = 1.9 - Math.sin(elapsed * 10) * 0.25;
        body.rotation.z = Math.sin(elapsed * 5) * 0.06;
      } else if (currentMood === 'curious' || currentMood === 'thinking') {
        rightArm.rotation.x = 0;
        leftArm.rotation.z = 0.1;
        rightArm.rotation.z = 1.15 + Math.sin(elapsed * 3) * 0.08;
        body.rotation.z = 0.09;
      } else if (currentMood === 'sad') {
        rightArm.rotation.x = 0;
        leftArm.rotation.z = 0.22;
        rightArm.rotation.z = -0.22;
        body.rotation.z = Math.sin(elapsed * 2) * 0.03;
      } else {
        rightArm.rotation.x = 0;
        leftArm.rotation.z = 0.15 + Math.sin(elapsed * 2.8) * 0.08;
        rightArm.rotation.z = 1.45 + Math.sin(elapsed * 5.2) * 0.28;
        body.rotation.z = Math.sin(elapsed * 2.2) * 0.03;
      }

      // Subtle blinking every ~4 seconds
      const blinkCycle = elapsed % 4.2;
      const blinkScale = blinkCycle > 4.05 ? 0.15 : 1;
      leftEye.g.scale.y = blinkScale;
      rightEye.g.scale.y = blinkScale;
    },
  };
}
