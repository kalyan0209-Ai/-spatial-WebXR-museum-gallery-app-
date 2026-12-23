import * as THREE from 'three';
import {
  createCompassDialTexture,
  createContactShadowTexture,
  createTravertineTexture,
} from './textures';
import type { LightingPreset } from './types';

export interface MuseumStage {
  root: THREE.Group;
  /** World-local Y surface height where exhibit bases rest. */
  plinthTopY: number;
  primaryPad: THREE.Group;
  secondaryPad: THREE.Group;
  primaryShadow: THREE.Mesh;
  secondaryShadow: THREE.Mesh;
  starfield: THREE.Points;
  heightGauge: THREE.Group;
  setLighting: (preset: LightingPreset) => void;
  setHeightGauge: (visible: boolean, heightMeters: number, xOffset: number) => void;
  dispose: () => void;
}

export function createMuseumStage(): MuseumStage {
  const root = new THREE.Group();
  root.name = 'Meridian Gallery Stage';

  const travertineTex = createTravertineTexture();
  travertineTex.repeat.set(2, 1);
  const dialTex = createCompassDialTexture();
  const shadowTex = createContactShadowTexture();

  const travertineMat = new THREE.MeshStandardMaterial({
    map: travertineTex,
    color: 0xeae1d0,
    roughness: 0.72,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x1d2129,
    roughness: 0.56,
    metalness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8b46a,
    metalness: 0.92,
    roughness: 0.24,
  });
  const glowRingMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffd58a,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Main stepped museum plinth positioned with top surface at y = 0 in stage local space
  const plinthTopY = 0;

  // Top honed dark obsidian-slate showcase deck (radius 0.84)
  const topSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.86, 0.055, 64),
    darkStoneMat,
  );
  topSlab.position.y = -0.0275;
  topSlab.receiveShadow = true;
  topSlab.castShadow = true;
  topSlab.xb = { pointerEvents: 'none' };
  root.add(topSlab);

  // Brass rim trim ring around top deck
  const brassRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.845, 0.014, 16, 80),
    brassMat,
  );
  brassRim.rotation.x = Math.PI / 2;
  brassRim.position.y = -0.008;
  brassRim.xb = { pointerEvents: 'none' };
  root.add(brassRim);

  // Recessed warm light ring tucked just beneath top overhang
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.009, 10, 80),
    glowRingMat,
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = -0.058;
  glowRing.xb = { pointerEvents: 'none' };
  root.add(glowRing);

  // Fluted travertine drum column descending gently toward floor
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.74, 0.22, 48),
    travertineMat,
  );
  drum.position.y = -0.165;
  drum.receiveShadow = true;
  drum.xb = { pointerEvents: 'none' };
  root.add(drum);

  const lowerBrassBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.742, 0.01, 10, 64),
    brassMat,
  );
  lowerBrassBand.rotation.x = Math.PI / 2;
  lowerBrassBand.position.y = -0.27;
  lowerBrassBand.xb = { pointerEvents: 'none' };
  root.add(lowerBrassBand);

  // Tapered museum column shaft connecting down toward gallery floor level
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, 0.62, 32),
    darkStoneMat,
  );
  column.position.y = -0.58;
  column.receiveShadow = true;
  column.xb = { pointerEvents: 'none' };
  root.add(column);

  // Grounded circular floor medallion at pedestal foot
  const floorBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.99, 0.03, 64),
    travertineMat,
  );
  floorBase.position.y = -0.90;
  floorBase.receiveShadow = true;
  floorBase.xb = { pointerEvents: 'none' };
  root.add(floorBase);

  const floorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.97, 0.008, 8, 80),
    brassMat,
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.y = -0.885;
  floorRing.xb = { pointerEvents: 'none' };
  root.add(floorRing);

  // Subtle engraved compass & degree dial overlay on top showcase deck
  const dialPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.81, 64),
    new THREE.MeshBasicMaterial({
      map: dialTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  dialPlane.rotation.x = -Math.PI / 2;
  dialPlane.position.y = 0.002;
  dialPlane.xb = { pointerEvents: 'none' };
  root.add(dialPlane);

  // Dual turntable pads (primary & secondary for Compare Mode)
  const makePad = (name: string): { pad: THREE.Group; shadow: THREE.Mesh } => {
    const pad = new THREE.Group();
    pad.name = name;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.006, 8, 48),
      brassMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
    ring.xb = { pointerEvents: 'none' };
    pad.add(ring);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.65),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.004;
    shadow.xb = { pointerEvents: 'none' };
    pad.add(shadow);

    return { pad, shadow };
  };

  const p1 = makePad('Primary Pad');
  const p2 = makePad('Secondary Pad');
  p2.pad.visible = false;
  root.add(p1.pad, p2.pad);

  // Delicate brass vertical height gauge for architectural landmarks
  const heightGauge = new THREE.Group();
  heightGauge.name = 'Scale Height Gauge';
  heightGauge.xb = { pointerEvents: 'none' };
  const gaugeLineMat = new THREE.MeshBasicMaterial({
    color: 0xe6c77c,
    transparent: true,
    opacity: 0.85,
  });
  const gaugeStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6),
    gaugeLineMat,
  );
  gaugeStem.position.y = 0.5;
  heightGauge.add(gaugeStem);

  const topTick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.003, 0.003), gaugeLineMat);
  topTick.position.set(-0.028, 1, 0);
  heightGauge.add(topTick);

  const baseTick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.003, 0.003), gaugeLineMat);
  baseTick.position.set(-0.018, 0.004, 0);
  heightGauge.add(baseTick);

  // Quarter ticks
  for (const frac of [0.25, 0.5, 0.75]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.0025, 0.0025), gaugeLineMat);
    tick.position.set(-0.012, frac, 0);
    heightGauge.add(tick);
  }
  heightGauge.visible = false;
  root.add(heightGauge);

  // Subtle starfield dome (shown in Orbit lighting mode)
  const starCount = 1200;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 8 + Math.random() * 14;
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const tint = Math.random();
    const c = new THREE.Color();
    if (tint < 0.25) c.setHex(0xcfe4ff);
    else if (tint > 0.8) c.setHex(0xffe8c2);
    else c.setHex(0xffffff);
    const b = 0.55 + Math.random() * 0.45;
    starColors[i * 3] = c.r * b;
    starColors[i * 3 + 1] = c.g * b;
    starColors[i * 3 + 2] = c.b * b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.06,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const starfield = new THREE.Points(starGeo, starMat);
  starfield.visible = false;
  starfield.xb = { pointerEvents: 'none' };
  root.add(starfield);

  // Museum Lighting Rig (Key warm, Hemisphere cool fill, Rim highlight)
  const hemiLight = new THREE.HemisphereLight(0xdce8fa, 0x3b352c, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
  keyLight.position.set(2.4, 3.8, 2.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 10;
  keyLight.shadow.camera.left = -1.6;
  keyLight.shadow.camera.right = 1.6;
  keyLight.shadow.camera.top = 1.8;
  keyLight.shadow.camera.bottom = -1.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;

  const rimLight = new THREE.DirectionalLight(0x9bc4f2, 1.05);
  rimLight.position.set(-2.6, 2.1, -2.2);

  const warmPlinthBounce = new THREE.PointLight(0xffd796, 0.85, 3.5);
  warmPlinthBounce.position.set(0, -0.05, 0.6);

  root.add(hemiLight, keyLight, rimLight, warmPlinthBounce);

  const setLighting = (preset: LightingPreset): void => {
    if (preset === 'gallery') {
      hemiLight.color.setHex(0xdce8fa);
      hemiLight.groundColor.setHex(0x473f33);
      hemiLight.intensity = 1.45;
      keyLight.color.setHex(0xfff2dd);
      keyLight.intensity = 2.35;
      keyLight.position.set(2.4, 3.8, 2.2);
      rimLight.color.setHex(0x9ec5f5);
      rimLight.intensity = 1.05;
      warmPlinthBounce.intensity = 0.75;
      glowRingMat.emissiveIntensity = 0.85;
      starfield.visible = false;
    } else if (preset === 'dramatic') {
      hemiLight.color.setHex(0x6e85ad);
      hemiLight.groundColor.setHex(0x1f1914);
      hemiLight.intensity = 0.58;
      keyLight.color.setHex(0xffd59c);
      keyLight.intensity = 3.1;
      keyLight.position.set(2.8, 2.6, 1.3);
      rimLight.color.setHex(0x6aa8ff);
      rimLight.intensity = 1.45;
      warmPlinthBounce.intensity = 1.15;
      glowRingMat.emissiveIntensity = 1.2;
      starfield.visible = false;
    } else {
      // Orbit / cosmic mode
      hemiLight.color.setHex(0x283858);
      hemiLight.groundColor.setHex(0x0c1018);
      hemiLight.intensity = 0.48;
      keyLight.color.setHex(0xfffaf0);
      keyLight.intensity = 3.2;
      keyLight.position.set(3.4, 1.4, 1.8);
      rimLight.color.setHex(0x5588cc);
      rimLight.intensity = 0.65;
      warmPlinthBounce.intensity = 0.28;
      glowRingMat.emissiveIntensity = 0.5;
      starfield.visible = true;
    }
  };

  const setHeightGauge = (visible: boolean, heightMeters: number, xOffset: number): void => {
    heightGauge.visible = visible;
    if (visible) {
      heightGauge.position.set(xOffset, 0, 0);
      heightGauge.scale.set(1, Math.max(0.06, heightMeters), 1);
    }
  };

  const dispose = (): void => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        geos.add(mesh.geometry);
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => mats.add(m));
        } else {
          mats.add(mesh.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    travertineTex.dispose();
    dialTex.dispose();
    shadowTex.dispose();
  };

  return {
    root,
    plinthTopY,
    primaryPad: p1.pad,
    secondaryPad: p2.pad,
    primaryShadow: p1.shadow,
    secondaryShadow: p2.shadow,
    starfield,
    heightGauge,
    setLighting,
    setHeightGauge,
    dispose,
  };
}
