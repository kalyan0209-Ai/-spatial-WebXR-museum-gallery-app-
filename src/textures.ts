import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function smoothNoise2D(x: number, y: number, seed: number, periodX = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);

  const wrap = (n: number) =>
    periodX > 0 ? ((n % periodX) + periodX) % periodX : n;

  const a = hash2D(wrap(ix), iy, seed);
  const b = hash2D(wrap(ix + 1), iy, seed);
  const c = hash2D(wrap(ix), iy + 1, seed);
  const d = hash2D(wrap(ix + 1), iy + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(
  x: number,
  y: number,
  octaves: number,
  seed: number,
  periodX = 0,
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum +=
      amp *
      smoothNoise2D(
        x * freq,
        y * freq,
        seed + i * 131,
        periodX > 0 ? Math.max(1, Math.round(periodX * freq)) : 0,
      );
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  srgb: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.58)');
  grad.addColorStop(0.5, 'rgba(8, 10, 14, 0.28)');
  grad.addColorStop(0.85, 'rgba(8, 10, 14, 0.06)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, true);
}

export function createTravertineTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = fbm2D(x / 96, y / 42, 4, 17, 5);
      const n2 = fbm2D(x / 24, y / 18, 3, 53, 21);
      const vein = Math.sin((y / size) * 26 + n1 * 5.2) * 0.5 + 0.5;
      const tone = 0.8 + n1 * 0.12 + n2 * 0.05 - Math.pow(vein, 7) * 0.08;
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, Math.round(230 * tone));
      d[idx + 1] = Math.min(255, Math.round(218 * tone));
      d[idx + 2] = Math.min(255, Math.round(196 * tone));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = finalizeTexture(canvas, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createCompassDialTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle concentric rings
  const ringRadii = [0.95, 0.91, 0.82, 0.62, 0.42, 0.22];
  for (let i = 0; i < ringRadii.length; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, cx * ringRadii[i], 0, Math.PI * 2);
    ctx.strokeStyle = i <= 1 ? 'rgba(216, 180, 106, 0.72)' : 'rgba(216, 180, 106, 0.30)';
    ctx.lineWidth = i === 0 ? 4 : i === 1 ? 2 : 1.5;
    ctx.stroke();
  }

  // Degree ticks
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const inner = cx * (isMajor ? 0.83 : isMid ? 0.86 : 0.885);
    const outer = cx * 0.91;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
    ctx.strokeStyle = isMajor ? 'rgba(232, 200, 130, 0.88)' : 'rgba(216, 180, 106, 0.45)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.stroke();
  }

  // Cardinal crosshair hairlines
  ctx.strokeStyle = 'rgba(216, 180, 106, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - cx * 0.82);
  ctx.lineTo(cx, cy + cx * 0.82);
  ctx.moveTo(cx - cx * 0.82, cy);
  ctx.lineTo(cx + cx * 0.82, cy);
  ctx.stroke();

  // Cardinal labels
  ctx.fillStyle = 'rgba(232, 200, 130, 0.85)';
  ctx.font = '500 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labels: Array<[string, number]> = [
    ['0°', -Math.PI / 2],
    ['90°', 0],
    ['180°', Math.PI / 2],
    ['270°', Math.PI],
  ];
  for (const [text, ang] of labels) {
    ctx.fillText(text, cx + Math.cos(ang) * cx * 0.77, cy + Math.sin(ang) * cx * 0.77);
  }

  return finalizeTexture(canvas, true);
}

export function createLimestoneBlockTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#c8aa7c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(42);
  const rows = 28;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 10 + Math.floor(rand() * 4);
    const offset = (r % 2) * (size / cols / 2);
    for (let c = -1; c <= cols; c++) {
      const w = size / cols;
      const x = c * w + offset;
      const shade = 0.84 + rand() * 0.24;
      const red = Math.round(212 * shade);
      const grn = Math.round(181 * shade);
      const blu = Math.round(130 * shade);
      cCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      cCtx.fillRect(x + 1, y + 1, w - 2, rowH - 2);

      // Horizontal course shadow line
      cCtx.fillStyle = 'rgba(72, 54, 30, 0.35)';
      cCtx.fillRect(x, y, w, 1.5);

      const bv = Math.round(130 + rand() * 90);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 1.5, y + 1.5, w - 3, rowH - 3);
      bCtx.fillStyle = '#2a2a2a';
      bCtx.fillRect(x, y, w, 1.5);
    }
  }

  return {
    map: finalizeTexture(colorCanvas, true, 1, 1),
    bumpMap: finalizeTexture(bumpCanvas, false, 1, 1),
  };
}

export function createMarbleInlayTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, size, size);

  // Faint marble veining
  const rand = mulberry32(99);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 90;
      y += rand() * 40;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(182, 174, 160, ${0.12 + rand() * 0.14})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.stroke();
  }

  // Subtle carved ashlar panel borders + pietra dura diamond motifs
  ctx.strokeStyle = 'rgba(130, 118, 98, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const pos = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Delicate ochre/jade border inlay band at bottom & top
  ctx.fillStyle = 'rgba(84, 72, 56, 0.42)';
  ctx.fillRect(0, 18, size, 5);
  ctx.fillRect(0, size - 23, size, 5);
  ctx.fillStyle = 'rgba(166, 98, 72, 0.35)';
  for (let x = 16; x < size; x += 32) {
    ctx.beginPath();
    ctx.arc(x, 34, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, 1, 1);
}

export function createColosseumFacadeTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Travertine base
  ctx.fillStyle = '#d8c29e';
  ctx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, width, height);

  // Subtle horizontal stone variation
  const rand = mulberry32(314);
  for (let y = 0; y < height; y += 6) {
    const alpha = rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(110,85,54,${alpha})` : `rgba(248,236,214,${alpha})`;
    ctx.fillRect(0, y, width, 5);
  }

  // 4 horizontal tiers: 3 arched arcades (bottom to mid) + 1 attic wall (top)
  const arches = 40;
  const archW = width / arches;
  const tierBottoms = [height, height * 0.74, height * 0.49, height * 0.25];
  const tierHeights = [height * 0.26, height * 0.25, height * 0.24, height * 0.25];

  for (let t = 0; t < 3; t++) {
    const bottomY = tierBottoms[t];
    const topY = bottomY - tierHeights[t];
    // Entablature cornice band
    ctx.fillStyle = '#bba27d';
    ctx.fillRect(0, topY, width, 6);
    ctx.fillStyle = '#ede0c8';
    ctx.fillRect(0, topY + 6, width, 4);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(0, topY, width, 9);

    for (let i = 0; i < arches; i++) {
      const cx = (i + 0.5) * archW;
      const openW = archW * 0.54;
      const openH = tierHeights[t] * 0.7;
      const archBase = bottomY - 4;
      const springY = archBase - openH + openW * 0.5;

      // Dark shadowed arcade recess
      ctx.fillStyle = '#2d241b';
      ctx.beginPath();
      ctx.moveTo(cx - openW / 2, archBase);
      ctx.lineTo(cx - openW / 2, springY);
      ctx.arc(cx, springY, openW / 2, Math.PI, 0, false);
      ctx.lineTo(cx + openW / 2, archBase);
      ctx.closePath();
      ctx.fill();

      // Inner arch highlight rim
      ctx.strokeStyle = '#9c8360';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bump recess
      bCtx.fillStyle = '#181818';
      bCtx.beginPath();
      bCtx.moveTo(cx - openW / 2, archBase);
      bCtx.lineTo(cx - openW / 2, springY);
      bCtx.arc(cx, springY, openW / 2, Math.PI, 0, false);
      bCtx.lineTo(cx + openW / 2, archBase);
      bCtx.closePath();
      bCtx.fill();

      // Half-column pilaster divider
      ctx.fillStyle = '#e5d4b6';
      ctx.fillRect(i * archW - 1.5, topY + 10, 3, tierHeights[t] - 12);
    }
  }

  // Attic top wall: pilasters + rectangular windows + cornice
  const atticH = tierHeights[3];
  ctx.fillStyle = '#e6d6bc';
  ctx.fillRect(0, 0, width, 8);
  ctx.fillStyle = '#9e845e';
  ctx.fillRect(0, 8, width, 4);
  for (let i = 0; i < arches; i++) {
    const cx = (i + 0.5) * archW;
    ctx.fillStyle = '#e4d4b9';
    ctx.fillRect(i * archW - 1.5, 10, 3, atticH - 12);
    if (i % 2 === 0) {
      ctx.fillStyle = '#362c22';
      ctx.fillRect(cx - 5, 22, 10, 14);
      bCtx.fillStyle = '#242424';
      bCtx.fillRect(cx - 5, 22, 10, 14);
    }
    // Velarium mast socket corbel
    ctx.fillStyle = '#8b7350';
    ctx.fillRect(cx - 2, 12, 4, 4);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 1, 1),
    bumpMap: finalizeTexture(bumpCanvas, false, 1, 1),
  };
}

export function createParthenonFriezeTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5dac3';
  ctx.fillRect(0, 0, width, height);
  // Top taenia & bottom architrave shadow
  ctx.fillStyle = '#bfb096';
  ctx.fillRect(0, 0, width, 8);
  ctx.fillRect(0, height - 10, width, 10);

  const count = 16;
  const seg = width / count;
  for (let i = 0; i < count; i++) {
    const x = i * seg;
    // Triglyph (three vertical grooves)
    ctx.fillStyle = '#d4c6aa';
    ctx.fillRect(x, 8, seg * 0.4, height - 18);
    ctx.fillStyle = '#8f8068';
    ctx.fillRect(x + seg * 0.06, 12, 2.5, height - 26);
    ctx.fillRect(x + seg * 0.18, 12, 2.5, height - 26);
    ctx.fillRect(x + seg * 0.30, 12, 2.5, height - 26);

    // Metope faint sculptural relief patch
    ctx.fillStyle = 'rgba(130, 110, 88, 0.25)';
    ctx.beginPath();
    ctx.arc(x + seg * 0.7, height * 0.5, seg * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, 2, 1);
}

export function createEarthTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(width, height);

  // Subtle realistic continental blobs (lon, lat, rx, ry, weight)
  const continents: Array<[number, number, number, number, number]> = [
    [-100, 44, 34, 24, 0.55], // North America
    [-62, -16, 18, 28, 0.52], // South America
    [16, 50, 26, 18, 0.48],   // Europe
    [22, 6, 28, 28, 0.58],    // Africa
    [82, 46, 52, 26, 0.62],   // Asia
    [134, -24, 20, 14, 0.5],  // Australia
    [-42, 72, 16, 12, 0.45],  // Greenland
  ];

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (0.5 - v) * 180; // 90 to -90
    const absLat = Math.abs(lat);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const lon = u * 360 - 180;

      let landBias = 0;
      for (const [clon, clat, rx, ry, w] of continents) {
        const dx = (lon - clon) / rx;
        const dy = (lat - clat) / ry;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 2.2) {
          landBias += w * Math.exp(-dist2 * 1.45);
        }
      }
      // Antarctica belt
      if (lat < -64) {
        landBias += Math.min(1, (-64 - lat) / 14) * 0.95;
      }

      const noise = fbm2D(u * 10, v * 5, 5, 701, 10);
      const detail = fbm2D(u * 26, v * 13, 3, 911, 26);
      const elev = landBias + (noise - 0.48) * 0.58 + (detail - 0.5) * 0.16;
      const idx = (y * width + x) * 4;

      let r: number;
      let g: number;
      let b: number;
      let rough: number;
      let bump: number;

      if (absLat > 78 - detail * 8 || lat < -68 + noise * 6) {
        // Polar ice cap
        r = 228 + detail * 18;
        g = 235 + detail * 16;
        b = 242 + detail * 12;
        rough = 185;
        bump = 165;
      } else if (elev < 0.23) {
        // Ocean bathymetry gradient
        const depth = Math.max(0, Math.min(1, (0.23 - elev) / 0.35));
        r = 12 + (1 - depth) * 28;
        g = 48 + (1 - depth) * 76;
        b = 112 + (1 - depth) * 84;
        rough = 72; // specular ocean sheen
        bump = 110;
      } else {
        // Land biomes by latitude & elevation
        const landH = Math.min(1, (elev - 0.23) / 0.55);
        const aridity = Math.exp(-Math.pow((absLat - 25) / 13, 2)) * (0.6 + detail * 0.5);
        if (landH > 0.72) {
          // Mountain peaks / snow line
          r = 175 + landH * 60;
          g = 172 + landH * 60;
          b = 168 + landH * 62;
          rough = 220;
        } else if (aridity > 0.58 && lon > -20 && lon < 135) {
          // Deserts (Sahara / Arabia / Gobi / Outback)
          r = 194 + detail * 28;
          g = 162 + detail * 24;
          b = 112 + detail * 18;
          rough = 232;
        } else {
          // Forests & temperate plains
          r = 46 + landH * 66 + aridity * 54;
          g = 94 + landH * 36 + aridity * 22;
          b = 44 + landH * 24 + aridity * 16;
          rough = 212;
        }
        bump = Math.round(132 + landH * 118);
      }

      aImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      aImg.data[idx + 3] = 255;

      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Cloud layer texture
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 512;
  cloudCanvas.height = 256;
  const cCtx = cloudCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(512, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const swirl = fbm2D(u * 6 + Math.sin(v * Math.PI * 3) * 0.4, v * 4, 5, 1337, 6);
      const alpha = Math.max(0, Math.min(1, (swirl - 0.52) * 3.1));
      const idx = (y * 512 + x) * 4;
      cImg.data[idx] = 248;
      cImg.data[idx + 1] = 250;
      cImg.data[idx + 2] = 255;
      cImg.data[idx + 3] = Math.round(alpha * 225);
    }
  }
  cCtx.putImageData(cImg, 0, 0);

  return {
    map: finalizeTexture(albedoCanvas, true),
    roughnessMap: finalizeTexture(roughCanvas, false),
    bumpMap: finalizeTexture(bumpCanvas, false),
    cloudMap: finalizeTexture(cloudCanvas, true),
  };
}

export function createMarsTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = width;
  aCanvas.height = height;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(width, height);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (0.5 - v) * 180;
    const absLat = Math.abs(lat);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const n1 = fbm2D(u * 8, v * 4, 5, 223, 8);
      const n2 = fbm2D(u * 20, v * 10, 4, 443, 20);
      const idx = (y * width + x) * 4;

      // Valles Marineris canyon scar near equator
      const canyon =
        Math.exp(-Math.pow((u - 0.32) / 0.08, 2)) *
        Math.exp(-Math.pow((v - 0.54 + (u - 0.32) * 0.25) / 0.014, 2));

      let r = 178 + (n1 - 0.5) * 78 + (n2 - 0.5) * 32 - canyon * 68;
      let g = 96 + (n1 - 0.5) * 52 + (n2 - 0.5) * 20 - canyon * 46;
      let b = 62 + (n1 - 0.5) * 36 + (n2 - 0.5) * 14 - canyon * 34;
      let bump = 128 + (n1 - 0.5) * 90 + (n2 - 0.5) * 55 - canyon * 110;

      // Dark basalt regions (Syrtis Major)
      if (n1 < 0.38) {
        const dark = (0.38 - n1) * 2.2;
        r *= 1 - dark * 0.36;
        g *= 1 - dark * 0.38;
        b *= 1 - dark * 0.34;
      }

      // Polar CO2 ice caps
      if (absLat > 80 - n2 * 6) {
        r = 236;
        g = 228;
        b = 218;
        bump = 170;
      }

      aImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(bump)));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: finalizeTexture(aCanvas, true),
    bumpMap: finalizeTexture(bCanvas, false),
  };
}

export function createJupiterTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  const bands: Array<[number, number, number]> = [
    [136, 128, 118], // polar slate
    [194, 168, 134],
    [156, 108, 76],
    [224, 206, 178],
    [184, 122, 78],
    [234, 222, 198], // equatorial zone
    [176, 102, 66],
    [216, 190, 156],
    [164, 124, 92],
    [210, 184, 152],
    [134, 126, 116],
  ];

  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const turb =
        (fbm2D(u * 12, v * 16, 4, 881, 12) - 0.5) * 0.05 +
        Math.sin(u * Math.PI * 10 + v * 22) * 0.006;
      const bv = Math.max(0, Math.min(0.999, v + turb)) * (bands.length - 1);
      const bi = Math.floor(bv);
      const frac = bv - bi;
      const c0 = bands[bi];
      const c1 = bands[Math.min(bands.length - 1, bi + 1)];
      let r = c0[0] + (c1[0] - c0[0]) * frac;
      let g = c0[1] + (c1[1] - c0[1]) * frac;
      let b = c0[2] + (c1[2] - c0[2]) * frac;

      // Great Red Spot oval around southern belt
      const gx = (u - 0.58) / 0.072;
      const gy = (v - 0.62) / 0.044;
      const gd = Math.sqrt(gx * gx + gy * gy);
      if (gd < 1.15) {
        const w = Math.pow(Math.max(0, 1 - gd / 1.15), 1.4);
        const swirl = Math.sin(gd * 14 + Math.atan2(gy, gx) * 2) * 14;
        r = r * (1 - w) + (206 + swirl) * w;
        g = g * (1 - w) + (98 + swirl * 0.5) * w;
        b = b * (1 - w) + (68 + swirl * 0.3) * w;
      }

      const idx = (y * width + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, true);
}

export function createSaturnTextures(): {
  planetMap: THREE.CanvasTexture;
  ringMap: THREE.CanvasTexture;
} {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  const bands: Array<[number, number, number]> = [
    [172, 166, 134],
    [214, 198, 158],
    [232, 214, 174],
    [198, 176, 132],
    [238, 224, 186],
    [218, 198, 152],
    [188, 168, 128],
    [226, 208, 166],
    [164, 158, 132],
  ];

  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const n = (fbm2D(u * 8, v * 12, 3, 557, 8) - 0.5) * 0.025;
      const bv = Math.max(0, Math.min(0.999, v + n)) * (bands.length - 1);
      const bi = Math.floor(bv);
      const frac = bv - bi;
      const c0 = bands[bi];
      const c1 = bands[Math.min(bands.length - 1, bi + 1)];
      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
      img.data[idx + 1] = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
      img.data[idx + 2] = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Radial ring texture (x = radial 0 inner -> 1 outer)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 16;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(512, 16);

  for (let x = 0; x < 512; x++) {
    const t = x / 511; // 0 = inner edge, 1 = outer edge
    let alpha = 0;
    let r = 220;
    let g = 204;
    let b = 172;

    if (t < 0.04) {
      alpha = 0;
    } else if (t < 0.22) {
      // C Ring (dusky translucent)
      alpha = 0.22 + 0.12 * Math.sin(t * 140);
      r = 164;
      g = 152;
      b = 136;
    } else if (t < 0.58) {
      // B Ring (bright dense icy bands)
      const band = Math.sin(t * 190) * 0.1 + Math.cos(t * 420) * 0.06;
      alpha = Math.min(0.95, 0.78 + band);
      r = 236 + band * 40;
      g = 222 + band * 35;
      b = 186 + band * 30;
    } else if (t < 0.65) {
      // Cassini Division (sharp gap!)
      alpha = 0.04;
      r = 90;
      g = 86;
      b = 82;
    } else if (t < 0.90) {
      // A Ring with narrow Encke gap around 0.84
      if (t > 0.835 && t < 0.855) {
        alpha = 0.06;
      } else {
        const band = Math.sin(t * 210) * 0.08;
        alpha = 0.58 + band;
        r = 212 + band * 30;
        g = 200 + band * 26;
        b = 176 + band * 24;
      }
    } else if (t > 0.935 && t < 0.96) {
      // Thin F Ring
      alpha = 0.35;
      r = 224;
      g = 216;
      b = 198;
    }

    for (let y = 0; y < 16; y++) {
      const idx = (y * 512 + x) * 4;
      rImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      rImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      rImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      rImg.data[idx + 3] = Math.min(255, Math.max(0, Math.round(alpha * 255)));
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  return {
    planetMap: finalizeTexture(canvas, true),
    ringMap: finalizeTexture(rCanvas, true),
  };
}

export function createMoonTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = width;
  aCanvas.height = height;
  const aCtx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(width, height);
  const bImg = bCtx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const n = fbm2D(u * 8, v * 4, 5, 607, 8);
      const maria = n < 0.44 ? (0.44 - n) * 1.9 : 0;
      const shade = Math.max(76, Math.min(218, 178 + (n - 0.5) * 65 - maria * 92));
      const idx = (y * width + x) * 4;
      aImg.data[idx] = Math.round(shade * 1.01);
      aImg.data[idx + 1] = Math.round(shade);
      aImg.data[idx + 2] = Math.round(shade * 0.98);
      aImg.data[idx + 3] = 255;

      const bump = Math.round(128 + (n - 0.5) * 65);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Draw impact craters on both albedo & bump
  const rand = mulberry32(2026);
  for (let i = 0; i < 110; i++) {
    const cx = rand() * width;
    const cy = 24 + rand() * (height - 48);
    const r = 3 + Math.pow(rand(), 2.2) * 32;

    const aGrad = aCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.25);
    aGrad.addColorStop(0, 'rgba(110, 112, 116, 0.35)');
    aGrad.addColorStop(0.75, 'rgba(130, 132, 136, 0.18)');
    aGrad.addColorStop(0.9, 'rgba(220, 222, 226, 0.35)');
    aGrad.addColorStop(1, 'rgba(220, 222, 226, 0)');
    aCtx.fillStyle = aGrad;
    aCtx.beginPath();
    aCtx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
    aCtx.fill();

    const bGrad = bCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.2);
    bGrad.addColorStop(0, 'rgba(40, 40, 40, 0.65)');
    bGrad.addColorStop(0.72, 'rgba(65, 65, 65, 0.45)');
    bGrad.addColorStop(0.88, 'rgba(235, 235, 235, 0.72)');
    bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(cx, cy, r * 1.2, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: finalizeTexture(aCanvas, true),
    bumpMap: finalizeTexture(bCanvas, false),
  };
}
