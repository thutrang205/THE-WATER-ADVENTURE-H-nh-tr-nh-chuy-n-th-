import * as THREE from 'three';
import { AppState, MascotMood } from '../data/curriculum';
import {
  ThreeRuntime,
  createContactShadow,
  disposeObject3D,
  makeGrassTexture,
  makeTileTexture,
  makeWoodTexture,
} from './engine';
import { Mascot3DController, createMascot3D } from './mascot3d';

export interface WorldController {
  mascot: Mascot3DController;
  setMood: (mood: MascotMood) => void;
  focusIsland?: (id: 1 | 2 | 3 | 4) => void;
  syncState?: (state: AppState) => void;
  dispose: () => void;
}

/* =========================================================
   1. PORTAL 3D SCIENCE LAB SCENE
   ========================================================= */
export function mountPortalScene(
  rt: ThreeRuntime,
  appState: AppState,
  onPieceClick?: (id: number) => void
): WorldController {
  rt.setSkyColor(0xa6e1ff, 0.015);
  rt.camera.position.set(0.4, 3.6, 8.2);
  rt.controls.target.set(0, 1.35, 0);
  rt.controls.minDistance = 5;
  rt.controls.maxDistance = 13;

  const group = new THREE.Group();
  rt.scene.add(group);

  const woodTex = makeWoodTexture(rt.renderer);
  const tileTex = makeTileTexture(rt.renderer);

  // Floor & Lab Workbench
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(14, 36),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.55 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.35, 3.4),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 })
  );
  bench.position.set(0.7, 0.85, 0);
  bench.castShadow = true;
  bench.receiveShadow = true;
  group.add(bench);

  // Bench legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x8a5223, roughness: 0.7 });
  [
    [-2.5, -1.3],
    [3.9, -1.3],
    [-2.5, 1.3],
    [3.9, 1.3],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.85, 10), legMat);
    leg.position.set(lx, 0.42, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  // Back Lab Shelf with Glowing Flasks
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.16, 0.9),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })
  );
  shelf.position.set(0.4, 2.75, -2.5);
  group.add(shelf);

  const flaskColors = [0x38bdf8, 0xf97316, 0x22c55e, 0xa855f7];
  const flasks: THREE.Group[] = [];
  flaskColors.forEach((col, i) => {
    const fg = new THREE.Group();
    fg.position.set(-1.5 + i * 1.2, 2.83, -2.5);
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.55, 18),
      new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.15,
        transmission: 0.45,
        transparent: true,
        opacity: 0.88,
      })
    );
    body.position.y = 0.28;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.25, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.7 })
    );
    neck.position.y = 0.62;
    fg.add(body, neck);
    group.add(fg);
    flasks.push(fg);
  });

  // 3D Parchment Map resting on the wooden bench
  const mapGroup = new THREE.Group();
  mapGroup.position.set(1.35, 1.05, 0.15);
  mapGroup.rotation.x = -0.18;
  group.add(mapGroup);

  const parchment = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.08, 2.1),
    new THREE.MeshStandardMaterial({ color: 0xf5d696, roughness: 0.78 })
  );
  parchment.castShadow = true;
  parchment.receiveShadow = true;
  mapGroup.add(parchment);

  // Rolled scroll ends
  const rollMat = new THREE.MeshStandardMaterial({ color: 0xd9a75c, roughness: 0.68 });
  [-1.58, 1.58].forEach((rx) => {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.24, 14), rollMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(rx, 0.04, 0);
    mapGroup.add(roll);
  });

  // 4 Physical 3D Map Puzzle Pieces
  const pieceMeshes: THREE.Mesh[] = [];
  const pieceColors = [0xf97316, 0x0ea5e9, 0x06b6d4, 0x6366f1];
  const pieceCoords = [
    [-0.65, -0.45],
    [0.65, -0.45],
    [-0.65, 0.45],
    [0.65, 0.45],
  ];

  pieceCoords.forEach(([px, pz], idx) => {
    const id = idx + 1;
    const collected = appState.completedMissions.includes(id);
    const pMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, collected ? 0.14 : 0.05, 0.78),
      new THREE.MeshStandardMaterial({
        color: collected ? pieceColors[idx] : 0xb38347,
        roughness: collected ? 0.3 : 0.85,
        emissive: collected ? pieceColors[idx] : 0x000000,
        emissiveIntensity: collected ? 0.25 : 0,
      })
    );
    pMesh.position.set(px, collected ? 0.12 : 0.06, pz);
    pMesh.userData.pieceId = id;
    mapGroup.add(pMesh);
    pieceMeshes.push(pMesh);
  });

  // Floating decorative bubbles
  const bubbles: THREE.Mesh[] = [];
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xbef2ff,
    roughness: 0.05,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1.0,
  });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (i % 3) * 0.06, 14, 14), bubbleMat);
    b.position.set(-3.2 + i * 0.9, 1.5 + (i % 3) * 0.6, -1.2 + (i % 2) * 1.4);
    group.add(b);
    bubbles.push(b);
  }

  // Sunlit Classroom Wall & Window Backdrop
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(16, 7.5, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 })
  );
  backWall.position.set(0, 3.75, -3.9);
  backWall.receiveShadow = true;
  const windowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.7, 0.16),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })
  );
  windowFrame.position.set(-3.2, 3.8, -3.72);
  const windowSky = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  windowSky.position.set(-3.2, 3.8, -3.62);
  group.add(backWall, windowFrame, windowSky);

  // Giọt Nước 3D Hero standing next to the bench
  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.28);
  mascot.setTargetPosition(-1.75, 0.0, 1.35, true);
  mascot.lookAtPoint(0.2, 4.5);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  // Raycast clicking on map pieces
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onPointerDown = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, rt.camera);
    const hits = raycaster.intersectObjects(pieceMeshes, false);
    if (hits.length > 0 && onPieceClick) {
      mascot.triggerHop(0.5);
      onPieceClick(hits[0].object.userData.pieceId);
    }
  };
  rt.renderer.domElement.addEventListener('pointerdown', onPointerDown);

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    flasks.forEach((f, idx) => {
      f.position.y = 2.83 + Math.sin(elapsed * 2.2 + idx) * 0.04;
    });
    bubbles.forEach((b, idx) => {
      b.position.y += Math.sin(elapsed * 1.5 + idx) * 0.003;
    });
    pieceMeshes.forEach((pm, idx) => {
      if (appState.completedMissions.includes(idx + 1)) {
        pm.position.y = 0.14 + Math.sin(elapsed * 3 + idx) * 0.03;
      }
    });
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      rt.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      rt.scene.remove(group);
      disposeObject3D(group);
      woodTex.dispose();
      tileTex.dispose();
    },
  };
}

/* =========================================================
   2. GUIDE 3D SCENE (4 INTERACTIVE PEDESTALS)
   ========================================================= */
export function mountGuideScene(
  rt: ThreeRuntime,
  onSelectStep: (stepIdx: number) => void
): WorldController {
  rt.setSkyColor(0xbce8ff, 0.014);
  rt.camera.position.set(0, 4.4, 9.6);
  rt.controls.target.set(0, 1.1, 0);
  rt.controls.minDistance = 6;
  rt.controls.maxDistance = 15;

  const group = new THREE.Group();
  rt.scene.add(group);

  const tileTex = makeTileTexture(rt.renderer);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(14, 36),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.6 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const stepColors = [0xf97316, 0x22c55e, 0x0ea5e9, 0x8b5cf6];
  const stepPositions = [
    [-3.6, 0, -0.5],
    [-1.2, 0, -1.2],
    [1.2, 0, -1.2],
    [3.6, 0, -0.5],
  ];

  const pedestals: THREE.Group[] = [];
  const icons3D: THREE.Object3D[] = [];

  stepPositions.forEach(([x, y, z], idx) => {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.95, 0.55, 22),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    base.position.y = 0.275;
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData.stepIdx = idx;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.06, 10, 28),
      new THREE.MeshStandardMaterial({ color: stepColors[idx], roughness: 0.35 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.54;
    pg.add(base, ring);

    // Distinct 3D Hero Prop on each pedestal
    const propGroup = new THREE.Group();
    propGroup.position.y = 1.2;
    propGroup.userData.stepIdx = idx;

    if (idx === 0) {
      // Magnifying glass
      const lensRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 12, 24),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.25 })
      );
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.05, 20),
        new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.1 })
      );
      glass.rotation.x = Math.PI / 2;
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.52, 10),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
      );
      handle.position.set(0.36, -0.36, 0);
      handle.rotation.z = Math.PI / 4;
      propGroup.add(lensRing, glass, handle);
    } else if (idx === 1) {
      // Thought Orb with '?' cubes
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.4, 1),
        new THREE.MeshPhysicalMaterial({ color: 0x22c55e, roughness: 0.2, clearcoat: 1 })
      );
      propGroup.add(orb);
    } else if (idx === 2) {
      // Lab Flask
      const flask = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 0.65, 20),
        new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.15, transparent: true, opacity: 0.85 })
      );
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.32, 14),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 })
      );
      neck.position.y = 0.42;
      propGroup.add(flask, neck);
    } else {
      // Golden Trophy
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.18, 0.48, 18),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.22 })
      );
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.2, 0.26, 14),
        new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.7, roughness: 0.25 })
      );
      stem.position.y = -0.34;
      propGroup.add(cup, stem);
    }

    pg.add(propGroup);
    group.add(pg);
    pedestals.push(pg);
    icons3D.push(propGroup);
  });

  const mascot = createMascot3D();
  mascot.setTargetPosition(-3.6, 0, 1.15, true);
  mascot.lookAtPoint(0, 4);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onPointerDown = (e: PointerEvent) => {
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, rt.camera);
    const hits = raycaster.intersectObjects(pedestals, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur && cur.userData.stepIdx === undefined) cur = cur.parent;
      if (cur && cur.userData.stepIdx !== undefined) {
        const idx = cur.userData.stepIdx as number;
        const [px, , pz] = stepPositions[idx];
        mascot.setTargetPosition(px, 0, pz + 1.35);
        mascot.triggerHop(0.75);
        mascot.lookAtPoint(px, pz + 4);
        onSelectStep(idx);
      }
    }
  };
  rt.renderer.domElement.addEventListener('pointerdown', onPointerDown);

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    icons3D.forEach((ic, i) => {
      ic.rotation.y = elapsed * 0.9 + i;
      ic.position.y = 1.2 + Math.sin(elapsed * 2.5 + i) * 0.08;
    });
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      rt.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      rt.scene.remove(group);
      disposeObject3D(group);
      tileTex.dispose();
    },
  };
}

/* =========================================================
   3. JOURNEY MAP 3D ARCHIPELAGO WORLD
   ========================================================= */
export function mountMapScene(
  rt: ThreeRuntime,
  appState: AppState,
  onSelectIsland: (id: 1 | 2 | 3 | 4) => void
): WorldController {
  rt.setSkyColor(0x8bd8ff, 0.012);
  rt.camera.position.set(0, 8.8, 12.6);
  rt.controls.target.set(0, 0.4, 0.2);
  rt.controls.minDistance = 7;
  rt.controls.maxDistance = 21;

  const group = new THREE.Group();
  rt.scene.add(group);

  const grassTex = makeGrassTexture(rt.renderer);
  const woodTex = makeWoodTexture(rt.renderer);

  // Rippled Ocean Surface
  const seaGeo = new THREE.PlaneGeometry(60, 60, 28, 28);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshPhysicalMaterial({
    color: 0x22a6e8,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
  });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.receiveShadow = true;
  group.add(sea);

  // 4 Island coordinates
  const islandSpecs: Array<{ id: 1 | 2 | 3 | 4; pos: [number, number, number]; color: number }> = [
    { id: 1, pos: [-4.4, 0, 2.2], color: 0xf97316 },
    { id: 2, pos: [4.2, 0, 2.1], color: 0x22c55e },
    { id: 3, pos: [-3.8, 0, -3.0], color: 0x06b6d4 },
    { id: 4, pos: [4.0, 0, -2.9], color: 0x6366f1 },
  ];

  const islandGroups: THREE.Group[] = [];
  const starMeshes: THREE.Mesh[] = [];
  const camTargetDesired = new THREE.Vector3(0, 0.4, 0.2);

  // Wooden Bridges connecting 1->2->3->4
  const bridgePairs: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
  ];
  bridgePairs.forEach(([aIdx, bIdx]) => {
    const a = new THREE.Vector3(...islandSpecs[aIdx].pos);
    const b = new THREE.Vector3(...islandSpecs[bIdx].pos);
    const mid = a.clone().lerp(b, 0.5);
    mid.y = 0.58;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(a.x, 0.38, a.z),
      mid,
      new THREE.Vector3(b.x, 0.38, b.z)
    );
    const unlocked = appState.completedMissions.includes(islandSpecs[aIdx].id);
    const bridgeGeo = new THREE.TubeGeometry(curve, 18, 0.22, 8, false);
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: unlocked ? 0xf6c177 : 0x94a3b8,
      roughness: 0.72,
    });
    const bridge = new THREE.Mesh(bridgeGeo, bridgeMat);
    bridge.castShadow = true;
    group.add(bridge);
  });

  islandSpecs.forEach((spec) => {
    const ig = new THREE.Group();
    ig.position.set(...spec.pos);
    ig.userData.islandId = spec.id;

    const completed = appState.completedMissions.includes(spec.id);
    const unlocked = spec.id === 1 || appState.completedMissions.includes(spec.id - 1);

    // Sandy beach rim + elevated turf dome
    const beach = new THREE.Mesh(
      new THREE.CylinderGeometry(2.25, 2.55, 0.48, 24),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 })
    );
    beach.position.y = 0.16;
    beach.receiveShadow = true;
    beach.castShadow = true;
    beach.userData.islandId = spec.id;
    ig.add(beach);

    const turfColor = spec.id === 1 ? 0xdbeafe : spec.id === 4 ? 0xe0e7ff : 0x6ee77a;
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 2.1, 0.34, 22),
      new THREE.MeshStandardMaterial({
        map: spec.id === 2 || spec.id === 3 ? grassTex : null,
        color: turfColor,
        roughness: 0.7,
      })
    );
    turf.position.y = 0.45;
    turf.receiveShadow = true;
    turf.userData.islandId = spec.id;
    ig.add(turf);

    // Glowing status ring around island
    const statusRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.38, 0.08, 10, 32),
      new THREE.MeshStandardMaterial({
        color: completed ? 0x22c55e : unlocked ? 0xf97316 : 0x94a3b8,
        emissive: completed ? 0x16a34a : unlocked ? 0xea580c : 0x000000,
        emissiveIntensity: completed || unlocked ? 0.35 : 0,
      })
    );
    statusRing.rotation.x = Math.PI / 2;
    statusRing.position.y = 0.06;
    ig.add(statusRing);

    // Island Landmarks (3–6 parts each)
    if (spec.id === 1) {
      // Ice Cave & Glowing Sunbeam Ice Cube
      const cave = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 1.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.45 })
      );
      cave.position.set(-0.55, 1.2, -0.5);
      cave.castShadow = true;
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.75, 0.75),
        new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 })
      );
      cube.position.set(0.45, 0.98, 0.2);
      cube.castShadow = true;
      ig.add(cave, cube);
    } else if (spec.id === 2) {
      // Clothesline with 3 tiny colored shirts
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.4, 8), new THREE.MeshStandardMaterial({ map: woodTex }));
      p1.position.set(-0.9, 1.2, -0.3);
      const p2 = p1.clone();
      p2.position.set(0.9, 1.2, -0.3);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), new THREE.MeshStandardMaterial({ color: 0x92400e }));
      line.rotation.z = Math.PI / 2;
      line.position.set(0, 1.75, -0.3);
      ig.add(p1, p2, line);
      [0x38bdf8, 0xfacc15, 0xf472b6].forEach((c, k) => {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.08), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
        sh.position.set(-0.55 + k * 0.55, 1.48, -0.3);
        ig.add(sh);
      });
    } else if (spec.id === 3) {
      // Stone pedestal + Cold Glass
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      ped.position.set(0, 0.78, -0.2);
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.34, 0.85, 18),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.1, transparent: true, opacity: 0.8 })
      );
      cup.position.set(0, 1.38, -0.2);
      ig.add(ped, cup);
    } else {
      // Glacier Peak & Freezer Station
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.9), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }));
      box.position.set(0, 1.15, -0.35);
      box.castShadow = true;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.48), new THREE.MeshStandardMaterial({ color: 0x60a5fa }));
      tray.position.set(0.15, 0.72, 0.55);
      ig.add(box, tray);
    }

    // Completion Spinning Golden Star
    if (completed) {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.2 })
      );
      star.position.set(0, 2.45, 0);
      ig.add(star);
      starMeshes.push(star);
    }

    group.add(ig);
    islandGroups.push(ig);
  });

  // Start Mascot at last unlocked island
  const activeId = Math.min(4, appState.completedMissions.length + 1);
  const startSpec = islandSpecs[activeId - 1];
  const mascot = createMascot3D();
  mascot.group.scale.setScalar(0.95);
  mascot.setTargetPosition(startSpec.pos[0], 0.6, startSpec.pos[2] + 0.9, true);
  mascot.lookAtPoint(0, 8);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  const moveMascotToIsland = (id: 1 | 2 | 3 | 4) => {
    const sp = islandSpecs[id - 1];
    mascot.setTargetPosition(sp.pos[0], 0.6, sp.pos[2] + 0.95);
    mascot.triggerHop(0.85);
    mascot.lookAtPoint(sp.pos[0], sp.pos[2] + 5);
    camTargetDesired.set(sp.pos[0] * 0.28, 0.5, sp.pos[2] * 0.28);
  };

  // Raycast clicking on 3D Islands
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 8) return;
    const rect = rt.renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, rt.camera);
    const hits = raycaster.intersectObjects(islandGroups, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur && !cur.userData.islandId) cur = cur.parent;
      if (cur && cur.userData.islandId) {
        const id = cur.userData.islandId as 1 | 2 | 3 | 4;
        moveMascotToIsland(id);
        onSelectIsland(id);
      }
    }
  };
  rt.renderer.domElement.addEventListener('pointerdown', onPointerDown);
  rt.renderer.domElement.addEventListener('pointerup', onPointerUp);

  const seaPosAttr = seaGeo.attributes.position as THREE.BufferAttribute;

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    rt.controls.target.x = THREE.MathUtils.damp(rt.controls.target.x, camTargetDesired.x, 3.5, dt);
    rt.controls.target.z = THREE.MathUtils.damp(rt.controls.target.z, camTargetDesired.z, 3.5, dt);

    // Gentle ocean wave vertex motion
    for (let i = 0; i < seaPosAttr.count; i++) {
      const x = seaPosAttr.getX(i);
      const z = seaPosAttr.getZ(i);
      seaPosAttr.setY(i, Math.sin(x * 0.45 + elapsed * 1.6) * 0.06 + Math.cos(z * 0.4 + elapsed * 1.3) * 0.05);
    }
    seaPosAttr.needsUpdate = true;

    starMeshes.forEach((s, idx) => {
      s.rotation.y = elapsed * 1.8 + idx;
      s.position.y = 2.45 + Math.sin(elapsed * 3 + idx) * 0.12;
    });
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    focusIsland: moveMascotToIsland,
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      rt.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      rt.renderer.domElement.removeEventListener('pointerup', onPointerUp);
      rt.scene.remove(group);
      disposeObject3D(group);
      grassTex.dispose();
      woodTex.dispose();
    },
  };
}

/* =========================================================
   4. FINAL MAP ASSEMBLY & VICTORY DIORAMA
   ========================================================= */
export function mountFinalScene(
  rt: ThreeRuntime,
  appState: AppState,
  isVictory: boolean
): WorldController {
  rt.setSkyColor(isVictory ? 0xffe9a8 : 0xb3e2ff, 0.014);
  rt.camera.position.set(0, 4.6, 9.0);
  rt.controls.target.set(0, 1.15, 0);

  const group = new THREE.Group();
  rt.scene.add(group);

  const woodTex = makeWoodTexture(rt.renderer);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.6 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Golden Map Table
  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.9, 0.85, 28),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 })
  );
  table.position.set(0.65, 0.425, 0);
  table.receiveShadow = true;
  table.castShadow = true;
  group.add(table);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.12, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
  );
  board.position.set(0.65, 0.91, 0);
  board.rotation.x = -0.14;
  group.add(board);

  const assembled = appState.mapAssembled || isVictory;
  const pieceMeshes: THREE.Mesh[] = [];
  const pColors = [0xf97316, 0x0ea5e9, 0x06b6d4, 0x6366f1];
  const pCoords = [
    [-0.75, -0.5],
    [0.75, -0.5],
    [-0.75, 0.5],
    [0.75, 0.5],
  ];
  pCoords.forEach(([px, pz], idx) => {
    const pm = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.18, 0.92),
      new THREE.MeshStandardMaterial({
        color: pColors[idx],
        roughness: 0.28,
        emissive: pColors[idx],
        emissiveIntensity: assembled ? 0.3 : 0.05,
      })
    );
    pm.position.set(px, assembled ? 0.14 : 0.48, pz);
    board.add(pm);
    pieceMeshes.push(pm);
  });

  // Golden Trophy floating above board
  const trophy = new THREE.Group();
  trophy.position.set(0.65, 2.05, 0);
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.2, 0.65, 20),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.18 })
  );
  const tBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.35, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.4, roughness: 0.35 })
  );
  tBase.position.y = -0.45;
  trophy.add(cup, tBase);
  group.add(trophy);

  // Confetti InstancedMesh when assembled or victory
  const confettiCount = 48;
  const confettiMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    confettiCount
  );
  confettiMesh.frustumCulled = false;
  const cDummy = new THREE.Object3D();
  const cPalette = [0xf97316, 0x22c55e, 0x0ea5e9, 0xa855f7, 0xfacc15];
  for (let i = 0; i < confettiCount; i++) {
    confettiMesh.setColorAt(i, new THREE.Color(cPalette[i % cPalette.length]));
  }
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  confettiMesh.visible = assembled;
  group.add(confettiMesh);

  const mascot = createMascot3D();
  mascot.group.scale.setScalar(1.2);
  mascot.setMood(isVictory ? 'cheering' : 'happy');
  mascot.setTargetPosition(-2.6, 0, 1.3, true);
  mascot.lookAtPoint(0, 5);
  group.add(mascot.group);
  rt.setMascotAnchorProvider((out) => {
    mascot.getHeadAnchor(out);
    return true;
  });

  rt.setFrameHandler((dt, elapsed) => {
    mascot.update(dt, elapsed);
    trophy.rotation.y = elapsed * 1.1;
    trophy.position.y = 2.1 + Math.sin(elapsed * 2.5) * 0.1;

    if (assembled) {
      for (let i = 0; i < confettiCount; i++) {
        const ang = i * 1.37 + elapsed * 0.6;
        const y = 3.8 - ((elapsed * 1.1 + i * 0.23) % 3.6);
        cDummy.position.set(Math.cos(ang) * (1.2 + (i % 4) * 0.7), y, Math.sin(ang) * (1.2 + (i % 3) * 0.6));
        cDummy.rotation.set(elapsed * 2 + i, elapsed * 3, i);
        cDummy.updateMatrix();
        confettiMesh.setMatrixAt(i, cDummy.matrix);
      }
      confettiMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return {
    mascot,
    setMood: (m) => mascot.setMood(m),
    syncState(s) {
      const done = s.mapAssembled || isVictory;
      confettiMesh.visible = done;
      pieceMeshes.forEach((pm, i) => {
        pm.position.y = done ? 0.14 : 0.48 + Math.sin(i) * 0.1;
      });
    },
    dispose() {
      rt.setFrameHandler(null);
      rt.setMascotAnchorProvider(null);
      rt.scene.remove(group);
      disposeObject3D(group);
      woodTex.dispose();
    },
  };
}
