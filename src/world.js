import * as THREE from '../vendor/three.module.js';
import { B, BLOCK_INFO, CHUNK_SIZE, WATER_LEVEL, WORLD_X, WORLD_Y, WORLD_Z } from './constants.js';
import { BLOCK_TILES } from './textures.js';

const NUM_CHUNKS_X = Math.ceil(WORLD_X / CHUNK_SIZE);
const NUM_CHUNKS_Z = Math.ceil(WORLD_Z / CHUNK_SIZE);

function idx(x, y, z) {
  return x + WORLD_X * (z + WORLD_Z * y);
}

// Smooth deterministic 2D value noise for lush river valley hills
function hash(x, z, seed = 1337) {
  let n = Math.imul(x + seed, 374761393) + Math.imul(z - seed, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, scale, seed) {
  const fx = x / scale;
  const fz = z / scale;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const u = tx * tx * (3 - 2 * tx);
  const v = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, seed);
  const b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed);
  const d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// 6 cube faces with outward normal, 4 quad vertices (CCW looking at face), shade, and tile role (0=top, 1=side, 2=bottom)
const FACES = [
  { // +Y Top
    dir: [0, 1, 0],
    tileRole: 0,
    shade: 1.0,
    corners: [
      { pos: [0, 1, 1], uv: [0, 0] },
      { pos: [1, 1, 1], uv: [1, 0] },
      { pos: [1, 1, 0], uv: [1, 1] },
      { pos: [0, 1, 0], uv: [0, 1] },
    ],
  },
  { // -Y Bottom
    dir: [0, -1, 0],
    tileRole: 2,
    shade: 0.62,
    corners: [
      { pos: [0, 0, 0], uv: [0, 0] },
      { pos: [1, 0, 0], uv: [1, 0] },
      { pos: [1, 0, 1], uv: [1, 1] },
      { pos: [0, 0, 1], uv: [0, 1] },
    ],
  },
  { // +X East
    dir: [1, 0, 0],
    tileRole: 1,
    shade: 0.86,
    corners: [
      { pos: [1, 0, 1], uv: [0, 0] },
      { pos: [1, 0, 0], uv: [1, 0] },
      { pos: [1, 1, 0], uv: [1, 1] },
      { pos: [1, 1, 1], uv: [0, 1] },
    ],
  },
  { // -X West
    dir: [-1, 0, 0],
    tileRole: 1,
    shade: 0.82,
    corners: [
      { pos: [0, 0, 0], uv: [0, 0] },
      { pos: [0, 0, 1], uv: [1, 0] },
      { pos: [0, 1, 1], uv: [1, 1] },
      { pos: [0, 1, 0], uv: [0, 1] },
    ],
  },
  { // +Z South
    dir: [0, 0, 1],
    tileRole: 1,
    shade: 0.9,
    corners: [
      { pos: [0, 0, 1], uv: [0, 0] },
      { pos: [1, 0, 1], uv: [1, 0] },
      { pos: [1, 1, 1], uv: [1, 1] },
      { pos: [0, 1, 1], uv: [0, 1] },
    ],
  },
  { // -Z North
    dir: [0, 0, -1],
    tileRole: 1,
    shade: 0.76,
    corners: [
      { pos: [1, 0, 0], uv: [0, 0] },
      { pos: [0, 0, 0], uv: [1, 0] },
      { pos: [0, 1, 0], uv: [1, 1] },
      { pos: [1, 1, 0], uv: [0, 1] },
    ],
  },
];

export class VoxelWorld {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.data = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);
    this.chunks = new Map();
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.opaqueMat = new THREE.MeshLambertMaterial({
      map: atlas.atlasTexture,
      vertexColors: true,
    });
    this.emissiveMat = new THREE.MeshBasicMaterial({
      map: atlas.atlasTexture,
      vertexColors: true,
    });
    this.waterMat = new THREE.MeshLambertMaterial({
      map: atlas.atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.edits = {}; // key "x,y,z" -> blockId for compact save/load
    this.spawnPoint = new THREE.Vector3(24.5, WATER_LEVEL + 2.2, 23.5);
    this.lagoonCenter = new THREE.Vector3(31, WATER_LEVEL, 32);
  }

  inBounds(x, y, z) {
    return x >= 0 && x < WORLD_X && y >= 0 && y < WORLD_Y && z >= 0 && z < WORLD_Z;
  }

  getBlock(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (!this.inBounds(ix, iy, iz)) return B.AIR;
    return this.data[idx(ix, iy, iz)];
  }

  isSolid(x, y, z) {
    const b = this.getBlock(x, y, z);
    return !!(BLOCK_INFO[b] && BLOCK_INFO[b].solid);
  }

  isWater(x, y, z) {
    return this.getBlock(x, y, z) === B.WATER;
  }

  setBlockRaw(x, y, z, blockId) {
    if (!this.inBounds(x, y, z)) return;
    this.data[idx(x, y, z)] = blockId;
  }

  setBlock(x, y, z, blockId, recordEdit = true) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (!this.inBounds(ix, iy, iz)) return false;
    if (iy === 0) return false; // Keep bedrock floor
    this.data[idx(ix, iy, iz)] = blockId;
    if (recordEdit) {
      this.edits[`${ix},${iy},${iz}`] = blockId;
    }

    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const dirty = new Set([`${cx},${cz}`]);
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    if (lx === 0 && cx > 0) dirty.add(`${cx - 1},${cz}`);
    if (lx === CHUNK_SIZE - 1 && cx < NUM_CHUNKS_X - 1) dirty.add(`${cx + 1},${cz}`);
    if (lz === 0 && cz > 0) dirty.add(`${cx},${cz - 1}`);
    if (lz === CHUNK_SIZE - 1 && cz < NUM_CHUNKS_Z - 1) dirty.add(`${cx},${cz + 1}`);
    for (const key of dirty) {
      const [dcx, dcz] = key.split(',').map(Number);
      this.rebuildChunk(dcx, dcz);
    }
    return true;
  }

  generate(savedEdits = null) {
    this.data.fill(B.AIR);
    this.edits = {};

    // River curve & Pearl Lagoon shaping
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        // Winding river center Z as function of X
        const riverCenterZ = 27 + Math.sin(x * 0.13) * 8.5 + Math.cos(x * 0.06) * 3.5;
        const distRiver = Math.abs(z - riverCenterZ);

        // Deep Pearl Lagoon around (32, 32)
        const distLagoon = Math.hypot((x - 32) * 0.9, (z - 32) * 0.95);
        // Second cozy cove around (14, 22)
        const distCove = Math.hypot(x - 14, z - 24);

        const riverFactor = Math.max(0, 1 - distRiver / 7.5);
        const lagoonFactor = Math.max(0, 1 - distLagoon / 12.5);
        const coveFactor = Math.max(0, 1 - distCove / 7.5);
        const waterCarve = Math.max(riverFactor, lagoonFactor * 1.15, coveFactor * 0.8);

        // Rolling valley hills outside the river
        const n1 = smoothNoise(x, z, 14, 42);
        const n2 = smoothNoise(x, z, 6, 91);
        const edgeBoost = Math.max(
          0,
          Math.max(0, 6 - x) / 6,
          Math.max(0, x - (WORLD_X - 7)) / 6,
          Math.max(0, 6 - z) / 6,
          Math.max(0, z - (WORLD_Z - 7)) / 6
        ) * 4.5;

        let h = 11.2 + (n1 - 0.45) * 6.5 + (n2 - 0.5) * 2.2 + edgeBoost;
        // Carve river & deep lagoon
        if (waterCarve > 0.02) {
          const depth = waterCarve * 7.8;
          h -= depth;
        }

        // Flatten cozy starter clearing near (22..26, 20..24)
        const dStart = Math.hypot(x - 23, z - 21);
        if (dStart < 5) {
          const t = 1 - dStart / 5;
          h = h * (1 - t) + (WATER_LEVEL + 1.2) * t;
        }

        const surfaceY = Math.max(2, Math.min(WORLD_Y - 5, Math.round(h)));

        // Fill column
        this.setBlockRaw(x, 0, z, B.BEDROCK);
        for (let y = 1; y <= surfaceY; y++) {
          if (y === surfaceY) {
            if (surfaceY <= WATER_LEVEL) {
              // Riverbed: sand, clay, or moss stone
              const bedRand = hash(x, z, 707);
              if (surfaceY <= 5 && bedRand > 0.65) {
                this.setBlockRaw(x, y, z, B.MOSS_STONE);
              } else if (bedRand < 0.25) {
                this.setBlockRaw(x, y, z, B.CLAY);
              } else {
                this.setBlockRaw(x, y, z, B.SAND);
              }
            } else if (surfaceY === WATER_LEVEL + 1 && waterCarve > 0.12) {
              this.setBlockRaw(x, y, z, B.SAND);
            } else {
              const flowerRoll = hash(x, z, 888);
              this.setBlockRaw(x, y, z, flowerRoll > 0.91 ? B.FLOWER_BOX : B.GRASS);
            }
          } else if (y >= surfaceY - 2) {
            this.setBlockRaw(x, y, z, surfaceY <= WATER_LEVEL ? B.SAND : B.DIRT);
          } else {
            this.setBlockRaw(x, y, z, B.STONE);
          }
        }

        // Fill water up to WATER_LEVEL
        if (surfaceY < WATER_LEVEL) {
          for (let y = surfaceY + 1; y <= WATER_LEVEL; y++) {
            this.setBlockRaw(x, y, z, B.WATER);
          }
        }
      }
    }

    // Build underwater decorative rock arch & glowing crystal/coral reef in Pearl Lagoon
    this._buildLagoonReef();

    // Build starter cozy Otter Pier & mini dam shelter near spawn
    this._buildStarterDock();

    // Place voxel trees on dry grassy hills
    this._placeTrees();

    // Place natural lilypads on water edges
    this._placeLilypads();

    // Apply saved edits if loading a saved world
    if (savedEdits) {
      for (const [key, blockId] of Object.entries(savedEdits)) {
        const [x, y, z] = key.split(',').map(Number);
        if (this.inBounds(x, y, z) && y > 0) {
          this.setBlockRaw(x, y, z, blockId);
          this.edits[key] = blockId;
        }
      }
    }

    // Build all chunks
    for (let cx = 0; cx < NUM_CHUNKS_X; cx++) {
      for (let cz = 0; cz < NUM_CHUNKS_Z; cz++) {
        this.rebuildChunk(cx, cz);
      }
    }

    // Safe panoramic spawn in the middle of the starter wooden dock
    this.spawnPoint.set(23.5, WATER_LEVEL + 1.05, 22.8);
  }

  _buildLagoonReef() {
    // Underwater arch at (32..36, y=4..7, z=32)
    for (let dx = -3; dx <= 3; dx++) {
      const x = 33 + dx;
      const z = 33;
      const archTop = 7 - Math.floor(Math.abs(dx) * 0.5);
      if (Math.abs(dx) >= 2) {
        for (let y = 3; y <= archTop; y++) {
          if (this.getBlock(x, y, z) === B.WATER || this.getBlock(x, y, z) === B.SAND) {
            this.setBlockRaw(x, y, z, B.MOSS_STONE);
          }
        }
      } else {
        this.setBlockRaw(x, archTop, z, B.MOSS_STONE);
      }
    }
    // Glowing crystals & pink coral clusters underwater
    const reefSpots = [
      [33, 33, B.CRYSTAL],
      [30, 35, B.CORAL_PINK],
      [35, 30, B.CORAL_PINK],
      [29, 30, B.CRYSTAL],
      [36, 35, B.CRYSTAL],
      [14, 24, B.CORAL_PINK],
      [16, 25, B.CRYSTAL],
    ];
    for (const [rx, rz, blockId] of reefSpots) {
      const bedY = this.getSolidFloorY(rx, rz);
      if (bedY < WATER_LEVEL - 1) {
        this.setBlockRaw(rx, bedY + 1, rz, blockId);
      }
    }
  }

  _buildStarterDock() {
    // Cozy wooden dock jutting into the river around x=22..25, z=21..26 at Y = WATER_LEVEL
    for (let x = 22; x <= 25; x++) {
      for (let z = 20; z <= 25; z++) {
        this.setBlockRaw(x, WATER_LEVEL, z, B.PLANKS);
        // Clear space above dock
        for (let y = WATER_LEVEL + 1; y <= WATER_LEVEL + 4; y++) {
          this.setBlockRaw(x, y, z, B.AIR);
        }
      }
    }
    // Dock wooden posts + warm river lanterns
    for (const [px, pz] of [[22, 20], [25, 20], [22, 25], [25, 25]]) {
      for (let y = WATER_LEVEL - 3; y <= WATER_LEVEL + 1; y++) {
        this.setBlockRaw(px, y, pz, B.WOOD);
      }
    }
    this.setBlockRaw(22, WATER_LEVEL + 2, 25, B.LANTERN);
    this.setBlockRaw(25, WATER_LEVEL + 2, 20, B.LANTERN);
  }

  _placeTrees() {
    for (let x = 4; x < WORLD_X - 4; x += 2) {
      for (let z = 4; z < WORLD_Z - 4; z += 2) {
        // Keep starter dock area clear
        if (Math.hypot(x - 24, z - 22) < 8) continue;
        const r = hash(x, z, 555);
        if (r < 0.87) continue;

        const sy = this.getSolidFloorY(x, z);
        const topB = this.getBlock(x, sy, z);
        if (sy <= WATER_LEVEL + 1 || (topB !== B.GRASS && topB !== B.FLOWER_BOX)) continue;

        const trunkH = 3 + Math.floor(hash(x, z, 601) * 3);
        if (sy + trunkH + 3 >= WORLD_Y) continue;

        for (let ty = 1; ty <= trunkH; ty++) {
          this.setBlockRaw(x, sy + ty, z, B.WOOD);
        }
        // Lush leafy crown
        const topY = sy + trunkH;
        for (let dy = -1; dy <= 2; dy++) {
          const rad = dy === 2 ? 1 : dy === -1 ? 2 : 2;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (dy === 2 && Math.abs(dx) + Math.abs(dz) > 1) continue;
              if (dy < 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && hash(x + dx, z + dz, dy + 9) > 0.4) continue;
              const bx = x + dx;
              const by = topY + dy;
              const bz = z + dz;
              if (this.inBounds(bx, by, bz) && this.getBlock(bx, by, bz) === B.AIR) {
                this.setBlockRaw(bx, by, bz, B.LEAVES);
              }
            }
          }
        }
      }
    }
  }

  _placeLilypads() {
    // Stepping-stone lilypads near the starter dock + random scenic ones
    const fixedPads = [
      [24, 27], [25, 29], [27, 30], [28, 28],
      [19, 25], [17, 26], [37, 29], [39, 31],
    ];
    for (const [lx, lz] of fixedPads) {
      if (this.getBlock(lx, WATER_LEVEL, lz) === B.WATER && this.getBlock(lx, WATER_LEVEL + 1, lz) === B.AIR) {
        this.setBlockRaw(lx, WATER_LEVEL + 1, lz, B.LILYPAD);
      }
    }
    for (let x = 6; x < WORLD_X - 6; x += 3) {
      for (let z = 6; z < WORLD_Z - 6; z += 3) {
        if (hash(x, z, 919) > 0.91) {
          if (this.getBlock(x, WATER_LEVEL, z) === B.WATER && this.getBlock(x, WATER_LEVEL + 1, z) === B.AIR) {
            this.setBlockRaw(x, WATER_LEVEL + 1, z, B.LILYPAD);
          }
        }
      }
    }
  }

  getSolidFloorY(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    for (let y = WORLD_Y - 1; y >= 0; y--) {
      const b = this.getBlock(ix, y, iz);
      if (BLOCK_INFO[b] && BLOCK_INFO[b].solid) return y;
    }
    return 0;
  }

  getSurfaceY(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    for (let y = WORLD_Y - 1; y >= 0; y--) {
      const b = this.getBlock(ix, y, iz);
      if (b !== B.AIR) return y;
    }
    return 0;
  }

  // Computes Minecraft-style smooth corner Ambient Occlusion [0.55 .. 1.0]
  _vertexAO(bx, by, bz, dir, cornerPos) {
    const [nx, ny, nz] = dir;
    const ox = bx + nx;
    const oy = by + ny;
    const oz = bz + nz;

    const sx = cornerPos[0] === 0 ? -1 : 1;
    const sy = cornerPos[1] === 0 ? -1 : 1;
    const sz = cornerPos[2] === 0 ? -1 : 1;

    let s1 = 0, s2 = 0, c = 0;
    const occ = (x, y, z) => {
      const b = this.getBlock(x, y, z);
      return b !== B.AIR && b !== B.WATER && b !== B.LILYPAD ? 1 : 0;
    };

    if (ny !== 0) {
      s1 = occ(ox + sx, oy, oz);
      s2 = occ(ox, oy, oz + sz);
      c = occ(ox + sx, oy, oz + sz);
    } else if (nx !== 0) {
      s1 = occ(ox, oy + sy, oz);
      s2 = occ(ox, oy, oz + sz);
      c = occ(ox, oy + sy, oz + sz);
    } else {
      s1 = occ(ox + sx, oy, oz);
      s2 = occ(ox, oy + sy, oz);
      c = occ(ox + sx, oy + sy, oz);
    }

    const occCount = (s1 && s2) ? 3 : (s1 + s2 + c);
    return 1.0 - occCount * 0.14;
  }

  rebuildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const existing = this.chunks.get(key);
    if (existing) {
      for (const m of existing) {
        this.group.remove(m);
        m.geometry.dispose();
      }
    }

    const op = { pos: [], norm: [], uv: [], col: [], idx: [] };
    const em = { pos: [], norm: [], uv: [], col: [], idx: [] };
    const wa = { pos: [], norm: [], uv: [], col: [], idx: [] };

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const endX = Math.min(WORLD_X, startX + CHUNK_SIZE);
    const endZ = Math.min(WORLD_Z, startZ + CHUNK_SIZE);

    const pushFace = (buf, x, y, z, face, uvRect, yScale, yOffset, useAO) => {
      const base = buf.pos.length / 3;
      const [nx, ny, nz] = face.dir;
      const aos = [];

      for (const corner of face.corners) {
        const px = x + corner.pos[0];
        const py = y + yOffset + corner.pos[1] * yScale;
        const pz = z + corner.pos[2];
        buf.pos.push(px, py, pz);
        buf.norm.push(nx, ny, nz);

        const u = corner.uv[0] === 0 ? uvRect.u0 : uvRect.u1;
        const v = corner.uv[1] === 0 ? uvRect.v0 : uvRect.v1;
        buf.uv.push(u, v);

        const ao = useAO ? this._vertexAO(x, y, z, face.dir, corner.pos) : 1.0;
        aos.push(ao);
        const shade = face.shade * ao;
        buf.col.push(shade, shade, shade);
      }

      // Flip diagonal to fix AO anisotropy artifact
      if (aos[0] + aos[2] > aos[1] + aos[3]) {
        buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      } else {
        buf.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    };

    for (let y = 0; y < WORLD_Y; y++) {
      for (let z = startZ; z < endZ; z++) {
        for (let x = startX; x < endX; x++) {
          const b = this.data[idx(x, y, z)];
          if (b === B.AIR) continue;

          const info = BLOCK_INFO[b];
          const tiles = BLOCK_TILES[b];
          if (!tiles) continue;

          if (b === B.WATER) {
            // Render water top face if air above, and side faces against air
            const above = this.getBlock(x, y + 1, z);
            const isTopWater = above !== B.WATER;
            const yScale = isTopWater ? 0.86 : 1.0;
            for (const face of FACES) {
              const [nx, ny, nz] = face.dir;
              const nb = this.getBlock(x + nx, y + ny, z + nz);
              if (nb === B.WATER) continue;
              if (ny === -1) continue; // skip bottom of water
              if (nb !== B.AIR && nb !== B.LILYPAD && ny === 0) continue;
              const uvRect = this.atlas.getTileUV(tiles[face.tileRole]);
              pushFace(wa, x, y, z, face, uvRect, yScale, 0, false);
            }
            continue;
          }

          if (b === B.LILYPAD) {
            // Thin flat lilypad floating right on water level
            for (const face of FACES) {
              const uvRect = this.atlas.getTileUV(tiles[face.tileRole]);
              pushFace(op, x, y, z, face, uvRect, 0.14, -0.1, false);
            }
            continue;
          }

          const targetBuf = info.emissive ? em : op;
          for (const face of FACES) {
            const [nx, ny, nz] = face.dir;
            const nb = this.getBlock(x + nx, y + ny, z + nz);
            const nInfo = BLOCK_INFO[nb];
            // Cull face only if neighbor is full opaque solid block
            if (nb !== B.AIR && nInfo && nInfo.solid && !nInfo.flat && !nInfo.transparent) {
              continue;
            }
            const uvRect = this.atlas.getTileUV(tiles[face.tileRole]);
            pushFace(targetBuf, x, y, z, face, uvRect, 1.0, 0, !info.emissive);
          }
        }
      }
    }

    const meshes = [];
    const buildMesh = (buf, mat, renderOrder = 0, castReceive = false) => {
      if (buf.pos.length === 0) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
      geo.setIndex(buf.idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = renderOrder;
      if (castReceive) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      this.group.add(mesh);
      meshes.push(mesh);
      return mesh;
    };

    buildMesh(op, this.opaqueMat, 0, true);
    buildMesh(em, this.emissiveMat, 0, false);
    buildMesh(wa, this.waterMat, 2, false);

    this.chunks.set(key, meshes);
  }

  // Exact voxel DDA raycast for mining & placing blocks
  raycast(origin, dir, maxDist = 7.5) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : 1e9;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : 1e9;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : 1e9;

    let tMaxX = dir.x > 0 ? (x + 1 - origin.x) * tDeltaX : (origin.x - x) * tDeltaX;
    let tMaxY = dir.y > 0 ? (y + 1 - origin.y) * tDeltaY : (origin.y - y) * tDeltaY;
    let tMaxZ = dir.z > 0 ? (z + 1 - origin.z) * tDeltaZ : (origin.z - z) * tDeltaZ;

    let dist = 0;
    let normal = [0, 1, 0];

    for (let i = 0; i < 64; i++) {
      if (this.inBounds(x, y, z)) {
        const b = this.getBlock(x, y, z);
        if (b !== B.AIR && b !== B.WATER) {
          return {
            x,
            y,
            z,
            block: b,
            normal,
            placeX: x + normal[0],
            placeY: y + normal[1],
            placeZ: z + normal[2],
            dist,
          };
        }
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          normal = [-stepX, 0, 0];
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          normal = [0, 0, -stepZ];
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          normal = [0, -stepY, 0];
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          normal = [0, 0, -stepZ];
        }
      }
      if (dist > maxDist) break;
    }
    return null;
  }
}
