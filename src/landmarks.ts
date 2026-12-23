import * as THREE from 'three';
import {
  createColosseumFacadeTexture,
  createLimestoneBlockTextures,
  createMarbleInlayTexture,
  createParthenonFriezeTexture,
} from './textures';
import type { ExhibitBuildResult } from './types';

function trackDisposables(root: THREE.Object3D, extraTextures: THREE.Texture[] = []): () => void {
  return () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        geometries.add(mesh.geometry);
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => materials.add(m));
        } else {
          materials.add(mesh.material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    extraTextures.forEach((t) => t.dispose());
  };
}

function enableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function addStrut(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 6,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

/**
 * Eiffel Tower (real: 330 m tall, 125 m base width).
 * Normalized in local space so 1 unit = 100 meters => height = 3.30, base = 1.25.
 */
export function buildEiffelTower(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Eiffel Tower';

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x8f6b47,
    metalness: 0.72,
    roughness: 0.42,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x5c422a,
    metalness: 0.78,
    roughness: 0.36,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xcabca6,
    roughness: 0.85,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdcb46b,
    metalness: 0.9,
    roughness: 0.22,
  });

  // 4 masonry pier bases (grounding legs cleanly at y = 0)
  const legProfile = (t: number): number => {
    // Half-span from tower center as a function of normalized height (0 -> 1)
    if (t <= 0.175) {
      // Base to 1st deck (0 to 57.6 m)
      const u = t / 0.175;
      return THREE.MathUtils.lerp(0.625, 0.34, Math.pow(u, 0.88));
    }
    if (t <= 0.35) {
      // 1st to 2nd deck (57.6 to 115.7 m)
      const u = (t - 0.175) / (0.35 - 0.175);
      return THREE.MathUtils.lerp(0.32, 0.195, Math.pow(u, 0.92));
    }
    if (t <= 0.836) {
      // 2nd deck to summit platform (115.7 to 276 m)
      const u = (t - 0.35) / (0.836 - 0.35);
      return THREE.MathUtils.lerp(0.185, 0.052, Math.pow(u, 0.72));
    }
    return 0.045;
  };

  const H = 3.3; // 330 m
  const pierPositions: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  for (const [sx, sz] of pierPositions) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.24), stoneMat);
    pier.position.set(sx * 0.54, 0.0375, sz * 0.54);
    root.add(pier);

    const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.21), darkIronMat);
    plinthCap.position.set(sx * 0.535, 0.085, sz * 0.535);
    root.add(plinthCap);
  }

  // Tapered lattice legs using horizontal rings + corner chords + diagonal cross-bracing
  const tiers = [0, 0.06, 0.12, 0.175, 0.26, 0.35, 0.45, 0.55, 0.65, 0.75, 0.836];
  const cornerAt = (tierIdx: number, sx: number, sz: number, inset = 1): THREE.Vector3 => {
    const t = tiers[tierIdx];
    const span = legProfile(t) * inset;
    return new THREE.Vector3(sx * span, Math.max(0.05, t * H), sz * span);
  };

  for (let i = 0; i < tiers.length - 1; i++) {
    const tMid = (tiers[i] + tiers[i + 1]) * 0.5;
    const isLower = tMid < 0.36;
    const chordR = isLower ? 0.026 : THREE.MathUtils.lerp(0.02, 0.011, (tMid - 0.35) / 0.5);
    const braceR = chordR * 0.46;

    // 4 main corner chords + inner chords on lower legs to give genuine lattice thickness
    for (let c = 0; c < 4; c++) {
      const [sx, sz] = pierPositions[c];
      const [nx, nz] = pierPositions[(c + 1) % 4];

      const p0 = cornerAt(i, sx, sz);
      const p1 = cornerAt(i + 1, sx, sz);
      addStrut(root, p0, p1, chordR, ironMat);

      if (i < 5) {
        // Thick inner leg rib
        const q0 = cornerAt(i, sx, sz, 0.68);
        const q1 = cornerAt(i + 1, sx, sz, 0.68);
        addStrut(root, q0, q1, chordR * 0.72, darkIronMat);
        // Tie strut connecting outer and inner rib
        addStrut(root, p0, q0, braceR, darkIronMat);
        addStrut(root, p0, q1, braceR * 0.85, ironMat);
        addStrut(root, q0, p1, braceR * 0.85, ironMat);
      }

      // Cross-bracing X between adjacent corners along upper shaft & decks
      const a0 = cornerAt(i, sx, sz);
      const a1 = cornerAt(i + 1, sx, sz);
      const b0 = cornerAt(i, nx, nz);
      const b1 = cornerAt(i + 1, nx, nz);

      if (i >= 2) {
        addStrut(root, a0, b1, braceR, ironMat);
        addStrut(root, b0, a1, braceR, ironMat);
        addStrut(root, a1, b1, braceR * 1.15, darkIronMat);
      } else {
        // Lower decorative iron tie between leg tops
        addStrut(root, a1, b1, braceR * 0.85, darkIronMat);
      }
    }
  }

  // Iconic decorative lower arches between the 4 legs
  for (let side = 0; side < 4; side++) {
    const archGroup = new THREE.Group();
    const archGeo = new THREE.TorusGeometry(0.32, 0.022, 8, 28, Math.PI);
    const arch = new THREE.Mesh(archGeo, darkIronMat);
    arch.position.set(0, 0.14, 0.44 - side * 0);
    archGroup.add(arch);
    archGroup.rotation.y = (side * Math.PI) / 2;
    root.add(archGroup);
  }

  // Helper to build observation deck platforms with railings
  const buildDeck = (y: number, width: number, height: number): void => {
    const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), darkIronMat);
    deckSlab.position.set(0, y, 0);
    root.add(deckSlab);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.94, height * 0.9, width * 0.94),
      ironMat,
    );
    apron.position.set(0, y - height * 0.85, 0);
    root.add(apron);

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.03, height * 0.42, width * 1.03),
      brassMat,
    );
    rail.position.set(0, y + height * 0.55, 0);
    root.add(rail);
  };

  buildDeck(0.576, 0.72, 0.055); // 1st deck (57.6 m)
  buildDeck(1.157, 0.44, 0.048); // 2nd deck (115.7 m)
  buildDeck(2.76, 0.16, 0.042);  // 3rd / summit deck (276 m)

  // Summit gallery pavilion + campanile dome + radio mast (up to 330 m = 3.30)
  const summitPavilion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.068, 0.12, 16),
    ironMat,
  );
  summitPavilion.position.set(0, 2.83, 0);
  root.add(summitPavilion);

  const glassBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.045, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: 0xffcc66,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );
  glassBand.position.set(0, 2.825, 0);
  root.add(glassBand);

  const cupola = new THREE.Mesh(
    new THREE.SphereGeometry(0.054, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    darkIronMat,
  );
  cupola.position.set(0, 2.89, 0);
  root.add(cupola);

  const upperSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.032, 0.18, 12),
    ironMat,
  );
  upperSpire.position.set(0, 3.01, 0);
  root.add(upperSpire);

  const antennaMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.01, 0.22, 8),
    brassMat,
  );
  antennaMast.position.set(0, 3.19, 0);
  root.add(antennaMast);

  const beaconTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffc450,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  beaconTip.position.set(0, 3.295, 0);
  root.add(beaconTip);

  enableShadows(root);
  return {
    root,
    coreSizeLocal: 3.3,
    footprintRadiusLocal: 0.72,
    realSizeMeters: 330,
    dispose: trackDisposables(root),
  };
}

/**
 * Great Pyramid of Giza (real: 138.5 m tall, 230.3 m base width).
 * Normalized in local space: 1 unit = 100 m => height = 1.385, base = 2.303.
 */
export function buildGreatPyramid(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Great Pyramid of Giza';

  const { map, bumpMap } = createLimestoneBlockTextures();

  const stoneMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.028,
    roughness: 0.88,
    metalness: 0.04,
  });
  const turaCapMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6b8,
    roughness: 0.62,
    metalness: 0.06,
  });
  const goldCapMat = new THREE.MeshStandardMaterial({
    color: 0xe2bc6e,
    roughness: 0.24,
    metalness: 0.88,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f1f,
    roughness: 0.95,
  });

  // Low desert plinth slab
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 0.04, 2.44),
    new THREE.MeshStandardMaterial({ color: 0xb99a6d, roughness: 0.94 }),
  );
  plinth.position.set(0, 0.02, 0);
  root.add(plinth);

  // Main limestone pyramid body (base 2.303, height 1.385)
  const baseRadius = 2.303 / Math.SQRT2;
  const pyrGeo = new THREE.ConeGeometry(baseRadius, 1.385, 4, 1);
  pyrGeo.rotateY(Math.PI / 4);
  const pyr = new THREE.Mesh(pyrGeo, stoneMat);
  pyr.position.set(0, 1.385 / 2, 0);
  root.add(pyr);

  // Smooth remaining Tura limestone casing stones near upper third (like Khafre/Giza silhouette accent)
  const capRadius = baseRadius * 0.24;
  const capGeo = new THREE.ConeGeometry(capRadius, 1.385 * 0.24, 4, 1);
  capGeo.rotateY(Math.PI / 4);
  const cap = new THREE.Mesh(capGeo, turaCapMat);
  cap.position.set(0, 1.385 - (1.385 * 0.24) / 2 + 0.002, 0);
  root.add(cap);

  // Subtle gilded pyramidion summit cap
  const tipGeo = new THREE.ConeGeometry(capRadius * 0.28, 1.385 * 0.068, 4, 1);
  tipGeo.rotateY(Math.PI / 4);
  const tip = new THREE.Mesh(tipGeo, goldCapMat);
  tip.position.set(0, 1.385 - (1.385 * 0.068) / 2 + 0.005, 0);
  root.add(tip);

  // Subtle stepped lower apron courses around base for silhouette realism
  const stepWidths = [2.33, 2.22, 2.08];
  for (let i = 0; i < stepWidths.length; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepWidths[i], 0.038, stepWidths[i]),
      stoneMat,
    );
    step.position.set(0, 0.038 * (i + 0.5), 0);
    root.add(step);
  }

  // North-face recessed entrance chevron portal
  const portalGroup = new THREE.Group();
  const portalRecess = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.08), darkRecessMat);
  portalRecess.position.set(0, 0.21, 0.99);
  portalGroup.add(portalRecess);
  const leftChevron = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.09), turaCapMat);
  leftChevron.position.set(-0.04, 0.295, 0.96);
  leftChevron.rotation.z = 0.65;
  portalGroup.add(leftChevron);
  const rightChevron = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.09), turaCapMat);
  rightChevron.position.set(0.04, 0.295, 0.96);
  rightChevron.rotation.z = -0.65;
  portalGroup.add(rightChevron);
  root.add(portalGroup);

  enableShadows(root);
  return {
    root,
    coreSizeLocal: 1.385,
    footprintRadiusLocal: 1.65,
    realSizeMeters: 138.5,
    dispose: trackDisposables(root, [map, bumpMap]),
  };
}

/**
 * The Parthenon (real: 13.7 m tall, 69.5 m × 30.9 m footprint).
 * Normalized in local space: 1 unit = 100 m => height = 0.137, length = 0.695, width = 0.309.
 * Wait — when zoomed in solo it looks super crisp and when compared next to Eiffel Tower (3.30)
 * or Pyramid (1.385), the real size difference is jaw-droppingly accurate!
 */
export function buildParthenon(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'The Parthenon';

  const friezeTex = createParthenonFriezeTexture();
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xe8dcc4,
    roughness: 0.72,
    metalness: 0.04,
  });
  const warmMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xd9c7a7,
    roughness: 0.78,
    metalness: 0.04,
  });
  const friezeMat = new THREE.MeshStandardMaterial({
    map: friezeTex,
    roughness: 0.7,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xb9825c,
    roughness: 0.82,
    metalness: 0.05,
  });

  // Using 1 unit = 100 m exact ratio:
  const L = 0.695;
  const W = 0.309;
  const H = 0.137;

  // 3-step crepidoma base (stylobate top at y = 0.018)
  for (let s = 0; s < 3; s++) {
    const shrink = s * 0.014;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(L + 0.028 - shrink, 0.006, W + 0.028 - shrink),
      s === 2 ? marbleMat : warmMarbleMat,
    );
    step.position.set(0, s * 0.006 + 0.003, 0);
    root.add(step);
  }

  // Outer Doric peristyle colonnade: 17 along X, 8 along Z (46 unique outer columns via InstancedMesh!)
  const colPositions: Array<[number, number]> = [];
  const halfX = L * 0.468;
  const halfZ = W * 0.455;
  const nx = 17;
  const nz = 8;
  for (let ix = 0; ix < nx; ix++) {
    const x = -halfX + (ix / (nx - 1)) * (halfX * 2);
    for (let iz = 0; iz < nz; iz++) {
      if (ix === 0 || ix === nx - 1 || iz === 0 || iz === nz - 1) {
        const z = -halfZ + (iz / (nz - 1)) * (halfZ * 2);
        colPositions.push([x, z]);
      }
    }
  }

  const colHeight = 0.074;
  const shaftGeo = new THREE.CylinderGeometry(0.0072, 0.0094, colHeight, 12);
  const shaftInst = new THREE.InstancedMesh(shaftGeo, marbleMat, colPositions.length);
  const capGeo = new THREE.BoxGeometry(0.021, 0.0055, 0.021);
  const capInst = new THREE.InstancedMesh(capGeo, warmMarbleMat, colPositions.length);
  const echGeo = new THREE.CylinderGeometry(0.0105, 0.007, 0.004, 12);
  const echInst = new THREE.InstancedMesh(echGeo, marbleMat, colPositions.length);

  const dummy = new THREE.Object3D();
  colPositions.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.018 + colHeight / 2, z);
    dummy.updateMatrix();
    shaftInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 0.018 + colHeight + 0.002, z);
    dummy.updateMatrix();
    echInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 0.018 + colHeight + 0.0055, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);
  });
  shaftInst.computeBoundingSphere();
  echInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  root.add(shaftInst, echInst, capInst);

  // Inner cella sanctuary block
  const cella = new THREE.Mesh(
    new THREE.BoxGeometry(L * 0.72, colHeight * 0.96, W * 0.62),
    warmMarbleMat,
  );
  cella.position.set(0, 0.018 + colHeight * 0.48, 0);
  root.add(cella);

  // Entablature: architrave + triglyph/metope frieze + cornice
  const entabY = 0.018 + colHeight + 0.008;
  const architrave = new THREE.Mesh(new THREE.BoxGeometry(L * 0.965, 0.012, W * 0.96), marbleMat);
  architrave.position.set(0, entabY + 0.006, 0);
  root.add(architrave);

  const frieze = new THREE.Mesh(new THREE.BoxGeometry(L * 0.97, 0.011, W * 0.965), friezeMat);
  frieze.position.set(0, entabY + 0.0175, 0);
  root.add(frieze);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(L * 1.0, 0.004, W * 1.01), marbleMat);
  cornice.position.set(0, entabY + 0.025, 0);
  root.add(cornice);

  // Extruded triangular pediment & low pitched terracotta roof up to y = 0.137
  const pedShape = new THREE.Shape();
  const roofBaseW = W * 1.0;
  const roofPeakH = H - (entabY + 0.027);
  pedShape.moveTo(-roofBaseW / 2, 0);
  pedShape.lineTo(roofBaseW / 2, 0);
  pedShape.lineTo(0, Math.max(0.012, roofPeakH));
  pedShape.closePath();

  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: L * 0.99,
    bevelEnabled: false,
  });
  pedGeo.center();
  pedGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(pedGeo, roofMat);
  roof.position.set(0, entabY + 0.027 + roofPeakH / 2, 0);
  root.add(roof);

  // Crisp marble pediment gables front & back
  for (const sx of [-1, 1]) {
    const gableGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.012, bevelEnabled: false });
    gableGeo.center();
    gableGeo.rotateY(Math.PI / 2);
    const gable = new THREE.Mesh(gableGeo, marbleMat);
    gable.position.set(sx * (L * 0.495), entabY + 0.027 + roofPeakH / 2, 0);
    root.add(gable);
  }

  enableShadows(root);
  return {
    root,
    coreSizeLocal: 0.137,
    footprintRadiusLocal: 0.42,
    realSizeMeters: 13.7,
    dispose: trackDisposables(root, [friezeTex]),
  };
}

/**
 * Taj Mahal (real: 73 m tall, 57 m square mausoleum plinth).
 * Normalized in local space: 1 unit = 100 m => height = 0.73, plinth = 0.96 (including terrace).
 */
export function buildTajMahal(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Taj Mahal';

  const marbleTex = createMarbleInlayTexture();
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    color: 0xf7f2e8,
    roughness: 0.36,
    metalness: 0.06,
  });
  const archShadowMat = new THREE.MeshStandardMaterial({
    color: 0x5c5145,
    roughness: 0.85,
    metalness: 0.04,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xaa6750,
    roughness: 0.88,
    metalness: 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3be6b,
    roughness: 0.2,
    metalness: 0.92,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x4c8ca8,
    roughness: 0.08,
    metalness: 0.25,
  });

  // Raised red sandstone terrace lip + subtle reflecting pool front apron
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.03, 1.24), sandstoneMat);
  terrace.position.set(0, 0.015, 0.05);
  root.add(terrace);

  const pool = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.34), waterMat);
  pool.position.set(0, 0.031, 0.50);
  root.add(pool);

  // Elevated white Makrana marble plinth (0.95 × 0.95, top at y = 0.095)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.072, 0.95), marbleMat);
  plinth.position.set(0, 0.066, -0.02);
  root.add(plinth);

  const baseY = 0.102;
  const bodySize = 0.56;
  const bodyH = 0.27;

  // Main mausoleum block + chamfered corners
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bodySize, bodyH, bodySize), marbleMat);
  mainBody.position.set(0, baseY + bodyH / 2, -0.02);
  root.add(mainBody);

  // 4 grand Iwan arched portals on each face
  for (let i = 0; i < 4; i++) {
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0, baseY, -0.02);
    faceGroup.rotation.y = (i * Math.PI) / 2;

    // Slight projecting pishtaq frame rising slightly above roofline
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, bodyH + 0.055, 0.026), marbleMat);
    frame.position.set(0, (bodyH + 0.055) / 2, bodySize / 2 + 0.008);
    faceGroup.add(frame);

    // Central deep arched recess
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.16, bodyH * 0.78, 0.012), archShadowMat);
    recess.position.set(0, bodyH * 0.4, bodySize / 2 + 0.018);
    faceGroup.add(recess);
    const archTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.013, 16, 1, false, 0, Math.PI),
      archShadowMat,
    );
    archTop.rotation.x = Math.PI / 2;
    archTop.rotation.z = Math.PI / 2;
    archTop.position.set(0, bodyH * 0.78, bodySize / 2 + 0.018);
    faceGroup.add(archTop);

    // Flanking two-story arched niches
    for (const sx of [-0.18, 0.18]) {
      for (const sy of [0.075, 0.195]) {
        const niche = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.088, 0.012), archShadowMat);
        niche.position.set(sx, sy, bodySize / 2 + 0.002);
        faceGroup.add(niche);
      }
    }

    root.add(faceGroup);
  }

  // Drum + iconic double bulbous onion dome via LatheGeometry
  const domeBaseY = baseY + bodyH;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.172, 0.075, 32), marbleMat);
  drum.position.set(0, domeBaseY + 0.037, -0.02);
  root.add(drum);

  const domeProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.162, 0),
    new THREE.Vector2(0.188, 0.045),
    new THREE.Vector2(0.192, 0.092),
    new THREE.Vector2(0.162, 0.145),
    new THREE.Vector2(0.098, 0.198),
    new THREE.Vector2(0.042, 0.226),
    new THREE.Vector2(0.008, 0.242),
  ];
  const onionGeo = new THREE.LatheGeometry(domeProfile, 32);
  const onionDome = new THREE.Mesh(onionGeo, marbleMat);
  onionDome.position.set(0, domeBaseY + 0.072, -0.02);
  root.add(onionDome);

  // Gilded brass finial spire rising precisely to y = 0.73 (73 m)
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.009, 0.072, 12), goldMat);
  finial.position.set(0, 0.692, -0.02);
  root.add(finial);
  for (const fy of [0.668, 0.688, 0.708]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), goldMat);
    orb.position.set(0, fy, -0.02);
    root.add(orb);
  }

  // 4 corner lotus chhatri pavilions
  const chhatriOffsets: Array<[number, number]> = [
    [-0.175, -0.175],
    [0.175, -0.175],
    [0.175, 0.175],
    [-0.175, 0.175],
  ];
  for (const [ox, oz] of chhatriOffsets) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.068, 8), marbleMat);
    base.position.set(ox, domeBaseY + 0.034, oz - 0.02);
    root.add(base);
    const chDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      marbleMat,
    );
    chDome.position.set(ox, domeBaseY + 0.068, oz - 0.02);
    root.add(chDome);
    const chFin = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.004, 0.028, 8), goldMat);
    chFin.position.set(ox, domeBaseY + 0.132, oz - 0.02);
    root.add(chFin);
  }

  // 4 slender tapered minarets at plinth corners
  const minaretOffsets: Array<[number, number]> = [
    [-0.415, -0.415],
    [0.415, -0.415],
    [0.415, 0.415],
    [-0.415, 0.415],
  ];
  for (const [mx, mz] of minaretOffsets) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, baseY, mz - 0.02);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.034, 0.4, 16), marbleMat);
    shaft.position.y = 0.2;
    mGroup.add(shaft);
    for (const by of [0.14, 0.27, 0.395]) {
      const balc = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.012, 16), marbleMat);
      balc.position.y = by;
      mGroup.add(balc);
    }
    const mDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      marbleMat,
    );
    mDome.position.y = 0.415;
    mGroup.add(mDome);
    const mFin = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.003, 0.026, 8), goldMat);
    mFin.position.y = 0.452;
    mGroup.add(mFin);
    root.add(mGroup);
  }

  enableShadows(root);
  return {
    root,
    coreSizeLocal: 0.73,
    footprintRadiusLocal: 0.85,
    realSizeMeters: 73,
    dispose: trackDisposables(root, [marbleTex]),
  };
}

/**
 * Roman Colosseum (real: 48.5 m tall, 189 m × 156 m ellipse).
 * Normalized in local space: 1 unit = 100 m => height = 0.485, axes 1.89 × 1.56.
 */
export function buildColosseum(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Roman Colosseum';

  const { map, bumpMap } = createColosseumFacadeTexture();
  const facadeMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.024,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xd8c3a2,
    roughness: 0.82,
    metalness: 0.04,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b5c,
    roughness: 0.9,
    metalness: 0.03,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xc9b086,
    roughness: 0.95,
  });

  const rx = 0.945; // 189 / 200
  const rz = 0.78;  // 156 / 200
  const H = 0.485;  // 48.5 / 100

  // Build custom elliptical outer facade ring with partial authentic lower contour on one quadrant
  const radialSegs = 64;
  const heightSegs = 4;
  const outerGeo = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const angle = u * Math.PI * 2;
    // Ruined southern wall dip for authentic Colosseum silhouette
    const ruinFactor =
      angle > 0.35 && angle < 2.2
        ? 0.64 + 0.36 * Math.pow(Math.abs((angle - 1.27) / 0.95), 1.6)
        : 1.0;
    const localH = H * Math.min(1, ruinFactor);
    const x = Math.cos(angle) * rx;
    const z = Math.sin(angle) * rz;

    for (let j = 0; j <= heightSegs; j++) {
      const v = j / heightSegs;
      pos.push(x, v * localH, z);
      uvs.push(u * 2, v * (localH / H));
    }
  }
  const stride = heightSegs + 1;
  for (let i = 0; i < radialSegs; i++) {
    for (let j = 0; j < heightSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  outerGeo.setIndex(indices);
  outerGeo.computeVertexNormals();
  const outerWall = new THREE.Mesh(outerGeo, facadeMat);
  root.add(outerWall);

  // Inner concentric structural wall & stepped cavea seating bowl
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 0.032, 48),
    travertineMat,
  );
  basePlate.scale.set(rx * 1.02, 1, rz * 1.02);
  basePlate.position.y = 0.016;
  root.add(basePlate);

  const seatingTiers = [
    { rxF: 0.96, rzF: 0.96, h: 0.30, y: 0.165 },
    { rxF: 0.84, rzF: 0.84, h: 0.24, y: 0.135 },
    { rxF: 0.72, rzF: 0.72, h: 0.16, y: 0.095 },
    { rxF: 0.59, rzF: 0.59, h: 0.09, y: 0.06 },
  ];
  for (const tier of seatingTiers) {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, rx * tier.rxF, rz * tier.rzF, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, rx * (tier.rxF - 0.12), rz * (tier.rzF - 0.12), 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: tier.h, bevelEnabled: false, curveSegments: 48 });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, tier.rxF > 0.8 ? travertineMat : brickMat);
    mesh.position.y = 0.025;
    root.add(mesh);
  }

  // Oval arena floor + exposed hypogeum masonry ribs
  const arena = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 0.032, 40),
    sandMat,
  );
  arena.scale.set(rx * 0.45, 1, rz * 0.44);
  arena.position.set(0, 0.036, 0);
  root.add(arena);

  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(rx * 0.72 - Math.abs(i) * 0.06, 0.048, 0.018), brickMat);
    rib.position.set(0, 0.05, i * 0.068);
    root.add(rib);
  }

  enableShadows(root);
  return {
    root,
    coreSizeLocal: 0.485,
    footprintRadiusLocal: 0.98,
    realSizeMeters: 48.5,
    dispose: trackDisposables(root, [map, bumpMap]),
  };
}

/**
 * Architectural Human Scale Figure (1.75 m tall in local 1 unit = 100 m scale => 0.0175 units).
 * Mounted with a delicate translucent vertical marker pin so it's easy to spot next to giants.
 */
export function buildHumanScaleFigure(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Human Scale Reference (1.75m)';

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf76,
    emissive: 0xdca840,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Ground halo ring so viewer spots where the 1.75 m figure stands
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.035, 0.048, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf4cf76,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.002;
  g.add(halo);

  // Actual 1.75 m mannequin (0.0175 in 1:100 local units)
  const fig = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.003, 0.007, 4, 8), brassMat);
  torso.position.y = 0.0105;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), brassMat);
  head.position.y = 0.0162;
  fig.add(torso, head);
  g.add(fig);

  // Subtle vertical pin line reaching slightly higher for legibility at museum scale
  const pinGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, 0.14, 0),
  ]);
  const pinLine = new THREE.Line(
    pinGeo,
    new THREE.LineBasicMaterial({ color: 0xf4cf76, transparent: true, opacity: 0.6 }),
  );
  g.add(pinLine);

  return g;
}
