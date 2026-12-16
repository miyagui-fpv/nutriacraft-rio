import * as THREE from '../vendor/three.module.js';
import { B } from './constants.js';

const TILE = 16;
const COLS = 8;
const ROWS = 4;

// Tile indices in the atlas (col + row * COLS)
export const TILES = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  SAND: 3,
  STONE: 4,
  WOOD_SIDE: 5,
  WOOD_TOP: 6,
  PLANKS: 7,
  LEAVES: 8,
  WATER: 9,
  MOSS_STONE: 10,
  CLAY: 11,
  LILYPAD: 12,
  CRYSTAL: 13,
  LANTERN: 14,
  BEDROCK: 15,
  CORAL_PINK: 16,
  BRICK_RIVER: 17,
  FLOWER_TOP: 18,
  FLOWER_SIDE: 19,
};

// Which tile index each block uses for [top, side, bottom]
export const BLOCK_TILES = {
  [B.GRASS]: [TILES.GRASS_TOP, TILES.GRASS_SIDE, TILES.DIRT],
  [B.DIRT]: [TILES.DIRT, TILES.DIRT, TILES.DIRT],
  [B.SAND]: [TILES.SAND, TILES.SAND, TILES.SAND],
  [B.STONE]: [TILES.STONE, TILES.STONE, TILES.STONE],
  [B.WOOD]: [TILES.WOOD_TOP, TILES.WOOD_SIDE, TILES.WOOD_TOP],
  [B.PLANKS]: [TILES.PLANKS, TILES.PLANKS, TILES.PLANKS],
  [B.LEAVES]: [TILES.LEAVES, TILES.LEAVES, TILES.LEAVES],
  [B.WATER]: [TILES.WATER, TILES.WATER, TILES.WATER],
  [B.MOSS_STONE]: [TILES.MOSS_STONE, TILES.MOSS_STONE, TILES.MOSS_STONE],
  [B.CLAY]: [TILES.CLAY, TILES.CLAY, TILES.CLAY],
  [B.LILYPAD]: [TILES.LILYPAD, TILES.LILYPAD, TILES.LILYPAD],
  [B.CRYSTAL]: [TILES.CRYSTAL, TILES.CRYSTAL, TILES.CRYSTAL],
  [B.LANTERN]: [TILES.PLANKS, TILES.LANTERN, TILES.PLANKS],
  [B.BEDROCK]: [TILES.BEDROCK, TILES.BEDROCK, TILES.BEDROCK],
  [B.CORAL_PINK]: [TILES.CORAL_PINK, TILES.CORAL_PINK, TILES.CORAL_PINK],
  [B.BRICK_RIVER]: [TILES.BRICK_RIVER, TILES.BRICK_RIVER, TILES.BRICK_RIVER],
  [B.FLOWER_BOX]: [TILES.FLOWER_TOP, TILES.FLOWER_SIDE, TILES.DIRT],
};

function hash2d(x, y, seed = 1) {
  let n = Math.imul(x + seed * 37, 374761393) + Math.imul(y + seed * 17, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function px(ctx, ox, oy, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function drawTile(ctx, index, fn) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const ox = col * TILE;
  const oy = row * TILE;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const c = fn(x, y, hash2d(x, y, index + 11));
      if (c) px(ctx, ox, oy, x, y, c);
    }
  }
}

function pick(arr, r) {
  return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
}

export function createTextureAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 0: Grass Top
  const greens = ['#59b848', '#64c652', '#4ea33f', '#72d15e', '#4aa13c'];
  drawTile(ctx, TILES.GRASS_TOP, (x, y, r) => pick(greens, r));

  // 2: Dirt
  const dirts = ['#8d613c', '#7e5534', '#9a6b44', '#704a2c', '#94653f'];
  drawTile(ctx, TILES.DIRT, (x, y, r) => {
    if (r > 0.92) return '#a8835e';
    return pick(dirts, r);
  });

  // 1: Grass Side
  drawTile(ctx, TILES.GRASS_SIDE, (x, y, r) => {
    const overhang = 2 + Math.floor(hash2d(x, 0, 99) * 3);
    if (y <= overhang) {
      if (y === overhang) return '#428e35';
      return pick(greens, r);
    }
    if (r > 0.93) return '#a8835e';
    return pick(dirts, r);
  });

  // 3: Sand
  const sands = ['#edd998', '#e5cd84', '#f4e2a9', '#d8be74', '#ebd590'];
  drawTile(ctx, TILES.SAND, (x, y, r) => {
    if (r > 0.95) return '#c4a762';
    return pick(sands, r);
  });

  // 4: Stone
  const stones = ['#86919b', '#7b8690', '#96a1ab', '#6c7782', '#8c97a1'];
  drawTile(ctx, TILES.STONE, (x, y, r) => {
    if ((y === 4 || y === 11) && (x + y) % 5 === 0) return '#5f6973';
    if (x === 0 || y === 0) return r > 0.5 ? '#9ca7b0' : '#7b8690';
    return pick(stones, r);
  });

  // 5: Wood Side (bark)
  const barks = ['#6f4a2e', '#7e5536', '#5e3d24', '#8b5e3c', '#68442a'];
  drawTile(ctx, TILES.WOOD_SIDE, (x, y, r) => {
    if (x % 4 === 0 && r > 0.35) return '#4f331d';
    if (x % 4 === 2 && r > 0.6) return '#916441';
    return pick(barks, r);
  });

  // 6: Wood Top (rings)
  drawTile(ctx, TILES.WOOD_TOP, (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return '#5c3c24';
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (Math.floor(d) % 2 === 0) return r > 0.5 ? '#cfa16d' : '#c4935e';
    return r > 0.5 ? '#ad7c49' : '#b88652';
  });

  // 7: Planks
  drawTile(ctx, TILES.PLANKS, (x, y, r) => {
    if (y % 4 === 0) return '#7c532c';
    const seamX = (Math.floor(y / 4) % 2 === 0) ? 7 : 13;
    if (x === seamX) return '#7c532c';
    if (y % 4 === 1) return '#d8a568';
    return pick(['#c99457', '#be894e', '#d29d5f', '#b58046'], r);
  });

  // 8: Leaves
  const leaves = ['#3c963f', '#4ab04d', '#2f7f35', '#5cc258', '#388e3c'];
  drawTile(ctx, TILES.LEAVES, (x, y, r) => {
    if ((x + y) % 5 === 0 && r > 0.65) return '#246629';
    if (r > 0.88) return '#78d96e';
    return pick(leaves, r);
  });

  // 9: Water
  const waters = ['#3baee8', '#46b9f0', '#2fa0db', '#5ac7f7', '#35a6e2'];
  drawTile(ctx, TILES.WATER, (x, y, r) => {
    if ((y === 3 || y === 10) && x >= 2 && x <= 7) return '#8be0ff';
    if ((y === 7 || y === 14) && x >= 9 && x <= 14) return '#84dcff';
    return pick(waters, r);
  });

  // 10: Moss Stone
  drawTile(ctx, TILES.MOSS_STONE, (x, y, r) => {
    const m = hash2d(Math.floor(x / 2), Math.floor(y / 2), 44);
    if (m > 0.52) return pick(['#4da34e', '#3e8a42', '#64ba5e'], r);
    return pick(stones, r);
  });

  // 11: Clay
  const clays = ['#c97b59', '#bd6f4e', '#d58967', '#b26445'];
  drawTile(ctx, TILES.CLAY, (x, y, r) => pick(clays, r));

  // 12: Lilypad
  drawTile(ctx, TILES.LILYPAD, (x, y, r) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const dist = Math.hypot(dx, dy);
    if (dist > 7.2) return '#2b7a38';
    if (dx > 0 && Math.abs(dy) < dx * 0.45 && dist > 2.5) return '#276e33'; // notch detail
    if (dist < 2.2) return '#80e072';
    return pick(['#43b551', '#389e47', '#53c75f'], r);
  });

  // 13: Crystal Block (glowing aqua-cyan)
  drawTile(ctx, TILES.CRYSTAL, (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return '#29a9b5';
    if ((x + y === 14) || (x + y === 15) || (x === 3 && y >= 3 && y <= 7)) return '#d4ffff';
    return pick(['#54efe8', '#3dd8dc', '#7af7f0', '#2cc4cf'], r);
  });

  // 14: River Lantern
  drawTile(ctx, TILES.LANTERN, (x, y, r) => {
    if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return '#6b472a';
    if (x === 2 || x === 13 || y === 2 || y === 13) return '#9c6c3e';
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 2.8) return '#fffde0';
    if (d < 5.0) return '#ffe373';
    return r > 0.5 ? '#ffb833' : '#ffc94d';
  });

  // 15: Bedrock
  drawTile(ctx, TILES.BEDROCK, (x, y, r) => pick(['#3a3f47', '#2b2f36', '#4a505a', '#23272e'], r));

  // 16: Coral Pink
  drawTile(ctx, TILES.CORAL_PINK, (x, y, r) => {
    if ((x * 3 + y) % 5 === 0) return '#ffb5cf';
    if (r < 0.2) return '#d94d7f';
    return pick(['#ff75a6', '#ff8cb5', '#f05d92', '#ffa1c3'], r);
  });

  // 17: Brick River
  drawTile(ctx, TILES.BRICK_RIVER, (x, y, r) => {
    if (y % 4 === 0) return '#d9cbb8';
    const offset = (Math.floor(y / 4) % 2) * 4;
    if ((x + offset) % 8 === 0) return '#d9cbb8';
    return pick(['#b86a4d', '#c77558', '#a85d42', '#bf7053'], r);
  });

  // 18: Flower Top
  drawTile(ctx, TILES.FLOWER_TOP, (x, y, r) => {
    // 3 little pixel flowers on grass
    const spots = [
      { fx: 4, fy: 4, c: '#ff5978', m: '#ffe259' },
      { fx: 11, fy: 6, c: '#ffe047', m: '#ff8a2b' },
      { fx: 6, fy: 11, c: '#74c7ff', m: '#ffffff' },
      { fx: 12, fy: 12, c: '#ff90d1', m: '#fff176' },
    ];
    for (const s of spots) {
      if (x === s.fx && y === s.fy) return s.m;
      if (Math.abs(x - s.fx) + Math.abs(y - s.fy) === 1) return s.c;
    }
    return pick(greens, r);
  });

  // 19: Flower Side
  drawTile(ctx, TILES.FLOWER_SIDE, (x, y, r) => {
    const overhang = 3 + Math.floor(hash2d(x, 0, 77) * 2);
    if (y === 1 && (x === 4 || x === 11)) return '#ff5978';
    if (y === 2 && (x === 7 || x === 13)) return '#ffe047';
    if (y <= overhang) return pick(greens, r);
    return pick(dirts, r);
  });

  const atlasTexture = new THREE.CanvasTexture(canvas);
  atlasTexture.magFilter = THREE.NearestFilter;
  atlasTexture.minFilter = THREE.NearestFilter;
  atlasTexture.generateMipmaps = false;
  atlasTexture.colorSpace = THREE.SRGBColorSpace;
  atlasTexture.needsUpdate = true;

  // Generate crisp 32x32 data URL icons for UI (both blocks and items)
  const blockIcons = {};
  for (const [blockIdStr, tileArr] of Object.entries(BLOCK_TILES)) {
    const blockId = Number(blockIdStr);
    blockIcons[blockId] = renderBlockIcon(canvas, tileArr);
  }
  const itemIcons = createCustomItemIcons();

  return {
    atlasTexture,
    atlasCanvas: canvas,
    blockIcons,
    itemIcons,
    getTileUV(tileIndex) {
      const col = tileIndex % COLS;
      const row = Math.floor(tileIndex / COLS);
      // Slight epsilon inset prevents bleeding
      const epsU = 0.002;
      const epsV = 0.004;
      const u0 = col / COLS + epsU;
      const u1 = (col + 1) / COLS - epsU;
      // Canvas Y=0 is top, Three.js UV V=1 is top
      const v1 = 1 - row / ROWS - epsV;
      const v0 = 1 - (row + 1) / ROWS + epsV;
      return { u0, u1, v0, v1 };
    },
  };
}

function renderBlockIcon(atlasCanvas, tileArr) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Draw isometric-ish pixel cube icon using top & side tiles
  const drawSubTile = (tileIdx, dx, dy, dw, dh, shade) => {
    const sx = (tileIdx % COLS) * TILE;
    const sy = Math.floor(tileIdx / COLS) * TILE;
    ctx.drawImage(atlasCanvas, sx, sy, TILE, TILE, dx, dy, dw, dh);
    if (shade) {
      ctx.fillStyle = shade;
      ctx.fillRect(dx, dy, dw, dh);
    }
  };

  // Simple bold front + top bevel pixel icon (reads cleanly at 32x32)
  drawSubTile(tileArr[1], 4, 10, 24, 18, 'rgba(0,0,0,0.06)');
  drawSubTile(tileArr[0], 4, 4, 24, 8, null);

  // Crisp dark pixel outline
  ctx.strokeStyle = 'rgba(20, 28, 36, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 24, 24);
  return c.toDataURL();
}

function makePixelIcon(drawFn) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const p = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  drawFn(p);
  return c.toDataURL();
}

function createCustomItemIcons() {
  return {
    clam: makePixelIcon((p) => {
      p(3, 5, 10, 7, '#a78ec9');
      p(4, 4, 8, 9, '#c3ade0');
      p(2, 7, 12, 4, '#9276b8');
      p(5, 5, 2, 6, '#e2d4f5');
      p(9, 5, 2, 6, '#e2d4f5');
      p(3, 9, 10, 1, '#584375');
      p(5, 12, 6, 2, '#7d62a3');
    }),
    pearl: makePixelIcon((p) => {
      p(4, 3, 8, 10, '#e3f4ff');
      p(3, 4, 10, 8, '#f0f9ff');
      p(5, 4, 6, 8, '#ffffff');
      p(5, 5, 2, 2, '#aef5ff');
      p(9, 9, 2, 2, '#b9d8f2');
    }),
    golden_pearl: makePixelIcon((p) => {
      p(4, 3, 8, 10, '#f5b027');
      p(3, 4, 10, 8, '#ffd447');
      p(5, 4, 6, 8, '#fff08a');
      p(5, 5, 2, 2, '#ffffff');
      p(2, 2, 2, 2, '#fff9b3');
      p(12, 11, 2, 2, '#fff9b3');
    }),
    pebble: makePixelIcon((p) => {
      p(3, 6, 10, 6, '#43b8c9');
      p(4, 5, 8, 8, '#65dce8');
      p(5, 6, 5, 4, '#aaf7ff');
      p(6, 6, 2, 2, '#ffffff');
      p(2, 4, 2, 1, '#d1ffff');
      p(12, 3, 1, 2, '#d1ffff');
    }),
    fish_trout: makePixelIcon((p) => {
      p(2, 6, 3, 4, '#3e8c68');
      p(5, 5, 7, 6, '#58b889');
      p(6, 6, 6, 4, '#88d9ad');
      p(12, 6, 2, 4, '#58b889');
      p(11, 7, 1, 1, '#1a2421');
      p(7, 4, 3, 1, '#3e8c68');
      p(7, 8, 4, 2, '#f2d9b6');
    }),
    fish_gold: makePixelIcon((p) => {
      p(2, 6, 3, 4, '#e87e1e');
      p(5, 5, 7, 6, '#ffaa2b');
      p(6, 6, 6, 4, '#ffd452');
      p(12, 6, 2, 4, '#ffaa2b');
      p(11, 7, 1, 1, '#261808');
      p(7, 4, 3, 1, '#fff08a');
    }),
    fish_blue: makePixelIcon((p) => {
      p(2, 6, 3, 4, '#2466c2');
      p(5, 5, 7, 6, '#3b8ef5');
      p(6, 6, 6, 4, '#7ac2ff');
      p(12, 6, 2, 4, '#3b8ef5');
      p(11, 7, 1, 1, '#0d1a33');
      p(7, 4, 3, 1, '#aef0ff');
    }),
  };
}

// Create cute pixel-art face texture for the voxel otter
export function createOtterFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Base warm otter brown fur
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = hash2d(x, y, 303);
      ctx.fillStyle = r > 0.65 ? '#7c5337' : r > 0.3 ? '#8c5e3f' : '#734b30';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Cream muzzle / cheeks
  ctx.fillStyle = '#e8d2b5';
  ctx.fillRect(3, 8, 10, 6);
  ctx.fillRect(4, 7, 8, 8);
  ctx.fillStyle = '#f2e2ca';
  ctx.fillRect(5, 8, 6, 5);

  // Cute shiny dark eyes
  ctx.fillStyle = '#1b1411';
  ctx.fillRect(3, 5, 3, 3);
  ctx.fillRect(10, 5, 3, 3);
  // Eye sparkles
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, 5, 1, 1);
  ctx.fillRect(11, 5, 1, 1);

  // Cute dark/pink button nose
  ctx.fillStyle = '#38221e';
  ctx.fillRect(6, 8, 4, 2);
  ctx.fillStyle = '#5e3c36';
  ctx.fillRect(7, 8, 2, 1);

  // Happy tiny smile
  ctx.fillStyle = '#4a2e22';
  ctx.fillRect(7, 10, 2, 1);
  ctx.fillRect(6, 11, 1, 1);
  ctx.fillRect(9, 11, 1, 1);

  // Little whiskers
  ctx.fillStyle = '#fff4e3';
  ctx.fillRect(1, 9, 2, 1);
  ctx.fillRect(1, 11, 2, 1);
  ctx.fillRect(13, 9, 2, 1);
  ctx.fillRect(13, 11, 2, 1);

  // Rosy pixel cheeks
  ctx.fillStyle = '#eb9494';
  ctx.fillRect(2, 8, 1, 1);
  ctx.fillRect(13, 8, 1, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOtterFurTexture(baseHex = '#85583a', lightHex = '#996747', darkHex = '#6e472d') {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = hash2d(x, y, 505);
      ctx.fillStyle = r > 0.68 ? lightHex : r > 0.3 ? baseHex : darkHex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
