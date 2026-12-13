import * as THREE from 'three';

export interface MaterialLibrary {
  stoneWall: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  cobbleFloor: THREE.MeshStandardMaterial;
  terraceFloor: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  ironDark: THREE.MeshStandardMaterial;
  bronzeGold: THREE.MeshStandardMaterial;
  silverMetal: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  parchment: THREE.MeshStandardMaterial;
  crimsonWax: THREE.MeshStandardMaterial;
  crystalGlow: THREE.MeshStandardMaterial;
  jadeGem: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshStandardMaterial;
  waterDark: THREE.MeshStandardMaterial;
  potionAmber: THREE.MeshStandardMaterial;
  potionEmerald: THREE.MeshStandardMaterial;
  potionCobalt: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createStoneWallTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Mortar base
  ctx.fillStyle = '#5a5044';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 4;
    const blockW = size / cols;
    const offset = r % 2 === 0 ? 0 : blockW * 0.5;

    for (let c = -1; c <= cols; c++) {
      const bx = c * blockW + offset;
      const by = r * rowH;
      const n = seededNoise(c + 13, r + 7, 11);
      const n2 = seededNoise(c + 29, r + 3, 23);

      // Weathered warm limestone/sandstone tones with richer midtone depth
      const baseR = Math.round(138 + (n - 0.5) * 32);
      const baseG = Math.round(120 + (n - 0.5) * 26);
      const baseB = Math.round(96 + (n2 - 0.5) * 22);

      const x0 = bx + mortar * 0.5;
      const y0 = by + mortar * 0.5;
      const w = blockW - mortar;
      const h = rowH - mortar;

      const grad = ctx.createLinearGradient(x0, y0, x0, y0 + h);
      grad.addColorStop(0, `rgb(${baseR + 10}, ${baseG + 8}, ${baseB + 5})`);
      grad.addColorStop(0.5, `rgb(${baseR}, ${baseG}, ${baseB})`);
      grad.addColorStop(1, `rgb(${baseR - 18}, ${baseG - 16}, ${baseB - 14})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y0, w, h);

      // Stone face bump height
      const bVal = Math.round(175 + (n - 0.5) * 45);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x0 + 2, y0 + 2, w - 4, h - 4);

      // Subtle bevel edge highlight
      ctx.strokeStyle = 'rgba(255, 236, 200, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);

      // Surface grain speckles
      for (let s = 0; s < 35; s++) {
        const sx = x0 + seededNoise(c * 19 + s, r * 11, 31) * w;
        const sy = y0 + seededNoise(c * 7 + s, r * 23, 47) * h;
        const sr = 1 + seededNoise(s, r, 53) * 3;
        const dark = seededNoise(s, c, 61) > 0.42;
        ctx.fillStyle = dark ? 'rgba(42, 32, 22, 0.19)' : 'rgba(224, 204, 174, 0.11)';
        ctx.fillRect(sx, sy, sr, sr);
        bCtx.fillStyle = dark ? 'rgba(90,90,90,0.35)' : 'rgba(230,230,230,0.3)';
        bCtx.fillRect(sx, sy, sr, sr);
      }
    }
  }

  // Subtle moss & weathering band near bottom edge of wall tile
  const mossGrad = ctx.createLinearGradient(0, size * 0.72, 0, size);
  mossGrad.addColorStop(0, 'rgba(54, 68, 40, 0)');
  mossGrad.addColorStop(1, 'rgba(46, 62, 34, 0.44)');
  ctx.fillStyle = mossGrad;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createCobbleFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#2c2620';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1c1c1c';
  bCtx.fillRect(0, 0, size, size);

  const grid = 4;
  const tile = size / grid;
  const gap = 7;

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const n = seededNoise(gx + 5, gy + 11, 71);
      const n2 = seededNoise(gx + 17, gy + 3, 83);
      const r = Math.round(96 + (n - 0.5) * 24);
      const g = Math.round(88 + (n - 0.5) * 20);
      const b = Math.round(77 + (n2 - 0.5) * 18);

      const x0 = gx * tile + gap * 0.5;
      const y0 = gy * tile + gap * 0.5;
      const w = tile - gap;
      const h = tile - gap;

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x0, y0, w, h);

      // Inner courtyard paving line
      ctx.strokeStyle = 'rgba(205, 190, 165, 0.11)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);

      const bVal = Math.round(180 + (n - 0.5) * 35);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x0 + 2, y0 + 2, w - 4, h - 4);

      for (let i = 0; i < 45; i++) {
        const px = x0 + seededNoise(i, gx * 13 + gy, 91) * w;
        const py = y0 + seededNoise(i + 5, gy * 17 + gx, 97) * h;
        const ps = 1.5 + seededNoise(i, gx, 103) * 3.5;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(54, 68, 42, 0.18)' : 'rgba(28, 22, 18, 0.16)';
        ctx.fillRect(px, py, ps, ps);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createWoodTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#654023';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const planks = 5;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const tone = seededNoise(p, 4, 17);
    const r = Math.round(108 + (tone - 0.5) * 24);
    const g = Math.round(68 + (tone - 0.5) * 16);
    const b = Math.round(38 + (tone - 0.5) * 10);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y0 + 2, size, plankH - 3);

    // Grain streaks
    for (let s = 0; s < 18; s++) {
      const sy = y0 + 3 + (s / 18) * (plankH - 6);
      ctx.fillStyle = s % 2 === 0 ? 'rgba(38, 20, 10, 0.22)' : 'rgba(182, 132, 82, 0.1)';
      ctx.fillRect(0, sy, size, 1.5);
      bCtx.fillStyle = s % 2 === 0 ? 'rgba(65,65,65,0.4)' : 'rgba(180,180,180,0.35)';
      bCtx.fillRect(0, sy, size, 1.5);
    }

    // Plank seam
    ctx.fillStyle = '#24150a';
    ctx.fillRect(0, y0, size, 2);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, y0, size, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(12, 8, 5, 0.65)');
  grad.addColorStop(0.55, 'rgba(12, 8, 5, 0.30)');
  grad.addColorStop(1, 'rgba(12, 8, 5, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const stoneTex = createStoneWallTextures(maxAniso);
  const floorTex = createCobbleFloorTextures(maxAniso);
  const woodTex = createWoodTextures(maxAniso);
  const contactTex = createContactShadowTexture();

  const textures = [
    stoneTex.map,
    stoneTex.bumpMap,
    floorTex.map,
    floorTex.bumpMap,
    woodTex.map,
    woodTex.bumpMap,
    contactTex,
  ];

  // Floor repeats over large maze area
  floorTex.map.repeat.set(14, 14);
  floorTex.bumpMap.repeat.set(14, 14);

  const stoneWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.065,
    roughness: 0.9,
    metalness: 0.03,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: 0x99866d,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.05,
  });

  const cobbleFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.92,
    metalness: 0.03,
  });

  const terraceFloor = new THREE.MeshStandardMaterial({
    color: 0x9b8668,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.04,
  });

  const woodWarm = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.04,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    color: 0x6b4a30,
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.06,
  });

  const ironDark = new THREE.MeshStandardMaterial({
    color: 0x2d3036,
    roughness: 0.42,
    metalness: 0.82,
  });

  const bronzeGold = new THREE.MeshStandardMaterial({
    color: 0xd9a148,
    roughness: 0.26,
    metalness: 0.92,
  });

  const silverMetal = new THREE.MeshStandardMaterial({
    color: 0xd4e2f2,
    roughness: 0.2,
    metalness: 0.94,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xa65332,
    roughness: 0.82,
    metalness: 0.03,
  });

  const parchment = new THREE.MeshStandardMaterial({
    color: 0xe8d1a4,
    roughness: 0.92,
    metalness: 0.0,
    emissive: 0x38240c,
    emissiveIntensity: 0.22,
  });

  const crimsonWax = new THREE.MeshStandardMaterial({
    color: 0x9c2020,
    roughness: 0.35,
    metalness: 0.08,
  });

  const crystalGlow = new THREE.MeshStandardMaterial({
    color: 0x62e2ff,
    roughness: 0.14,
    metalness: 0.2,
    emissive: 0x18b4e6,
    emissiveIntensity: 1.0,
  });

  const jadeGem = new THREE.MeshStandardMaterial({
    color: 0x30b87d,
    roughness: 0.2,
    metalness: 0.18,
    emissive: 0x105c3c,
    emissiveIntensity: 0.55,
  });

  const flameGlow = new THREE.MeshStandardMaterial({
    color: 0xff8c24,
    roughness: 0.35,
    metalness: 0.0,
    emissive: 0xff5a08,
    emissiveIntensity: 2.1,
  });

  const waterDark = new THREE.MeshStandardMaterial({
    color: 0x1f3a47,
    roughness: 0.12,
    metalness: 0.35,
  });

  const potionAmber = new THREE.MeshStandardMaterial({
    color: 0xf09c38,
    roughness: 0.16,
    metalness: 0.08,
    emissive: 0x8a480c,
    emissiveIntensity: 0.45,
  });

  const potionEmerald = new THREE.MeshStandardMaterial({
    color: 0x4ad68a,
    roughness: 0.16,
    metalness: 0.08,
    emissive: 0x146e3c,
    emissiveIntensity: 0.45,
  });

  const potionCobalt = new THREE.MeshStandardMaterial({
    color: 0x4ca8f5,
    roughness: 0.16,
    metalness: 0.08,
    emissive: 0x14488a,
    emissiveIntensity: 0.45,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    stoneWall,
    stoneTrim,
    cobbleFloor,
    terraceFloor,
    woodDark,
    woodWarm,
    ironDark,
    bronzeGold,
    silverMetal,
    terracotta,
    parchment,
    crimsonWax,
    crystalGlow,
    jadeGem,
    flameGlow,
    waterDark,
    potionAmber,
    potionEmerald,
    potionCobalt,
    contactShadow,
  ];

  return {
    stoneWall,
    stoneTrim,
    cobbleFloor,
    terraceFloor,
    woodDark,
    woodWarm,
    ironDark,
    bronzeGold,
    silverMetal,
    terracotta,
    parchment,
    crimsonWax,
    crystalGlow,
    jadeGem,
    flameGlow,
    waterDark,
    potionAmber,
    potionEmerald,
    potionCobalt,
    contactShadow,
    textures,
    dispose() {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
