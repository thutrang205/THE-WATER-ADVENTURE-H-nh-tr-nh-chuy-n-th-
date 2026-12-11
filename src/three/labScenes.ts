import * as THREE from 'three';
import { MascotMood } from '../data/curriculum';
import {
  ThreeRuntime,
  disposeObject3D,
  isSoftwareGl,
  makeFabricTexture,
  makeGrassTexture,
  makeTileTexture,
  makeWoodTexture,
} from './engine';
import { Mascot3DController, createMascot3D } from './mascot3d';

export interface LabTelemetry {
  // Lab 1
  m1Zone?: 'sun' | 'shade' | 'cold';
  m1HeatOn?: boolean;
  m1Melt?: number;
  m1Temp?: number;
  m1Seconds?: number;
  m1Running?: boolean;
  // Lab 2
  m2SunLevel?: number;
  m2FanOn?: boolean;
  m2Running?: boolean;
  m2Seconds?: number;
  m2Shirts?: Array<{ id: string; name: string; zone: 'sun' | 'wind' | 'shade'; dry: number }>;
  // Lab 3
  m3IsIcy?: boolean;
  m3MagnifierOn?: boolean;
  m3Droplets?: number;
  // Lab 4
  m4Filled?: boolean;
  m4Zone?: 'counter' | 'freezer' | 'fridge';
  m4CoolPower?: number;
  m4Running?: boolean;
  m4Seconds?: number;
  m4Temp?: number;
  m4FreezePct?: number;
}

export interface LabEvent {
  type: 'actionProgress' | 'actionComplete' | 'wrongAction' | 'observeComplete';
  message?: string;
}

export interface LabController {
  mascot: Mascot3DController;
  setMood: (mood: MascotMood) => void;
  setGuidedStep: (step: number) => void;
  action: (name: string, payload?: unknown) => void;
  dispose: () => void;
}

/* =========================================================
   3D HIGHLIGHT BEACON (Glowing Ring + Bobbing Arrow)
   ========================================================= */
interface HighlightBeacon {
  group: THREE.Group;
  setTarget: (x: number, y: number, z: number, visible: boolean) => void;
  update: (elapsed: number) => void;
}

function createHighlightBeacon(): HighlightBeacon {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.065, 10, 32),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.78,
      roughness: 0.2,
    })
  );
  ring.rotation.x = Math.PI / 2;

  const arrow = new THREE.Group();
  arrow.position.y = 1.65;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.45, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
    })
  );
  cone.rotation.x = Math.PI;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.42, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
    })
  );
  stem.position.y = 0.4;
  arrow.add(cone, stem);

  group.add(ring, arrow);
  group.visible = false;

  return {
    group,
    setTarget(x, y, z, visible) {
      group.position.set(x, y, z);
      group.visible = visible;
    },
    update(elapsed) {
      if (!group.visible) return;
      ring.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.08);
      arrow.position.y = 1.65 + Math.sin(elapsed * 5.2) * 0.18;
      arrow.rotation.y = elapsed * 1.8;
    },
  };
}

/* =========================================================
   COZY SUNLIT CLASSROOM BACKDROP (Labs 1, 3, 4)
   ========================================================= */
function createSunlitClassroom(woodTex: THREE.CanvasTexture, backZ = -4.2): THREE.Group {
  const room = new THREE.Group();

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(22, 9.5, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xfff5db, roughness: 0.88 })
  );
  wall.position.set(0, 4.75, backZ);
  wall.receiveShadow = true;
  room.add(wall);

  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(22, 1.5, 0.34),
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0xe7b988, roughness: 0.72 })
  );
  wainscot.position.set(0, 0.75, backZ + 0.04);
  room.add(wainscot);

  // Sunlit window on the left-back wall
  const winFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.9, 0.18),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.58 })
  );
  winFrame.position.set(-4.2, 4.0, backZ + 0.14);
  const winSky = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 2.4),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  winSky.position.set(-4.2, 4.0, backZ + 0.25);
  const mullionV = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 2.4, 0.12),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 })
  );
  mullionV.position.set(-4.2, 4.0, backZ + 0.26);
  const mullionH = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.1, 0.12),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 })
  );
  mullionH.position.set(-4.2, 4.0, backZ + 0.26);
  room.add(winFrame, winSky, mullionV, mullionH);

  // Classroom chalkboard on right-back wall
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 2.4, 0.16),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })
  );
  boardFrame.position.set(3.2, 4.1, backZ + 0.14);
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x1e5c45, roughness: 0.85 })
  );
  boardFace.position.set(3.2, 4.1, backZ + 0.24);
  room.add(boardFrame, boardFace);

  return room;
}

/* =========================================================
   LAB 1: GIẢI CỨU VIÊN ĐÁ (NÓNG CHẢY)
   ========================================================= */
export function mountLab1Scene(
  rt: ThreeRuntime,
  onTelemetry: (t: LabTelemetry) => void,
  onEvent: (ev: LabEvent) => void
): LabController {
  rt.setSkyColor(0xbce8ff, 0.012);
  rt.camera.position.set(0.2, 4.8, 10.2);
  rt.controls.target.set(-0.2, 1.35, 0);
  rt.controls.minDistance = 6;
  rt.controls.maxDistance = 15;

  const group = new THREE.Group();
  rt.scene.add(group);

  const woodTex = makeWoodTexture(rt.renderer);
  const tileTex = makeTileTexture(rt.renderer);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(18, 36),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.6 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  group.add(createSunlitClassroom(woodTex, -4.3));

  // Wooden lab table + cream experiment mat (inspired by reference)
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.36, 4.6),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })
  );
  table.position.set(0, 0.82, 0);
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);

  const labMat = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.06, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xfaf6ec, roughness: 0.55 })
  );
  labMat.position.set(0, 1.03, 0.05);
  labMat.receiveShadow = true;
  group.add(labMat);

  const zoneX: Record<'sun' | 'shade' | 'cold', number> = { sun: -3.2, shade: 0.1, cold: 3.3 };
  const zonePedestals: THREE.Mesh[] = [];

  (['sun', 'shade', 'cold'] as const).forEach((zk) => {
    const x = zoneX[zk];
    const plateCol = zk === 'sun' ? 0xfef3c7 : zk === 'shade' ? 0xdcfce7 : 0xdbeafe;
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.22, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: plateCol, roughness: 0.28 })
    );
    plate.position.set(x, 1.12, 0);
    plate.receiveShadow = true;
    plate.userData.zone = zk;
    group.add(plate);
    zonePedestals.push(plate);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.05, 8, 30),
      new THREE.MeshStandardMaterial({
        color: zk === 'sun' ? 0xf97316 : zk === 'shade' ? 0x16a34a : 0x2563eb,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 1.19, 0);
    group.add(ring);
  });

  // 3D Thermometer resting on the left front of the mat
  const thermGroup = new THREE.Group();
  thermGroup.position.set(-4.35, 1.09, 1.2);
  thermGroup.rotation.y = 0.35;
  const thermBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.07, 1.25),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  const thermBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 })
  );
  thermBulb.position.set(0, 0.02, 0.54);
  const thermMercury = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.9, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.2 })
  );
  thermMercury.rotation.x = Math.PI / 2;
  thermMercury.position.set(0, 0.04, 0.08);
  thermGroup.add(thermBody, thermBulb, thermMercury);
  group.add(thermGroup);

  // Sun + Warm Beam
  const sunGroup = new THREE.Group();
  sunGroup.position.set(zoneX.sun, 3.65, -0.35);
  const sunSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  const sunBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.32, 2.5, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sunBeam.position.y = -1.35;
  sunGroup.add(sunSphere, sunBeam);
  group.add(sunGroup);

  // Tree (Shade)
  const treeGroup = new THREE.Group();
  treeGroup.position.set(zoneX.shade, 1.0, -1.35);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.25, 1.65, 10),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
  );
  trunk.position.y = 0.82;
  trunk.castShadow = true;
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 14), canopyMat);
  c1.position.set(0, 1.95, 0.35);
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), canopyMat);
  c2.position.set(-0.55, 1.75, 0.25);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), canopyMat);
  c3.position.set(0.55, 1.75, 0.25);
  treeGroup.add(trunk, c1, c2, c3);
  group.add(treeGroup);

  // Ice Spikes (Cold)
  const coldGroup = new THREE.Group();
  coldGroup.position.set(zoneX.cold, 1.0, -1.25);
  const spikeMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.12,
    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
  });
  [-0.5, 0, 0.5].forEach((sx, i) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2 + (i % 2) * 0.45, 6), spikeMat);
    sp.position.set(sx, 0.6, 0);
    coldGroup.add(sp);
  });
  group.add(coldGroup);

  // Hero Composite 3D Ice Cube + Core + Glossy Puddle + Freed Droplet
  const iceRoot = new THREE.Group();
  iceRoot.position.set(zoneX.shade, 1.18, 0);
  group.add(iceRoot);

  const iceCluster = new THREE.Group();
  const iceOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0xcffafe,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.82,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.93,
    ior: 1.33,
    thickness: 1.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const iceOuter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.06, 1.18), iceOuterMat);
  iceOuter.position.y = 0.54;
  iceOuter.castShadow = true;

  const iceCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.48, 1),
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      transparent: true,
      opacity: 0.52,
      clearcoat: 1,
    })
  );
  iceCore.position.y = 0.54;

  const dripBeads: THREE.Mesh[] = [];
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.05, clearcoat: 1 });
  for (let b = 0; b < 4; b++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), beadMat);
    const ang = (b * Math.PI) / 2 + 0.4;
    bead.position.set(Math.cos(ang) * 0.58, 0.3 + (b % 2) * 0.25, Math.sin(ang) * 0.58);
    iceCluster.add(bead);
    dripBeads.push(bead);
  }

  iceCluster.add(iceOuter, iceCore);
  iceRoot.add(iceCluster);

  const miniDrop = new THREE.Group();
  miniDrop.position.y = 0.46;
  const miniBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.12, clearcoat: 1 })
  );
  miniBody.scale.set(1, 1.25, 1);
  const miniEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  miniEyeL.position.set(-0.08, 0.04, 0.21);
  const miniEyeR = miniEyeL.clone();
  miniEyeR.position.x = 0.08;
  miniDrop.add(miniBody, miniEyeL, miniEyeR);
  iceRoot.add(miniDrop);

  const puddleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.0, 0.05, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.04,
      clearcoat: 1,
      transparent: true,
      opacity: 0.86,
    })
  );
  puddleMesh.position.y = 0.03;
  puddleMesh.scale.set(0.24, 1, 0.24);
  iceRoot.add(puddleMesh);

  const beacon = createHighlightBeacon();
  group.add(beacon.group);

  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.08);
  mascot.setTargetPosition(-4.75, 0, 2.25, true);
  mascot.lookAtPoint(zoneX.shade, 0);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  let guidedStep = 0;
  let curZone: 'sun' | 'shade' | 'cold' = 'shade';
  let heatOn = true;
  let running = false;
  let seconds = 0;
  let melt = 0;
  let simTimer = 0;
  let obsSent = false;

  const emit = () => {
    const temp = curZone === 'sun' ? (heatOn ? 36 : 24) : curZone === 'shade' ? 22 : -2;
    onTelemetry({
      m1Zone: curZone,
      m1HeatOn: heatOn,
      m1Melt: melt,
      m1Temp: temp,
      m1Seconds: seconds,
      m1Running: running,
    });
  };
  emit();

  const updateGuidancePositions = () => {
    if (guidedStep === 2 || guidedStep === 3) {
      beacon.setTarget(zoneX.sun, 1.18, 0, curZone !== 'sun');
      mascot.setTargetPosition(-1.7, 0, 2.25);
      mascot.lookAtPoint(zoneX.sun, 0);
      mascot.setPointing(true);
    } else if (melt >= 100) {
      beacon.setTarget(0, 0, 0, false);
      mascot.setPointing(false);
      mascot.setTargetPosition(zoneX[curZone] + 1.55, 0, 2.05);
      mascot.lookAtPoint(zoneX[curZone], 0);
    } else {
      beacon.setTarget(0, 0, 0, false);
      mascot.setPointing(false);
      mascot.setTargetPosition(-4.75, 0, 2.25);
      mascot.lookAtPoint(zoneX[curZone], 0);
    }
  };

  const applyZoneChoice = (zk: 'sun' | 'shade' | 'cold') => {
    curZone = zk;
    mascot.triggerHop(0.42);
    if (guidedStep === 2 || guidedStep === 3) {
      if (zk === 'sun') {
        beacon.setTarget(zoneX.sun, 1.18, 0, false);
        mascot.setPointing(false);
        mascot.setTargetPosition(-1.6, 0, 2.15);
        mascot.lookAtPoint(zoneX.sun, 0);
        // Auto-start simulation strictly when student completes required 3D drag!
        running = true;
        onEvent({
          type: 'actionComplete',
          message: 'Hay quá! Viên đá đã nằm dưới ánh nắng 36°C rồi. Tớ bắt đầu bấm giờ — cậu quan sát xem điều gì xảy ra nhé!',
        });
      } else if (zk === 'cold') {
        onEvent({
          type: 'wrongAction',
          message: 'Ôi, ở đây lạnh -2°C nên đá không tan được đâu! Cậu thử kéo viên đá sang ô Ánh nắng màu vàng bên trái xem nào!',
        });
      } else {
        onEvent({
          type: 'wrongAction',
          message: 'Trong bóng râm (22°C) đá tan chậm lắm! Cậu kéo viên đá sang ô Ánh nắng màu vàng bên trái thử xem!',
        });
      }
    }
    emit();
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.18);
  const intersectPt = new THREE.Vector3();
  let isDraggingIce = false;

  const updatePointer = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.intersectObject(iceRoot, true).length > 0) {
      isDraggingIce = true;
      rt.controls.enabled = false;
      return;
    }
    const plateHits = raycaster.intersectObjects(zonePedestals, false);
    if (plateHits.length > 0) {
      applyZoneChoice(plateHits[0].object.userData.zone as 'sun' | 'shade' | 'cold');
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDraggingIce) return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
      iceRoot.position.x = THREE.MathUtils.clamp(intersectPt.x, -4.3, 4.3);
      iceRoot.position.z = THREE.MathUtils.clamp(intersectPt.z, -1.2, 1.2);
    }
  };

  const onPointerUp = () => {
    if (!isDraggingIce) return;
    isDraggingIce = false;
    rt.controls.enabled = true;
    let best: 'sun' | 'shade' | 'cold' = 'shade';
    let bestDist = Infinity;
    for (const zk of ['sun', 'shade', 'cold'] as const) {
      const dist = Math.abs(iceRoot.position.x - zoneX[zk]);
      if (dist < bestDist) {
        bestDist = dist;
        best = zk;
      }
    }
    applyZoneChoice(best);
  };

  const domEl = rt.renderer.domElement;
  domEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    beacon.update(elapsed);

    if (!isDraggingIce) {
      iceRoot.position.x = THREE.MathUtils.damp(iceRoot.position.x, zoneX[curZone], 8, dt);
      iceRoot.position.z = THREE.MathUtils.damp(iceRoot.position.z, 0, 8, dt);
    }

    sunSphere.scale.setScalar(heatOn ? 1 + Math.sin(elapsed * 3) * 0.05 : 0.72);
    sunBeam.visible = heatOn;

    // Sync 3D thermometer mercury height with temperature
    const curTemp = curZone === 'sun' ? (heatOn ? 36 : 24) : curZone === 'shade' ? 22 : -2;
    const tNorm = THREE.MathUtils.clamp((curTemp + 10) / 50, 0.15, 1);
    thermMercury.scale.y = THREE.MathUtils.damp(thermMercury.scale.y, tNorm, 6, dt);

    if (running) {
      simTimer += dt;
      if (simTimer >= 0.45) {
        simTimer = 0;
        seconds += 1;
        if (curZone === 'sun') melt = Math.min(100, melt + (heatOn ? 15 : 5));
        else if (curZone === 'shade') melt = Math.min(100, melt + 4);
        if (melt >= 100) {
          running = false;
          mascot.setMood('cheering');
          mascot.triggerHop(0.75);
          updateGuidancePositions();
          if (!obsSent) {
            obsSent = true;
            onEvent({
              type: 'observeComplete',
              message: 'Tuyệt quá! Viên đá đã tan chảy hoàn toàn thành nước và giải cứu bạn ấy rồi! Cậu giải thích hiện tượng ở bảng bên phải nhé!',
            });
          }
        }
        emit();
      }
    }

    const iceScale = Math.max(0.01, 1 - (melt / 100) * 0.95);
    iceCluster.visible = melt < 98;
    iceCluster.scale.set(iceScale, iceScale, iceScale);
    dripBeads.forEach((b, idx) => {
      b.visible = running && melt > 4;
      b.position.y = 0.55 - ((elapsed * 0.65 + idx * 0.25) % 0.5);
    });

    const pScale = 0.24 + (melt / 100) * 0.94;
    puddleMesh.scale.set(pScale, 1, pScale);

    if (melt >= 95) {
      miniDrop.position.y = 0.35 + Math.abs(Math.sin(elapsed * 5)) * 0.35;
      miniDrop.rotation.y = elapsed * 2.5;
    } else {
      miniDrop.position.y = 0.42 * iceScale;
    }
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    setGuidedStep(step) {
      guidedStep = step;
      updateGuidancePositions();
    },
    action(name, payload) {
      if (name === 'setZone' && payload) {
        applyZoneChoice(payload as 'sun' | 'shade' | 'cold');
      } else if (name === 'toggleHeat') {
        heatOn = !heatOn;
        emit();
      } else if (name === 'toggleRun') {
        if (melt >= 100) {
          melt = 0;
          obsSent = false;
        }
        running = !running;
        emit();
      } else if (name === 'pause') {
        running = false;
        emit();
      } else if (name === 'reset') {
        running = false;
        seconds = 0;
        melt = 0;
        obsSent = false;
        curZone = 'shade';
        mascot.setMood('happy');
        updateGuidancePositions();
        emit();
      }
    },
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      rt.controls.enabled = true;
      rt.scene.remove(group);
      disposeObject3D(group);
      woodTex.dispose();
      tileTex.dispose();
    },
  };
}

/* =========================================================
   LAB 2: CỨU NHỮNG CHIẾC ÁO ƯỚT (BAY HƠI)
   ========================================================= */
export function mountLab2Scene(
  rt: ThreeRuntime,
  onTelemetry: (t: LabTelemetry) => void,
  onEvent: (ev: LabEvent) => void
): LabController {
  rt.setSkyColor(0x9be0ff, 0.012);
  rt.camera.position.set(0, 4.4, 10.6);
  rt.controls.target.set(0, 1.7, 0);
  rt.controls.minDistance = 6.5;
  rt.controls.maxDistance = 17;

  const group = new THREE.Group();
  rt.scene.add(group);

  const grassTex = makeGrassTexture(rt.renderer);
  const woodTex = makeWoodTexture(rt.renderer);
  const fabricTex = makeFabricTexture(rt.renderer);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(22, 36),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Garden picket fence perimeter (replaces empty void)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  for (let fx = -7.5; fx <= 7.5; fx += 0.95) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.1), fenceMat);
    picket.position.set(fx, 0.67, -4.4);
    picket.castShadow = true;
    group.add(picket);
  }
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(16, 0.14, 0.08), fenceMat);
  fenceRail.position.set(0, 0.88, -4.34);
  group.add(fenceRail);

  // Fluffy 3D Clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  [
    [-4.2, 6.0, -5.0],
    [3.8, 5.7, -5.5],
  ].forEach(([cx, cy, cz]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const cMain = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), cloudMat);
    const cL = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), cloudMat);
    cL.position.set(-0.6, -0.1, 0);
    const cR = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), cloudMat);
    cR.position.set(0.62, -0.08, 0);
    cg.add(cMain, cL, cR);
    group.add(cg);
  });

  const postMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72 });
  [-4.6, 4.6].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.6, 12), postMat);
    post.position.set(px, 1.8, 0);
    post.castShadow = true;
    group.add(post);
  });

  const ropeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-4.6, 3.25, 0),
    new THREE.Vector3(0, 2.95, 0),
    new THREE.Vector3(4.6, 3.25, 0)
  );
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(ropeCurve, 24, 0.035, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
  );
  group.add(rope);

  const zoneX: Record<'sun' | 'wind' | 'shade', number> = { sun: -2.9, wind: 0, shade: 2.9 };
  (['sun', 'wind', 'shade'] as const).forEach((zk) => {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.22, 0.08, 22),
      new THREE.MeshStandardMaterial({
        color: zk === 'sun' ? 0xfef08a : zk === 'wind' ? 0xbae6fd : 0xbbf7d0,
        roughness: 0.65,
      })
    );
    pad.position.set(zoneX[zk], 0.04, 0);
    group.add(pad);
  });

  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 22, 22),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  sunMesh.position.set(-3.2, 5.2, -1.6);
  group.add(sunMesh);

  const tree = new THREE.Group();
  tree.position.set(3.4, 0, -1.55);
  const trTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 10), postMat);
  trTrunk.position.y = 1.1;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 })
  );
  canopy.position.set(-0.2, 2.75, 0.6);
  tree.add(trTrunk, canopy);
  group.add(tree);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(0, 0, -1.75);
  const fanBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.55, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
  );
  fanBase.position.y = 0.07;
  const fanStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 1.9, 12),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.3 })
  );
  fanStand.position.y = 1.0;
  const fanRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.055, 10, 26),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
  );
  fanRing.position.set(0, 2.1, 0.15);
  const fanBlades = new THREE.Group();
  fanBlades.position.set(0, 2.1, 0.15);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28 });
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.04), bladeMat);
    blade.rotation.z = (b * Math.PI) / 2;
    blade.position.set(
      Math.cos((b * Math.PI) / 2 + Math.PI / 2) * 0.28,
      Math.sin((b * Math.PI) / 2 + Math.PI / 2) * 0.28,
      0
    );
    fanBlades.add(blade);
  }
  fanGroup.add(fanBase, fanStand, fanRing, fanBlades);
  group.add(fanGroup);

  const windStreaks: THREE.Mesh[] = [];
  for (let w = 0; w < 4; w++) {
    const st = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.025, 0.7, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55 })
    );
    st.rotation.x = Math.PI / 2;
    st.position.set(-0.4 + w * 0.26, 2.0 + (w % 2) * 0.25, -1.0);
    group.add(st);
    windStreaks.push(st);
  }

  interface ShirtState {
    id: string;
    name: string;
    baseHex: number;
    zone: 'sun' | 'wind' | 'shade';
    dry: number;
    group: THREE.Group;
    mat: THREE.MeshStandardMaterial;
    droplets: THREE.Mesh[];
  }

  const shirtConfigs: Array<{ id: string; name: string; color: number; zone: 'sun' | 'wind' | 'shade' }> = [
    { id: 's1', name: 'Áo Xanh', color: 0x38bdf8, zone: 'sun' },
    { id: 's2', name: 'Áo Vàng', color: 0xfacc15, zone: 'wind' },
    { id: 's3', name: 'Áo Hồng', color: 0xf472b6, zone: 'shade' },
  ];

  const shirts: ShirtState[] = shirtConfigs.map((cfg) => {
    const sg = new THREE.Group();
    sg.userData.shirtId = cfg.id;
    const mat = new THREE.MeshStandardMaterial({
      map: fabricTex,
      color: cfg.color,
      roughness: 0.78,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.08, 0.22), mat);
    torso.position.y = -0.62;
    torso.castShadow = true;

    // Collar + vertical fabric pleats for realistic cloth silhouette
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI), mat);
    collar.position.set(0, -0.09, 0.11);
    collar.rotation.z = Math.PI;
    const pleatL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.02, 8), mat);
    pleatL.position.set(-0.22, -0.63, 0.09);
    const pleatR = pleatL.clone();
    pleatR.position.x = 0.22;

    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.2), mat);
    lSleeve.position.set(-0.56, -0.26, 0);
    lSleeve.rotation.z = 0.45;
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.2), mat);
    rSleeve.position.set(0.56, -0.26, 0);
    rSleeve.rotation.z = -0.45;
    const peg = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.22, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x92400e })
    );
    peg.position.set(0, -0.02, 0);
    sg.add(torso, collar, pleatL, pleatR, lSleeve, rSleeve, peg);

    const droplets: THREE.Mesh[] = [];
    const dropM = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.08, clearcoat: 1 });
    for (let d = 0; d < 6; d++) {
      const dr = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), dropM);
      dr.position.set(-0.26 + (d % 3) * 0.26, -0.45 - Math.floor(d / 3) * 0.35, 0.14);
      sg.add(dr);
      droplets.push(dr);
    }

    sg.traverse((c) => {
      c.userData.shirtId = cfg.id;
    });
    sg.position.set(zoneX[cfg.zone], 3.05, 0);
    group.add(sg);
    return { ...cfg, baseHex: cfg.color, dry: 20, group: sg, mat, droplets };
  });

  const moteCount = 18;
  const motes = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.04, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55 }),
    moteCount
  );
  motes.frustumCulled = false;
  group.add(motes);
  const mDummy = new THREE.Object3D();

  const beacon = createHighlightBeacon();
  group.add(beacon.group);

  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.08);
  mascot.setTargetPosition(-4.75, 0, 2.25, true);
  mascot.lookAtPoint(0, 0);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  let guidedStep = 0;
  let movedShirtCount = 0;
  let sunLevel = 2;
  let fanOn = true;
  let running = false;
  let seconds = 0;
  let simTimer = 0;
  let obsSent = false;

  const emit = () => {
    onTelemetry({
      m2SunLevel: sunLevel,
      m2FanOn: fanOn,
      m2Running: running,
      m2Seconds: seconds,
      m2Shirts: shirts.map((s) => ({ id: s.id, name: s.name, zone: s.zone, dry: s.dry })),
    });
  };
  emit();

  const updateGuidance = () => {
    if (guidedStep === 2 || guidedStep === 3) {
      beacon.setTarget(zoneX.wind, 0.12, 0, movedShirtCount === 0);
      mascot.setTargetPosition(-1.6, 0, 2.35);
      mascot.lookAtPoint(0, 0);
      mascot.setPointing(true);
    } else {
      beacon.setTarget(0, 0, 0, false);
      mascot.setPointing(false);
      mascot.setTargetPosition(-4.75, 0, 2.25);
      mascot.lookAtPoint(0, 0);
    }
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const pt = new THREE.Vector3();
  let draggedShirt: ShirtState | null = null;

  const updatePointer = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    const shirtHits = raycaster.intersectObjects(
      shirts.map((s) => s.group),
      true
    );
    if (shirtHits.length > 0) {
      const sid = shirtHits[0].object.userData.shirtId;
      draggedShirt = shirts.find((s) => s.id === sid) || null;
      if (draggedShirt) rt.controls.enabled = false;
      return;
    }
    if (raycaster.intersectObject(fanGroup, true).length > 0) {
      fanOn = !fanOn;
      mascot.triggerHop(0.35);
      emit();
      return;
    }
    if (raycaster.intersectObject(sunMesh, false).length > 0) {
      sunLevel = (sunLevel % 3) + 1;
      mascot.triggerHop(0.35);
      emit();
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!draggedShirt) return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.ray.intersectPlane(dragPlane, pt)) {
      draggedShirt.group.position.x = THREE.MathUtils.clamp(pt.x, -3.9, 3.9);
    }
  };

  const onPointerUp = () => {
    if (!draggedShirt) return;
    let best: 'sun' | 'wind' | 'shade' = 'wind';
    let bestD = Infinity;
    for (const zk of ['sun', 'wind', 'shade'] as const) {
      const dist = Math.abs(draggedShirt.group.position.x - zoneX[zk]);
      if (dist < bestD) {
        bestD = dist;
        best = zk;
      }
    }
    draggedShirt.zone = best;
    draggedShirt = null;
    rt.controls.enabled = true;
    movedShirtCount++;
    if (guidedStep === 2 || guidedStep === 3) {
      if (best === 'shade') {
        onEvent({
          type: 'wrongAction',
          message: 'Trong bóng râm mát ít gió nên áo lâu khô lắm! Cậu thử kéo áo sang vùng Ánh nắng hoặc trước Quạt gió xem nào!',
        });
      } else {
        beacon.setTarget(0, 0, 0, false);
        mascot.setPointing(false);
        mascot.triggerHop(0.5);
        running = true;
        onEvent({
          type: 'actionComplete',
          message: 'Tuyệt quá! Cậu đã phơi áo ở nơi thoáng nắng gió rồi. Tớ bắt đầu cho nắng gió thổi — cậu quan sát độ khô nhé!',
        });
      }
    }
    emit();
  };

  const domEl = rt.renderer.domElement;
  domEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const wetTint = new THREE.Color(0x334155);
  const dryTint = new THREE.Color();

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    beacon.update(elapsed);

    sunMesh.scale.setScalar(0.75 + sunLevel * 0.2);
    if (fanOn) fanBlades.rotation.z -= dt * 14;

    windStreaks.forEach((ws, idx) => {
      ws.visible = fanOn;
      if (fanOn) ws.position.z = -1.0 + ((elapsed * 2.8 + idx * 0.45) % 2.1);
    });

    const counts: Record<string, number> = { sun: 0, wind: 0, shade: 0 };
    const idxInZone: Record<string, number> = {};
    shirts.forEach((s) => {
      idxInZone[s.id] = counts[s.zone];
      counts[s.zone]++;
    });

    shirts.forEach((s, i) => {
      if (s !== draggedShirt) {
        const total = counts[s.zone];
        const offset = (idxInZone[s.id] - (total - 1) / 2) * 0.95;
        s.group.position.x = THREE.MathUtils.damp(s.group.position.x, zoneX[s.zone] + offset, 8, dt);
      }
      const nx = s.group.position.x / 4.6;
      s.group.position.y = 3.0 + nx * nx * 0.25;
      const swayAmt = fanOn && s.zone === 'wind' ? 0.22 : 0.05;
      s.group.rotation.x = Math.sin(elapsed * (fanOn ? 6.5 : 2.2) + i) * swayAmt;

      const dryRatio = s.dry / 100;
      dryTint.setHex(s.baseHex).lerp(wetTint, (1 - dryRatio) * 0.44);
      s.mat.color.copy(dryTint);
      s.mat.roughness = 0.45 + dryRatio * 0.35;
      s.droplets.forEach((dr) => {
        dr.visible = s.dry < 96;
        dr.scale.setScalar(Math.max(0.001, 1 - dryRatio));
      });
    });

    motes.visible = running;
    if (running) {
      for (let m = 0; m < moteCount; m++) {
        const sh = shirts[m % shirts.length];
        if (sh.dry >= 100) {
          mDummy.scale.setScalar(0.001);
        } else {
          const rise = (elapsed * 0.9 + m * 0.31) % 1.4;
          mDummy.position.set(
            sh.group.position.x + Math.sin(elapsed * 3 + m) * 0.25,
            sh.group.position.y - 0.5 + rise,
            0.15
          );
          mDummy.scale.setScalar(1 - rise / 1.5);
        }
        mDummy.updateMatrix();
        motes.setMatrixAt(m, mDummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    }

    if (running) {
      simTimer += dt;
      if (simTimer >= 0.5) {
        simTimer = 0;
        seconds += 1;
        shirts.forEach((s) => {
          if (s.dry >= 100) return;
          let rate = 2.5;
          if (s.zone === 'sun') rate = 4.5 + sunLevel * 3.8;
          else if (s.zone === 'wind') rate = fanOn ? 12.5 : 3.5;
          else rate = fanOn ? 5 : 2.5;
          s.dry = Math.min(100, s.dry + rate);
        });
        if (!obsSent && shirts.some((s) => s.dry >= 100)) {
          obsSent = true;
          mascot.setMood('cheering');
          mascot.triggerHop(0.6);
          onEvent({
            type: 'observeComplete',
            message: 'Nhìn kìa! Chiếc áo ở nơi nắng và gió đã khô 100% trước tiên rồi! Cậu giải thích vì sao ở bảng bên phải nhé!',
          });
        }
        if (shirts.every((s) => s.dry >= 100)) {
          running = false;
        }
        emit();
      }
    }
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    setGuidedStep(step) {
      guidedStep = step;
      updateGuidance();
    },
    action(name, payload) {
      if (name === 'setSun') {
        sunLevel = Number(payload);
        emit();
      } else if (name === 'toggleFan') {
        fanOn = !fanOn;
        emit();
      } else if (name === 'movePinkToWind') {
        const pink = shirts.find((s) => s.id === 's3');
        if (pink) {
          pink.zone = 'wind';
          movedShirtCount++;
        }
        if (guidedStep === 2 || guidedStep === 3) {
          beacon.setTarget(0, 0, 0, false);
          mascot.setPointing(false);
          mascot.triggerHop(0.5);
          running = true;
          onEvent({
            type: 'actionComplete',
            message: 'Tuyệt quá! Cậu đã đưa Áo Hồng ra trước quạt gió rồi. Tớ bắt đầu bấm giờ — cậu quan sát độ khô nhé!',
          });
        }
        emit();
      } else if (name === 'toggleRun') {
        running = !running;
        emit();
      } else if (name === 'pause') {
        running = false;
        emit();
      } else if (name === 'reset') {
        running = false;
        seconds = 0;
        obsSent = false;
        movedShirtCount = 0;
        shirts.forEach((s, idx) => {
          s.dry = 20;
          s.zone = idx === 0 ? 'sun' : idx === 1 ? 'wind' : 'shade';
        });
        mascot.setMood('happy');
        updateGuidance();
        emit();
      }
    },
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      rt.controls.enabled = true;
      rt.scene.remove(group);
      disposeObject3D(group);
      grassTex.dispose();
      woodTex.dispose();
      fabricTex.dispose();
    },
  };
}

/* =========================================================
   LAB 3: TRUY TÌM GIỌT NƯỚC BÍ ẨN (NGƯNG TỤ)
   ========================================================= */
export function mountLab3Scene(
  rt: ThreeRuntime,
  onTelemetry: (t: LabTelemetry) => void,
  onEvent: (ev: LabEvent) => void
): LabController {
  rt.setSkyColor(0xbce8ff, 0.013);
  rt.camera.position.set(0.3, 3.2, 6.4);
  rt.controls.target.set(0, 1.5, 0);
  rt.controls.minDistance = 2.6;
  rt.controls.maxDistance = 10;

  const group = new THREE.Group();
  rt.scene.add(group);

  const tileTex = makeTileTexture(rt.renderer);
  const woodTex = makeWoodTexture(rt.renderer);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(16, 32),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.55 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  group.add(createSunlitClassroom(woodTex, -4.1));

  const bench = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.7, 0.72, 32),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 })
  );
  bench.position.y = 0.36;
  bench.receiveShadow = true;
  group.add(bench);

  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.3, 0.07, 28),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
  );
  coaster.position.y = 0.75;
  group.add(coaster);

  const glassProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.9, 0.0),
    new THREE.Vector2(1.06, 2.1),
    new THREE.Vector2(1.12, 2.2),
    new THREE.Vector2(1.02, 2.2),
    new THREE.Vector2(0.86, 0.12),
    new THREE.Vector2(0.0, 0.12),
  ];
  const glassMesh = new THREE.Mesh(
    new THREE.LatheGeometry(glassProfile, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f7ff,
      roughness: 0.05,
      transparent: true,
      opacity: 0.36,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  glassMesh.position.y = 0.79;
  glassMesh.renderOrder = 3;
  group.add(glassMesh);

  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.84, 1.48, 30),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      transparent: true,
      opacity: 0.76,
      clearcoat: 1,
    })
  );
  waterMesh.position.y = 1.62;
  waterMesh.renderOrder = 1;
  group.add(waterMesh);

  const iceCubesInside: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ic = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.34, 0.38),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.1,
        clearcoat: 1,
        transparent: true,
        opacity: 0.88,
      })
    );
    ic.position.set(Math.cos((i * Math.PI) / 2) * 0.36, 2.22, Math.sin((i * Math.PI) / 2) * 0.36);
    ic.rotation.set(i * 0.4, i * 0.7, 0.2);
    group.add(ic);
    iceCubesInside.push(ic);
  }

  const vaporCount = 46;
  const vaporMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 }),
    vaporCount
  );
  vaporMesh.frustumCulled = false;
  group.add(vaporMesh);

  const vaporParticles = Array.from({ length: vaporCount }, (_, i) => ({
    angle: (i / vaporCount) * Math.PI * 2,
    radius: 1.3 + (i % 5) * 0.36,
    y: 0.96 + (i % 7) * 0.26,
    speed: 0.55 + (i % 4) * 0.25,
  }));
  const vDummy = new THREE.Object3D();

  const dropCount = 34;
  const dropMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.052, 10, 10),
    new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.05, clearcoat: 1 }),
    dropCount
  );
  dropMesh.frustumCulled = false;
  group.add(dropMesh);

  const condDrops = Array.from({ length: dropCount }, (_, i) => ({
    angle: (i * 2.39996) % (Math.PI * 2),
    y: 1.0 + ((i * 0.19) % 1.35),
    growth: (i % 5) * 0.2,
    slide: 0.04 + (i % 3) * 0.03,
  }));

  // Clickable 3D Magnifying Glass
  const magGroup = new THREE.Group();
  const magRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.065, 12, 28),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.25 })
  );
  const magGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.04, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.04,
      clearcoat: 1,
    })
  );
  magGlass.rotation.x = Math.PI / 2;
  const magHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, 0.85, 12),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
  );
  magHandle.position.set(0.62, -0.62, 0);
  magHandle.rotation.z = Math.PI / 4;
  magGroup.add(magRim, magGlass, magHandle);
  magGroup.position.set(1.75, 1.85, 1.35);
  group.add(magGroup);

  const beacon = createHighlightBeacon();
  group.add(beacon.group);

  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.06);
  mascot.setTargetPosition(-2.65, 0, 1.25, true);
  mascot.lookAtPoint(0, 0.5);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  let guidedStep = 0;
  let isIcy = true;
  let magnifierOn = false;
  let observeElapsed = 0;
  let obsSent = false;

  const emit = () => {
    onTelemetry({
      m3IsIcy: isIcy,
      m3MagnifierOn: magnifierOn,
      m3Droplets: isIcy ? dropCount : 0,
    });
  };
  emit();

  const updateGuidance = () => {
    if (guidedStep === 2 || guidedStep === 3) {
      beacon.setTarget(1.75, 1.1, 1.35, !magnifierOn);
      mascot.setTargetPosition(-2.15, 0, 1.5);
      mascot.lookAtPoint(1.5, 1.0);
      mascot.setPointing(true);
    } else {
      beacon.setTarget(0, 0, 0, false);
      mascot.setPointing(false);
      mascot.setTargetPosition(-2.65, 0, 1.25);
      mascot.lookAtPoint(0, 0.5);
    }
  };

  const toggleZoom = () => {
    magnifierOn = !magnifierOn;
    if (magnifierOn) {
      rt.camera.position.set(1.2, 2.25, 3.6);
      rt.controls.target.set(0.4, 1.75, 0);
      if (guidedStep === 2 || guidedStep === 3) {
        beacon.setTarget(0, 0, 0, false);
        mascot.setPointing(false);
        mascot.triggerHop(0.45);
        onEvent({
          type: 'actionComplete',
          message: 'Kính lúp đã phóng đại thành cốc rồi! Cậu nhìn kỹ các hạt hơi nước bên ngoài và mực nước bên trong nhé!',
        });
      }
    } else {
      rt.camera.position.set(0.3, 3.2, 6.4);
      rt.controls.target.set(0, 1.5, 0);
    }
    emit();
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onPointerDown = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.intersectObject(magGroup, true).length > 0) {
      toggleZoom();
    }
  };
  rt.renderer.domElement.addEventListener('pointerdown', onPointerDown);

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    beacon.update(elapsed);

    magGroup.position.x = THREE.MathUtils.damp(magGroup.position.x, magnifierOn ? 1.05 : 1.75, 6, dt);
    magGroup.position.z = THREE.MathUtils.damp(magGroup.position.z, magnifierOn ? 0.92 : 1.35, 6, dt);
    magGroup.lookAt(0, 1.7, 0);

    iceCubesInside.forEach((ic, idx) => {
      ic.visible = isIcy;
      ic.position.y = 2.21 + Math.sin(elapsed * 2 + idx) * 0.03;
    });

    vaporParticles.forEach((vp, idx) => {
      vp.angle += dt * vp.speed * 0.45;
      const rad = vp.radius + Math.sin(elapsed * 2.2 + idx) * 0.16;
      vDummy.position.set(
        Math.cos(vp.angle) * rad,
        vp.y + Math.cos(elapsed * 1.8 + idx) * 0.12,
        Math.sin(vp.angle) * rad
      );
      vDummy.scale.setScalar(magnifierOn ? 1.45 : 0.9);
      vDummy.updateMatrix();
      vaporMesh.setMatrixAt(idx, vDummy.matrix);
    });
    vaporMesh.instanceMatrix.needsUpdate = true;

    dropMesh.visible = isIcy;
    if (isIcy) {
      condDrops.forEach((cd, idx) => {
        cd.growth = (cd.growth + dt * 0.28) % 1.35;
        if (cd.growth > 1.0) cd.y -= dt * cd.slide;
        if (cd.y < 0.9) {
          cd.y = 2.25;
          cd.growth = 0.05;
        }
        const t = (cd.y - 0.79) / 2.2;
        const wallRadius = 0.92 + t * 0.16;
        vDummy.position.set(Math.cos(cd.angle) * wallRadius, cd.y, Math.sin(cd.angle) * wallRadius);
        const s = Math.min(1.25, cd.growth) * (magnifierOn ? 1.3 : 1.0);
        vDummy.scale.set(s, s * 1.25, s);
        vDummy.updateMatrix();
        dropMesh.setMatrixAt(idx, vDummy.matrix);
      });
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    if (guidedStep === 4 && magnifierOn && !obsSent) {
      observeElapsed += dt;
      if (observeElapsed >= 2.2) {
        obsSent = true;
        mascot.setMood('cheering');
        onEvent({
          type: 'observeComplete',
          message: 'Cậu thấy rõ chưa: mực nước bên trong không vơi đi mà giọt nước đọng ở mặt ngoài thành cốc! Cậu giải thích ở bảng bên phải nhé!',
        });
      }
    }
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    setGuidedStep(step) {
      guidedStep = step;
      if (step === 4) observeElapsed = 0;
      updateGuidance();
    },
    action(name, payload) {
      if (name === 'setIcy') {
        isIcy = Boolean(payload);
        mascot.triggerHop(0.35);
        emit();
      } else if (name === 'toggleMagnifier') {
        toggleZoom();
      } else if (name === 'reset') {
        isIcy = true;
        magnifierOn = false;
        obsSent = false;
        observeElapsed = 0;
        rt.camera.position.set(0.3, 3.2, 6.4);
        rt.controls.target.set(0, 1.5, 0);
        updateGuidance();
        emit();
      }
    },
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      rt.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      rt.scene.remove(group);
      disposeObject3D(group);
      tileTex.dispose();
      woodTex.dispose();
    },
  };
}

/* =========================================================
   LAB 4: CHẾ TẠO NHỮNG VIÊN ĐÁ (ĐÔNG ĐẶC)
   ========================================================= */
export function mountLab4Scene(
  rt: ThreeRuntime,
  onTelemetry: (t: LabTelemetry) => void,
  onEvent: (ev: LabEvent) => void
): LabController {
  rt.setSkyColor(0xc7e9ff, 0.013);
  rt.camera.position.set(0, 4.9, 10.2);
  rt.controls.target.set(0, 1.4, 0);
  rt.controls.minDistance = 6;
  rt.controls.maxDistance = 16;

  const group = new THREE.Group();
  rt.scene.add(group);

  const tileTex = makeTileTexture(rt.renderer);
  const woodTex = makeWoodTexture(rt.renderer);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(18, 32),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.55 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  group.add(createSunlitClassroom(woodTex, -4.3));

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.0, 3.2),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 })
  );
  counter.position.set(-2.3, 0.5, 0.2);
  counter.castShadow = true;
  counter.receiveShadow = true;
  counter.userData.zone = 'counter';
  group.add(counter);

  const pitcherGroup = new THREE.Group();
  pitcherGroup.position.set(-3.4, 1.0, -0.2);
  const pitcherBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.5, 1.15, 22),
    new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.65, clearcoat: 1 })
  );
  pitcherBody.position.y = 0.58;
  const pitcherWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.45, 0.85, 18),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.1, transparent: true, opacity: 0.82 })
  );
  pitcherWater.position.y = 0.46;
  const pitcherHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.05, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 })
  );
  pitcherHandle.rotation.z = -Math.PI / 2;
  pitcherHandle.position.set(-0.46, 0.62, 0);
  pitcherGroup.add(pitcherBody, pitcherWater, pitcherHandle);
  group.add(pitcherGroup);

  const pourStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.04, 1.1, 10),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
  );
  pourStream.position.set(-2.25, 1.55, 0.2);
  pourStream.rotation.z = -0.35;
  pourStream.visible = false;
  group.add(pourStream);

  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(2.5, 0, -0.1);
  group.add(fridgeGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 });
  const fridgeBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 0.25), bodyMat);
  fridgeBack.position.set(0, 1.8, -1.0);
  const fridgeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 2.1), bodyMat);
  fridgeLeft.position.set(-1.5, 1.8, 0);
  const fridgeRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 2.1), bodyMat);
  fridgeRight.position.set(1.5, 1.8, 0);
  const fridgeTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 2.1), bodyMat);
  fridgeTop.position.set(0, 3.5, 0);
  const fridgeDivider = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 2.0), bodyMat);
  fridgeDivider.position.set(0, 1.65, 0);
  const fridgeBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 2.1), bodyMat);
  fridgeBase.position.set(0, 0.125, 0);
  fridgeGroup.add(fridgeBack, fridgeLeft, fridgeRight, fridgeTop, fridgeDivider, fridgeBase);

  const freezerZone = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.16, 1.75),
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.28,
      roughness: 0.25,
    })
  );
  freezerZone.position.set(0, 1.82, 0);
  freezerZone.userData.zone = 'freezer';
  fridgeGroup.add(freezerZone);

  const fridgeZone = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.16, 1.75),
    new THREE.MeshStandardMaterial({ color: 0xbbf7d0, roughness: 0.4 })
  );
  fridgeZone.position.set(0, 0.32, 0);
  fridgeZone.userData.zone = 'fridge';
  fridgeGroup.add(fridgeZone);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(1.55, 2.55, 1.05);
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.05, 1.68, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.15 })
  );
  doorMesh.position.set(-1.52, 0, 0);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.7, 10),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.25 })
  );
  handle.position.set(-2.75, 0, 0.12);
  doorPivot.add(doorMesh, handle);
  doorPivot.rotation.y = 1.65;
  fridgeGroup.add(doorPivot);

  const trayGroup = new THREE.Group();
  const zoneCoords: Record<'counter' | 'freezer' | 'fridge', [number, number, number]> = {
    counter: [-1.6, 1.04, 0.3],
    freezer: [2.5, 1.94, 0.05],
    fridge: [2.5, 0.44, 0.05],
  };
  trayGroup.position.set(...zoneCoords.counter);
  group.add(trayGroup);

  const trayFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.24, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.32 })
  );
  trayFrame.position.y = 0.12;
  trayFrame.castShadow = true;
  trayGroup.add(trayFrame);

  const cellLiquidMeshes: THREE.Mesh[] = [];
  const cellIceMeshes: THREE.Mesh[] = [];
  const cellLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.08,
    transparent: true,
    opacity: 0.85,
  });
  const cellIceMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.94,
  });

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = -0.5 + c * 0.5;
      const cz = -0.26 + r * 0.52;
      const liq = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.4), cellLiquidMat);
      liq.position.set(cx, 0.18, cz);
      liq.visible = false;
      trayGroup.add(liq);
      cellLiquidMeshes.push(liq);

      const ice = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), cellIceMat);
      ice.position.set(cx, 0.24, cz);
      ice.visible = false;
      trayGroup.add(ice);
      cellIceMeshes.push(ice);
    }
  }

  const frostCount = 24;
  const frostMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.05, 0),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.7 }),
    frostCount
  );
  frostMesh.frustumCulled = false;
  group.add(frostMesh);
  const fDummy = new THREE.Object3D();

  const beacon = createHighlightBeacon();
  group.add(beacon.group);

  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.08);
  mascot.setTargetPosition(-4.7, 0, 2.2, true);
  mascot.lookAtPoint(0, 0);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  let guidedStep = 0;
  let filled = false;
  let curZone: 'counter' | 'freezer' | 'fridge' = 'counter';
  let coolPower = 2;
  let running = false;
  let seconds = 0;
  let temp = 24;
  let freezePct = 0;
  let pourAnim = 0;
  let simTimer = 0;
  let obsSent = false;

  const emit = () => {
    onTelemetry({
      m4Filled: filled,
      m4Zone: curZone,
      m4CoolPower: coolPower,
      m4Running: running,
      m4Seconds: seconds,
      m4Temp: temp,
      m4FreezePct: freezePct,
    });
  };
  emit();

  const updateGuidance = () => {
    if (guidedStep === 2 || guidedStep === 3) {
      if (!filled) {
        beacon.setTarget(-3.4, 2.2, -0.2, true);
        mascot.setTargetPosition(-4.45, 0, 1.45);
        mascot.lookAtPoint(-3.2, -0.2);
        mascot.setPointing(true);
      } else if (curZone !== 'freezer') {
        beacon.setTarget(2.5, 2.0, 0.05, true);
        mascot.setTargetPosition(0.3, 0, 2.3);
        mascot.lookAtPoint(2.5, 0.05);
        mascot.setPointing(true);
      } else {
        beacon.setTarget(0, 0, 0, false);
        mascot.setPointing(false);
      }
    } else {
      beacon.setTarget(0, 0, 0, false);
      mascot.setPointing(false);
      mascot.setTargetPosition(-4.7, 0, 2.2);
      mascot.lookAtPoint(0, 0);
    }
  };

  const applyZoneChoice = (zk: 'counter' | 'freezer' | 'fridge') => {
    curZone = zk;
    mascot.lookAtPoint(zoneCoords[zk][0], 0);
    updateGuidance();
    if (guidedStep === 2 || guidedStep === 3) {
      if (!filled) {
        onEvent({
          type: 'wrongAction',
          message: 'Khoan đã! Khay còn trống nước kìa! Cậu nhấp vào Bình nước 3D để rót nước vào khay trước nhé!',
        });
      } else if (zk === 'fridge') {
        onEvent({
          type: 'wrongAction',
          message: 'Ngăn mát (+5°C) chưa đủ lạnh dưới 0°C đâu! Cậu kéo khay lên Ngăn đông màu xanh phía trên thử xem!',
        });
      } else if (zk === 'freezer') {
        mascot.triggerHop(0.5);
        running = true;
        onEvent({
          type: 'actionComplete',
          message: 'Chuẩn xác! Khay nước đã vào Ngăn đông rồi. Tớ bật chế độ làm lạnh — cậu quan sát nhiệt kế và các ô nước nhé!',
        });
      }
    }
    emit();
  };

  const triggerPour = () => {
    if (filled) return;
    filled = true;
    pourAnim = 0.85;
    mascot.triggerHop(0.45);
    updateGuidance();
    if (guidedStep === 2 || guidedStep === 3) {
      onEvent({
        type: 'actionProgress',
        message: 'Tốt lắm! Khay đã đầy nước lỏng rồi. Giờ cậu kéo khay nước đặt lên Ngăn đông tủ lạnh phía trên nhé!',
      });
    }
    emit();
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.4);
  const pt = new THREE.Vector3();
  let draggingTray = false;

  const updatePointer = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.intersectObject(pitcherGroup, true).length > 0) {
      triggerPour();
      return;
    }
    if (raycaster.intersectObject(trayGroup, true).length > 0) {
      draggingTray = true;
      rt.controls.enabled = false;
      return;
    }
    const zHits = raycaster.intersectObjects([counter, freezerZone, fridgeZone], false);
    if (zHits.length > 0) {
      applyZoneChoice(zHits[0].object.userData.zone as 'counter' | 'freezer' | 'fridge');
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!draggingTray) return;
    updatePointer(e);
    raycaster.setFromCamera(pointer, rt.camera);
    if (raycaster.ray.intersectPlane(dragPlane, pt)) {
      trayGroup.position.x = THREE.MathUtils.clamp(pt.x, -3.5, 3.5);
      trayGroup.position.y = 1.5;
    }
  };

  const onPointerUp = () => {
    if (!draggingTray) return;
    draggingTray = false;
    rt.controls.enabled = true;
    applyZoneChoice(trayGroup.position.x < 0.4 ? 'counter' : 'freezer');
  };

  const domEl = rt.renderer.domElement;
  domEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    beacon.update(elapsed);

    if (!draggingTray) {
      const [tx, ty, tz] = zoneCoords[curZone];
      trayGroup.position.x = THREE.MathUtils.damp(trayGroup.position.x, tx, 8, dt);
      trayGroup.position.y = THREE.MathUtils.damp(trayGroup.position.y, ty, 8, dt);
      trayGroup.position.z = THREE.MathUtils.damp(trayGroup.position.z, tz, 8, dt);
    }

    if (pourAnim > 0) {
      pourAnim = Math.max(0, pourAnim - dt);
      pitcherGroup.position.x = THREE.MathUtils.damp(pitcherGroup.position.x, -2.55, 10, dt);
      pitcherGroup.position.y = THREE.MathUtils.damp(pitcherGroup.position.y, 1.9, 10, dt);
      pitcherGroup.rotation.z = THREE.MathUtils.damp(pitcherGroup.rotation.z, -0.85, 10, dt);
      pourStream.visible = true;
    } else {
      pitcherGroup.position.x = THREE.MathUtils.damp(pitcherGroup.position.x, -3.4, 8, dt);
      pitcherGroup.position.y = THREE.MathUtils.damp(pitcherGroup.position.y, 1.0, 8, dt);
      pitcherGroup.rotation.z = THREE.MathUtils.damp(pitcherGroup.rotation.z, 0, 8, dt);
      pourStream.visible = false;
    }

    const desiredDoorAngle = running && curZone === 'freezer' ? 0.55 : 1.65;
    doorPivot.rotation.y = THREE.MathUtils.damp(doorPivot.rotation.y, desiredDoorAngle, 5, dt);

    const fRatio = freezePct / 100;
    cellLiquidMeshes.forEach((lm) => {
      lm.visible = filled && freezePct < 98;
      lm.scale.y = Math.max(0.1, 1 - fRatio * 0.7);
    });
    cellIceMeshes.forEach((im) => {
      im.visible = filled && freezePct > 12;
      im.scale.set(1, 0.25 + fRatio * 0.75, 1);
    });

    frostMesh.visible = curZone === 'freezer' || running;
    for (let i = 0; i < frostCount; i++) {
      const a = elapsed * (1 + coolPower * 0.4) + i * 0.7;
      fDummy.position.set(
        2.5 + Math.cos(a) * 0.95,
        2.2 + Math.sin(elapsed * 2 + i) * 0.4,
        Math.sin(a) * 0.55
      );
      fDummy.rotation.set(a, a * 0.7, 0);
      fDummy.scale.setScalar(running ? 1.15 : 0.65);
      fDummy.updateMatrix();
      frostMesh.setMatrixAt(i, fDummy.matrix);
    }
    frostMesh.instanceMatrix.needsUpdate = true;

    if (running) {
      simTimer += dt;
      if (simTimer >= 0.5) {
        simTimer = 0;
        seconds += 1;
        const targetTemp =
          curZone === 'freezer'
            ? coolPower === 1
              ? -6
              : coolPower === 2
                ? -12
                : -20
            : curZone === 'fridge'
              ? 5
              : 24;

        if (temp > targetTemp) temp = Math.max(targetTemp, temp - (3 + coolPower * 2));
        else if (temp < targetTemp) temp = Math.min(targetTemp, temp + 4);

        if (temp <= 0 && curZone === 'freezer') {
          freezePct = Math.min(100, freezePct + 14 + coolPower * 5);
        } else if (temp > 2 && freezePct > 0) {
          freezePct = Math.max(0, freezePct - 10);
        }

        if (freezePct >= 100) {
          running = false;
          mascot.setMood('cheering');
          mascot.triggerHop(0.75);
          if (!obsSent) {
            obsSent = true;
            onEvent({
              type: 'observeComplete',
              message: 'Tuyệt quá! Nước lỏng trong 6 ô khay đã đông đặc hoàn toàn thành những viên đá cứng rồi! Cậu giải thích ở bảng bên phải nhé!',
            });
          }
        }
        emit();
      }
    }
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    setGuidedStep(step) {
      guidedStep = step;
      updateGuidance();
    },
    action(name, payload) {
      if (name === 'pour') {
        triggerPour();
      } else if (name === 'setZone') {
        applyZoneChoice(payload as 'counter' | 'freezer' | 'fridge');
      } else if (name === 'setCool') {
        coolPower = Number(payload);
        emit();
      } else if (name === 'toggleRun') {
        if (!filled) return;
        running = !running;
        emit();
      } else if (name === 'pause') {
        running = false;
        emit();
      } else if (name === 'reset') {
        filled = false;
        curZone = 'counter';
        running = false;
        seconds = 0;
        temp = 24;
        freezePct = 0;
        obsSent = false;
        mascot.setMood('happy');
        updateGuidance();
        emit();
      }
    },
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      rt.controls.enabled = true;
      rt.scene.remove(group);
      disposeObject3D(group);
      tileTex.dispose();
      woodTex.dispose();
    },
  };
}
