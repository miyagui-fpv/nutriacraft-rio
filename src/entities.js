import * as THREE from '../vendor/three.module.js';
import { B, WATER_LEVEL, WORLD_X, WORLD_Z } from './constants.js';

const FISH_SPECIES = [
  { id: 'fish_trout', name: 'Trucha Pixel', body: 0x58b889, fin: 0x357a59, belly: 0xf2d9b6, speed: 2.3, weight: 0.55 },
  { id: 'fish_blue', name: 'Pez Zafiro', body: 0x3b8ef5, fin: 0x1e5ab5, belly: 0x99d6ff, speed: 2.7, weight: 0.3 },
  { id: 'fish_gold', name: 'Pez Dorado', body: 0xffb32b, fin: 0xe67e17, belly: 0xfff08a, speed: 3.1, weight: 0.15 },
];

function pickSpecies() {
  const r = Math.random();
  let acc = 0;
  for (const s of FISH_SPECIES) {
    acc += s.weight;
    if (r <= acc) return s;
  }
  return FISH_SPECIES[0];
}

function buildFishMesh(species) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: species.body });
  const finMat = new THREE.MeshLambertMaterial({ color: species.fin });
  const bellyMat = new THREE.MeshLambertMaterial({ color: species.belly });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.44), bodyMat);
  group.add(body);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.36), bellyMat);
  belly.position.y = -0.09;
  group.add(belly);

  const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.2), finMat);
  dorsal.position.set(0, 0.14, -0.02);
  group.add(dorsal);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.22);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.18), finMat);
  tail.position.set(0, 0, -0.09);
  tailPivot.add(tail);
  group.add(tailPivot);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.06), eyeMat);
  eyeL.position.set(-0.11, 0.03, 0.13);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  group.add(eyeR);

  return { group, tailPivot };
}

function buildClamMesh() {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshLambertMaterial({ color: 0xb195d9 });
  const ridgeMat = new THREE.MeshLambertMaterial({ color: 0xd8c6f2 });
  const pearlMat = new THREE.MeshBasicMaterial({ color: 0xfff6d1 });

  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.38), shellMat);
  bottom.position.y = 0.06;
  group.add(bottom);

  const topPivot = new THREE.Group();
  topPivot.position.set(0, 0.12, -0.18);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.38), ridgeMat);
  top.position.set(0, 0.06, 0.18);
  topPivot.add(top);
  group.add(topPivot);

  const pearl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), pearlMat);
  pearl.position.set(0, 0.14, 0.02);
  group.add(pearl);

  return { group, topPivot, pearl };
}

function buildPebbleMesh() {
  const colors = [0x63f2ff, 0x8ef7c8, 0xffb3e6, 0xffe478];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshBasicMaterial({ color });
  const main = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.24), stoneMat);
  main.position.y = 0.12;
  group.add(main);
  const shine = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  shine.position.set(0.06, 0.2, 0.04);
  group.add(shine);
  return { group, color };
}

export class EntityManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.fish = [];
    this.clams = [];
    this.pebbles = [];
    this.particles = [];

    this.particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.respawnTimer = 0;
    this.particleScale = 1.0;

    this._populateInitial();
  }

  getNearestClam(fromPos) {
    let best = null;
    let bestD = Infinity;
    for (const c of this.clams) {
      const d = c.pos.distanceTo(fromPos);
      if (d < bestD) { bestD = d; best = c.pos; }
    }
    return best ? { pos: best, dist: bestD } : null;
  }

  getNearestFish(fromPos) {
    let best = null;
    let bestD = Infinity;
    for (const f of this.fish) {
      const d = f.pos.distanceTo(fromPos);
      if (d < bestD) { bestD = d; best = f.pos; }
    }
    return best ? { pos: best, dist: bestD } : null;
  }

  _findRandomWaterSpot(minDepth = 1) {
    for (let tries = 0; tries < 80; tries++) {
      const x = 6 + Math.floor(Math.random() * (WORLD_X - 12));
      const z = 6 + Math.floor(Math.random() * (WORLD_Z - 12));
      const bedY = this.world.getSolidFloorY(x, z);
      const depth = WATER_LEVEL - bedY;
      if (depth >= minDepth && this.world.getBlock(x, WATER_LEVEL, z) === B.WATER) {
        return { x: x + 0.5, bedY, z: z + 0.5, depth };
      }
    }
    return null;
  }

  _populateInitial() {
    for (let i = 0; i < 18; i++) this.spawnFish();
    for (let i = 0; i < 16; i++) this.spawnClam();
    for (let i = 0; i < 14; i++) this.spawnPebble();
  }

  spawnFish() {
    const spot = this._findRandomWaterSpot(2);
    if (!spot) return;
    const species = pickSpecies();
    const { group, tailPivot } = buildFishMesh(species);
    const y = spot.bedY + 1.2 + Math.random() * Math.max(0.5, spot.depth - 1.4);
    group.position.set(spot.x, Math.min(WATER_LEVEL - 0.35, y), spot.z);
    this.scene.add(group);
    this.fish.push({
      species,
      group,
      tailPivot,
      pos: group.position,
      yaw: Math.random() * Math.PI * 2,
      turnTimer: 1 + Math.random() * 2.5,
      swimPhase: Math.random() * 6,
    });
  }

  spawnClam() {
    const spot = this._findRandomWaterSpot(1);
    if (!spot) return;
    const { group, topPivot, pearl } = buildClamMesh();
    group.position.set(spot.x, spot.bedY + 1.0, spot.z);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);
    this.clams.push({
      group,
      topPivot,
      pearl,
      pos: group.position,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnPebble() {
    // Spawn either on riverbed or on sandy shore!
    const spot = this._findRandomWaterSpot(1);
    if (!spot) return;
    const { group, color } = buildPebbleMesh();
    group.position.set(spot.x, spot.bedY + 1.02, spot.z);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);
    this.pebbles.push({
      group,
      color,
      pos: group.position,
      baseY: spot.bedY + 1.02,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnParticles(origin, colorHex, count = 8, kind = 'burst') {
    const scaledCount = Math.max(1, Math.round(count * this.particleScale));
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < scaledCount; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      const scale = kind === 'bubble' ? 0.65 + Math.random() * 0.55 : 0.7 + Math.random() * 0.7;
      m.scale.setScalar(scale);
      m.position.copy(origin);
      m.position.x += (Math.random() - 0.5) * 0.45;
      m.position.y += (Math.random() - 0.5) * 0.35;
      m.position.z += (Math.random() - 0.5) * 0.45;
      this.scene.add(m);

      const vel = new THREE.Vector3();
      if (kind === 'bubble') {
        vel.set((Math.random() - 0.5) * 0.8, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 0.8);
      } else if (kind === 'sparkle') {
        vel.set((Math.random() - 0.5) * 3.5, 2.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5);
      } else {
        vel.set((Math.random() - 0.5) * 4.5, 2.2 + Math.random() * 3.2, (Math.random() - 0.5) * 4.5);
      }

      this.particles.push({
        mesh: m,
        vel,
        life: kind === 'bubble' ? 0.9 + Math.random() * 0.6 : 0.45 + Math.random() * 0.35,
        maxLife: 0.9,
        kind,
      });
    }
  }

  // Catch nearest fish in reach when clicking/biting or dashing close
  tryCatchFish(playerPos, reach = 2.6) {
    let bestIdx = -1;
    let bestDist = reach;
    for (let i = 0; i < this.fish.length; i++) {
      const d = this.fish[i].pos.distanceTo(playerPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const f = this.fish.splice(bestIdx, 1)[0];
      this.scene.remove(f.group);
      this.spawnParticles(f.pos, f.species.body, 10, 'sparkle');
      return f.species;
    }
    return null;
  }

  update(dt, playerPos, playerSprinting, callbacks) {
    // Periodic gentle respawn so the river stays lively
    this.respawnTimer += dt;
    if (this.respawnTimer > 4.5) {
      this.respawnTimer = 0;
      if (this.fish.length < 18) this.spawnFish();
      if (this.clams.length < 16) this.spawnClam();
      if (this.pebbles.length < 14) this.spawnPebble();
    }

    // Update fish
    for (let i = this.fish.length - 1; i >= 0; i--) {
      const f = this.fish[i];
      f.swimPhase += dt * 11;
      f.tailPivot.rotation.y = Math.sin(f.swimPhase) * 0.55;
      f.turnTimer -= dt;
      if (f.turnTimer <= 0) {
        f.turnTimer = 1.2 + Math.random() * 2.4;
        f.yaw += (Math.random() - 0.5) * 1.4;
      }

      const dx = Math.sin(f.yaw);
      const dz = Math.cos(f.yaw);
      const step = f.species.speed * dt;
      const nx = f.pos.x + dx * step;
      const nz = f.pos.z + dz * step;
      const aheadBlock = this.world.getBlock(nx + dx * 0.4, f.pos.y, nz + dz * 0.4);

      if (aheadBlock === B.WATER) {
        f.pos.x = nx;
        f.pos.z = nz;
      } else {
        f.yaw += Math.PI * 0.72 + (Math.random() - 0.5) * 0.6;
      }
      f.pos.y = Math.min(WATER_LEVEL - 0.35, Math.max(2.3, f.pos.y + Math.sin(f.swimPhase * 0.25) * dt * 0.35));
      f.group.rotation.y = f.yaw;

      // Auto-catch if otter sprints right into a fish!
      const dist = f.pos.distanceTo(playerPos);
      if (dist < (playerSprinting ? 1.55 : 1.05)) {
        this.fish.splice(i, 1);
        this.scene.remove(f.group);
        this.spawnParticles(f.pos, f.species.body, 10, 'sparkle');
        callbacks.onCatchFish(f.species);
      }
    }

    // Update underwater clams (auto-collect on close swim)
    for (let i = this.clams.length - 1; i >= 0; i--) {
      const c = this.clams[i];
      c.phase += dt * 2.2;
      // Gently peek open and shut
      c.topPivot.rotation.x = -0.15 - Math.max(0, Math.sin(c.phase)) * 0.38;
      const dist = c.pos.distanceTo(playerPos);
      if (dist < 1.55) {
        this.clams.splice(i, 1);
        this.scene.remove(c.group);
        this.spawnParticles(c.pos, 0xd8c6f2, 10, 'sparkle');
        callbacks.onCollectClam();
      }
    }

    // Update glowing river pebbles
    for (let i = this.pebbles.length - 1; i >= 0; i--) {
      const p = this.pebbles[i];
      p.phase += dt * 3.0;
      p.pos.y = p.baseY + Math.sin(p.phase) * 0.08;
      p.group.rotation.y += dt * 1.1;
      const dist = p.pos.distanceTo(playerPos);
      if (dist < 1.55) {
        this.pebbles.splice(i, 1);
        this.scene.remove(p.group);
        this.spawnParticles(p.pos, p.color, 12, 'sparkle');
        callbacks.onCollectPebble();
      }
    }

    // Update voxel particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.kind === 'bubble') {
        pt.mesh.position.addScaledVector(pt.vel, dt);
        if (pt.mesh.position.y > WATER_LEVEL + 0.1) pt.life = 0;
      } else {
        pt.vel.y -= 11.0 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.rotation.x += dt * 6;
        pt.mesh.rotation.y += dt * 5;
      }
      const s = Math.max(0.01, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(s * 0.9);
    }
  }
}
