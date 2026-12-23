import * as THREE from 'three';
import {
  createEarthTextures,
  createJupiterTexture,
  createMarsTextures,
  createMoonTextures,
  createSaturnTextures,
} from './textures';
import type { ExhibitBuildResult } from './types';

const DEG2RAD = Math.PI / 180;

function createAtmosphereMesh(radius: number, hexColor: number, intensity = 0.65, power = 3.2): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float glow = pow(rim, uPower) * uIntensity;
        gl_FragColor = vec4(uColor * glow, glow);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Atmosphere';
  mesh.xb = { pointerEvents: 'none' };
  return mesh;
}

function createAxialSpindle(radius: number): THREE.Group {
  const spindle = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd8b46a,
    metalness: 0.9,
    roughness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const poleLen = radius * 1.24;
  const rodGeo = new THREE.CylinderGeometry(0.005, 0.005, poleLen * 2, 10);
  const rod = new THREE.Mesh(rodGeo, mat);
  spindle.add(rod);

  const northCap = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.036, 12), mat);
  northCap.position.y = poleLen + 0.016;
  spindle.add(northCap);

  const southCap = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mat);
  southCap.position.y = -poleLen;
  spindle.add(southCap);

  return spindle;
}

function disposePlanetTree(root: THREE.Object3D, textures: THREE.Texture[]): () => void {
  return () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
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
    textures.forEach((t) => t.dispose());
  };
}

/**
 * Earth (real diameter: 12,742 km, axial tilt: 23.4°).
 * Local globe diameter = 1.0 (radius = 0.5), centered at y = 0.5 for pedestal lift.
 */
export function buildEarth(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Earth';

  const { map, roughnessMap, bumpMap, cloudMap } = createEarthTextures();
  const moonTex = createMoonTextures();

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = 23.4 * DEG2RAD;
  tiltGroup.position.y = 0.5;
  root.add(tiltGroup);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      bumpMap,
      bumpScale: 0.012,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  tiltGroup.add(body);

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(0.512, 48, 36),
    new THREE.MeshStandardMaterial({
      map: cloudMap,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      roughness: 0.95,
    }),
  );
  tiltGroup.add(clouds);

  const atmosphere = createAtmosphereMesh(0.535, 0x4da8ff, 0.72, 3.0);
  tiltGroup.add(atmosphere);

  const spindle = createAxialSpindle(0.5);
  tiltGroup.add(spindle);

  // Orbiting Moon scaled proportionally (0.273 Earth dia) at a museum-friendly orbit radius
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 0.5;
  orbitGroup.rotation.x = 5.1 * DEG2RAD;
  root.add(orbitGroup);

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.003, 6, 72),
    new THREE.MeshBasicMaterial({
      color: 0xd8b46a,
      transparent: true,
      opacity: 0.35,
    }),
  );
  orbitRing.rotation.x = Math.PI / 2;
  orbitRing.xb = { pointerEvents: 'none' };
  orbitGroup.add(orbitRing);

  const moonPivot = new THREE.Group();
  orbitGroup.add(moonPivot);
  const miniMoon = new THREE.Mesh(
    new THREE.SphereGeometry(0.5 * 0.273, 28, 20),
    new THREE.MeshStandardMaterial({
      map: moonTex.map,
      bumpMap: moonTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.92,
    }),
  );
  miniMoon.position.set(0.86, 0, 0);
  moonPivot.add(miniMoon);

  return {
    root,
    coreSizeLocal: 1.0,
    footprintRadiusLocal: 0.58,
    realSizeMeters: 12_742_000,
    setDetailVisible: (visible: boolean) => {
      clouds.visible = visible;
      atmosphere.visible = visible;
      orbitGroup.visible = visible;
      spindle.visible = visible;
    },
    update: (delta: number) => {
      body.rotation.y += delta * 0.14;
      clouds.rotation.y += delta * 0.19;
      moonPivot.rotation.y += delta * 0.26;
      miniMoon.rotation.y += delta * 0.1;
    },
    dispose: disposePlanetTree(root, [
      map,
      roughnessMap,
      bumpMap,
      cloudMap,
      moonTex.map,
      moonTex.bumpMap,
    ]),
  };
}

/**
 * Mars (real diameter: 6,779 km, axial tilt: 25.2°).
 */
export function buildMars(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Mars';

  const { map, bumpMap } = createMarsTextures();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = 25.2 * DEG2RAD;
  tiltGroup.position.y = 0.5;
  root.add(tiltGroup);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  tiltGroup.add(body);

  const atmosphere = createAtmosphereMesh(0.522, 0xe88d5d, 0.42, 3.6);
  tiltGroup.add(atmosphere);

  const spindle = createAxialSpindle(0.5);
  tiltGroup.add(spindle);

  return {
    root,
    coreSizeLocal: 1.0,
    footprintRadiusLocal: 0.54,
    realSizeMeters: 6_779_000,
    setDetailVisible: (visible: boolean) => {
      atmosphere.visible = visible;
      spindle.visible = visible;
    },
    update: (delta: number) => {
      body.rotation.y += delta * 0.14;
    },
    dispose: disposePlanetTree(root, [map, bumpMap]),
  };
}

/**
 * Saturn (real equatorial diameter: 116,460 km, rings span ~282,000 km, tilt: 26.7°).
 */
export function buildSaturn(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Saturn';

  const { planetMap, ringMap } = createSaturnTextures();

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = 26.7 * DEG2RAD;
  tiltGroup.position.y = 0.5;
  root.add(tiltGroup);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    new THREE.MeshStandardMaterial({
      map: planetMap,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  // Real oblateness of Saturn (~0.902 polar/equatorial)
  body.scale.set(1, 0.902, 1);
  body.castShadow = true;
  body.receiveShadow = true;
  tiltGroup.add(body);

  // Build radial ring plane with radial UV mapping (inner U=0 -> outer U=1)
  const innerR = 0.62;
  const outerR = 1.21; // accurately ~2.42x planet diameter!
  const ringGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  const posAttr = ringGeo.attributes.position;
  const uvAttr = ringGeo.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const radius = v.length();
    const u = (radius - innerR) / (outerR - innerR);
    uvAttr.setXY(i, Math.max(0, Math.min(1, u)), 0.5);
  }
  uvAttr.needsUpdate = true;

  const ringMat = new THREE.MeshStandardMaterial({
    map: ringMap,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.08,
    depthWrite: false,
  });
  const rings = new THREE.Mesh(ringGeo, ringMat);
  rings.rotation.x = Math.PI / 2;
  rings.renderOrder = 2;
  tiltGroup.add(rings);

  const atmosphere = createAtmosphereMesh(0.515, 0xf0d69b, 0.28, 3.8);
  atmosphere.scale.set(1, 0.902, 1);
  tiltGroup.add(atmosphere);

  const spindle = createAxialSpindle(0.5);
  tiltGroup.add(spindle);

  return {
    root,
    coreSizeLocal: 1.0,
    footprintRadiusLocal: 0.95,
    realSizeMeters: 116_460_000,
    setDetailVisible: (visible: boolean) => {
      rings.visible = visible;
      atmosphere.visible = visible;
      spindle.visible = visible;
    },
    update: (delta: number) => {
      body.rotation.y += delta * 0.26;
    },
    dispose: disposePlanetTree(root, [planetMap, ringMap]),
  };
}

/**
 * Jupiter (real diameter: 139,820 km, axial tilt: 3.1°, oblate y = 0.935).
 */
export function buildJupiter(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'Jupiter';

  const map = createJupiterTexture();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = 3.1 * DEG2RAD;
  tiltGroup.position.y = 0.5;
  root.add(tiltGroup);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.74,
      metalness: 0.03,
    }),
  );
  body.scale.set(1, 0.935, 1);
  body.castShadow = true;
  body.receiveShadow = true;
  tiltGroup.add(body);

  const atmosphere = createAtmosphereMesh(0.518, 0xe8bd8f, 0.28, 3.8);
  atmosphere.scale.set(1, 0.935, 1);
  tiltGroup.add(atmosphere);

  const spindle = createAxialSpindle(0.5);
  tiltGroup.add(spindle);

  return {
    root,
    coreSizeLocal: 1.0,
    footprintRadiusLocal: 0.54,
    realSizeMeters: 139_820_000,
    setDetailVisible: (visible: boolean) => {
      atmosphere.visible = visible;
      spindle.visible = visible;
    },
    update: (delta: number) => {
      body.rotation.y += delta * 0.34;
    },
    dispose: disposePlanetTree(root, [map]),
  };
}

/**
 * The Moon (real diameter: 3,474 km, axial tilt: 6.7°).
 */
export function buildMoon(): ExhibitBuildResult {
  const root = new THREE.Group();
  root.name = 'The Moon';

  const { map, bumpMap } = createMoonTextures();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = 6.7 * DEG2RAD;
  tiltGroup.position.y = 0.5;
  root.add(tiltGroup);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.022,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  tiltGroup.add(body);

  const spindle = createAxialSpindle(0.5);
  tiltGroup.add(spindle);

  return {
    root,
    coreSizeLocal: 1.0,
    footprintRadiusLocal: 0.52,
    realSizeMeters: 3_474_000,
    setDetailVisible: (visible: boolean) => {
      spindle.visible = visible;
    },
    update: (delta: number) => {
      body.rotation.y += delta * 0.1;
    },
    dispose: disposePlanetTree(root, [map, bumpMap]),
  };
}
