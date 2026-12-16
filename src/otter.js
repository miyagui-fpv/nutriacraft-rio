import * as THREE from '../vendor/three.module.js';
import { B, BLOCK_INFO, WATER_LEVEL, WORLD_X, WORLD_Z } from './constants.js';
import { createOtterFaceTexture, createOtterFurTexture } from './textures.js';

export function buildVoxelOtterMesh(palette = {}) {
  const furTex = createOtterFurTexture(
    palette.base || '#87593a',
    palette.light || '#9c6b49',
    palette.dark || '#6e462c'
  );
  const bellyTex = createOtterFurTexture(
    palette.belly || '#ead5b7',
    '#f5e5cc',
    '#d8be9a'
  );
  const pawTex = createOtterFurTexture('#4d3221', '#5e3e29', '#3d2618');
  const faceTex = createOtterFaceTexture();

  const furMat = new THREE.MeshLambertMaterial({ map: furTex });
  const bellyMat = new THREE.MeshLambertMaterial({ map: bellyTex });
  const pawMat = new THREE.MeshLambertMaterial({ map: pawTex });
  const faceMat = new THREE.MeshLambertMaterial({ map: faceTex });
  const noseMat = new THREE.MeshLambertMaterial({ color: 0x3b2420 });
  const crownMat = new THREE.MeshBasicMaterial({ color: 0xffd84d });

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Chunky voxel torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.78), furMat);
  torso.position.set(0, 0.42, 0);
  bodyPivot.add(torso);

  // Cream belly panel underneath & chest
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.64), bellyMat);
  belly.position.set(0, 0.22, 0.03);
  bodyPivot.add(belly);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.12), bellyMat);
  chest.position.set(0, 0.38, 0.37);
  bodyPivot.add(chest);

  // Head group (faces +Z locally)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0.38);
  bodyPivot.add(headGroup);

  // Box with face texture on +Z face (material index 4)
  const headMats = [furMat, furMat, furMat, furMat, faceMat, furMat];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.46), headMats);
  headGroup.add(head);

  // Cute pixel snout bump
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), bellyMat);
  snout.position.set(0, -0.05, 0.25);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), noseMat);
  nose.position.set(0, -0.01, 0.30);
  headGroup.add(nose);

  // Little round voxel ears
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), furMat);
  earL.position.set(-0.22, 0.18, -0.02);
  headGroup.add(earL);

  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), furMat);
  earR.position.set(0.22, 0.18, -0.02);
  headGroup.add(earR);

  // Optional unlockable Golden Crown
  const crown = new THREE.Group();
  crown.position.set(0, 0.26, 0);
  crown.visible = false;
  const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), crownMat);
  crown.add(crownBase);
  for (const [cx, cz] of [[-0.12, 0.12], [0.12, 0.12], [-0.12, -0.12], [0.12, -0.12], [0, 0.12]]) {
    const spike = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.07), crownMat);
    spike.position.set(cx, 0.07, cz);
    crown.add(spike);
  }
  headGroup.add(crown);

  // Articulated 2-segment otter tail (behind torso, -Z)
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.36, -0.38);
  const tail1Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.42), furMat);
  tail1Mesh.position.set(0, 0, -0.18);
  tail1.add(tail1Mesh);
  bodyPivot.add(tail1);

  const tail2 = new THREE.Group();
  tail2.position.set(0, 0, -0.38);
  const tail2Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.36), furMat);
  tail2Mesh.position.set(0, 0, -0.16);
  tail2.add(tail2Mesh);
  tail1.add(tail2);

  // 4 cute paws
  const makePaw = (x, y, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.17), pawMat);
    leg.position.set(0, -0.11, 0);
    pivot.add(leg);
    bodyPivot.add(pivot);
    return pivot;
  };

  const pawFL = makePaw(-0.22, 0.25, 0.25);
  const pawFR = makePaw(0.22, 0.25, 0.25);
  const pawBL = makePaw(-0.22, 0.25, -0.25);
  const pawBR = makePaw(0.22, 0.25, -0.25);

  // Held mini item cube in right front paw
  const heldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshLambertMaterial({ color: 0xc48f52 })
  );
  heldMesh.position.set(0.08, -0.16, 0.12);
  pawFR.add(heldMesh);

  // Enable shadow casting on otter voxel meshes (only rendered when Quality = Alta)
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    headGroup,
    tail1,
    tail2,
    pawFL,
    pawFR,
    pawBL,
    pawBR,
    heldMesh,
    crown,
  };
}

export class OtterPlayer {
  constructor(scene, world) {
    this.world = world;
    this.parts = buildVoxelOtterMesh();
    this.mesh = this.parts.root;
    scene.add(this.mesh);

    this.pos = world.spawnPoint.clone();
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI; // Facing toward the river
    this.targetYaw = Math.PI;

    this.radius = 0.34;
    this.height = 0.95;

    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.inWater = false;
    this.headUnderwater = false;

    this.maxBreath = 10;
    this.breath = 10;
    this.speedBoostTimer = 0;

    // Upgrades
    this.hasFins = false;
    this.hasMasterStone = false;

    // Animation timers
    this.walkCycle = 0;
    this.swingTimer = 0;
    this.crackTimer = 0;
    this.splashCooldown = 0;
    this.bubbleCooldown = 0;
    this.swimSoundCooldown = 0;
  }

  setHeldVisual(colorHex, visible = true) {
    this.parts.heldMesh.visible = visible;
    if (visible && colorHex) {
      this.parts.heldMesh.material.color.set(colorHex);
    }
  }

  triggerSwing() {
    this.swingTimer = 0.22;
  }

  triggerClamCrack() {
    this.crackTimer = 0.75;
  }

  unlockCrown() {
    this.parts.crown.visible = true;
  }

  queueJump() {
    this.jumpBufferTimer = 0.18;
  }

  update(dt, input, cameraYaw, cameraPitch, callbacks) {
    const wasInWater = this.inWater;
    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.splashCooldown = Math.max(0, this.splashCooldown - dt);
    this.bubbleCooldown = Math.max(0, this.bubbleCooldown - dt);
    this.swimSoundCooldown = Math.max(0, this.swimSoundCooldown - dt);
    this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.crackTimer = Math.max(0, this.crackTimer - dt);

    // Check water immersion at feet/waist and head
    const blockMid = this.world.getBlock(this.pos.x, this.pos.y + 0.38, this.pos.z);
    const blockHead = this.world.getBlock(this.pos.x, this.pos.y + 0.78, this.pos.z);
    this.inWater = blockMid === B.WATER || blockHead === B.WATER;
    this.headUnderwater = blockHead === B.WATER;

    if (this.inWater && !wasInWater && this.splashCooldown <= 0) {
      this.splashCooldown = 0.45;
      callbacks.onSplash(this.pos.clone(), true);
    } else if (!this.inWater && wasInWater && this.splashCooldown <= 0) {
      this.splashCooldown = 0.45;
      callbacks.onSplash(this.pos.clone(), false);
    }

    // Breath management (kid-friendly: gentle float up if breath hits 0)
    const maxB = this.hasFins ? 20 : 10;
    this.maxBreath = maxB;
    if (this.headUnderwater) {
      this.breath = Math.max(0, this.breath - dt * 0.95);
      if (this.breath <= 0) {
        this.vel.y = 7.2;
        this.breath = maxB * 0.4;
        callbacks.onBreathFloat();
      }
    } else {
      this.breath = Math.min(maxB, this.breath + dt * 5.5);
    }

    // Compute desired horizontal movement relative to cameraYaw (supports keyboard + analog joystick)
    const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const moveDir = new THREE.Vector3();
    let fwdInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    let sideInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (input.joyY) fwdInput += input.joyY;
    if (input.joyX) sideInput += input.joyX;
    moveDir.addScaledVector(forward, fwdInput);
    moveDir.addScaledVector(right, sideInput);
    const moveMag = Math.min(1, moveDir.length());
    const isMoving = moveMag > 0.08;
    if (isMoving) moveDir.normalize();

    const joyTurbo = moveMag > 0.85 && (Math.abs(input.joyX || 0) > 0.1 || Math.abs(input.joyY || 0) > 0.1);
    const sprinting = input.sprint || joyTurbo;
    const boostMult = (this.speedBoostTimer > 0 ? 1.38 : 1.0) * (sprinting ? 1.38 : 1.0);

    if (this.inWater) {
      const swimSpeed = (this.hasFins ? 6.4 : 4.8) * boostMult * (isMoving ? moveMag : 1);
      const targetVx = moveDir.x * swimSpeed;
      const targetVz = moveDir.z * swimSpeed;
      this.vel.x += (targetVx - this.vel.x) * Math.min(1, dt * 8);
      this.vel.z += (targetVz - this.vel.z) * Math.min(1, dt * 8);

      // Vertical swim control: Space = swim up / breach, Ctrl/dive/looking down = dive!
      let targetVy = -0.35; // gentle neutral drift
      if (input.jump || this.jumpBufferTimer > 0) {
        // Breach jump if near water surface!
        const aboveWater = this.world.getBlock(this.pos.x, this.pos.y + 1.05, this.pos.z) !== B.WATER;
        if (aboveWater && this.pos.y > WATER_LEVEL - 0.5) {
          this.vel.y = 7.4;
        } else {
          targetVy = this.hasFins ? 5.2 : 4.1;
          this.vel.y += (targetVy - this.vel.y) * Math.min(1, dt * 9);
        }
        if (this.jumpBufferTimer > 0) {
          this.jumpBufferTimer = 0;
          callbacks.onJump();
        }
      } else if (input.dive) {
        targetVy = this.hasFins ? -5.0 : -4.0;
        this.vel.y += (targetVy - this.vel.y) * Math.min(1, dt * 9);
      } else if (isMoving && Math.abs(cameraPitch) > 0.22 && Math.abs(fwdInput) > 0.15) {
        // Natural Minecraft-style swim toward camera pitch when moving forward/backward
        const pitchPush = fwdInput > 0 ? -Math.sin(cameraPitch) : Math.sin(cameraPitch);
        targetVy = pitchPush * swimSpeed * 0.82;
        this.vel.y += (targetVy - this.vel.y) * Math.min(1, dt * 7);
      } else {
        // Float happily right near the water surface if already close to it
        const nearSurface = this.world.getBlock(this.pos.x, this.pos.y + 0.9, this.pos.z) !== B.WATER;
        if (nearSurface) {
          const surfaceY = WATER_LEVEL + 0.28;
          targetVy = (surfaceY - this.pos.y) * 3.0;
        }
        this.vel.y += (targetVy - this.vel.y) * Math.min(1, dt * 5);
      }

      // Bubble trail & rhythmic swim stroke sound while swimming
      if ((isMoving || input.dive || input.jump) && this.bubbleCooldown <= 0) {
        this.bubbleCooldown = sprinting ? 0.08 : 0.18;
        callbacks.onBubble(new THREE.Vector3(this.pos.x, this.pos.y + 0.4, this.pos.z));
      }
      if ((isMoving || input.dive) && this.swimSoundCooldown <= 0) {
        this.swimSoundCooldown = sprinting ? 0.34 : 0.52;
        callbacks.onSwim?.();
      }
    } else {
      // Land movement
      const walkSpeed = 4.9 * boostMult * (isMoving ? moveMag : 1);
      const accel = this.onGround ? 14 : 6;
      this.vel.x += (moveDir.x * walkSpeed - this.vel.x) * Math.min(1, dt * accel);
      this.vel.z += (moveDir.z * walkSpeed - this.vel.z) * Math.min(1, dt * accel);

      // Gravity
      this.vel.y -= 21.0 * dt;
      if (this.vel.y < -22) this.vel.y = -22;

      if ((input.jump || this.jumpBufferTimer > 0) && (this.onGround || this.coyoteTimer > 0)) {
        this.vel.y = 7.7;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        callbacks.onJump();
      }
    }

    // Move & resolve voxel collisions axis-by-axis
    this._moveAndCollide(dt);

    // Keep inside world borders gently
    this.pos.x = Math.max(1.2, Math.min(WORLD_X - 1.2, this.pos.x));
    this.pos.z = Math.max(1.2, Math.min(WORLD_Z - 1.2, this.pos.z));
    if (this.pos.y < 1.2) {
      this.pos.copy(this.world.spawnPoint);
      this.vel.set(0, 0, 0);
    }

    // Rotate otter smoothly toward movement direction
    if (isMoving) {
      this.targetYaw = Math.atan2(moveDir.x, moveDir.z);
    }
    let diff = this.targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 11);

    // Animate otter body
    this._animate(dt, isMoving, sprinting);

    // Sync mesh transform
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
  }

  _moveAndCollide(dt) {
    // X axis
    const nx = this.pos.x + this.vel.x * dt;
    if (!this._collidesAt(nx, this.pos.y, this.pos.z)) {
      this.pos.x = nx;
    } else if (this.onGround && !this._collidesAt(nx, this.pos.y + 0.22, this.pos.z)) {
      // Smooth auto-step onto thin lilypads (matches exact collision test height)
      this.pos.x = nx;
      this.pos.y += 0.22;
    } else {
      this.vel.x = 0;
    }

    // Z axis
    const nz = this.pos.z + this.vel.z * dt;
    if (!this._collidesAt(this.pos.x, this.pos.y, nz)) {
      this.pos.z = nz;
    } else if (this.onGround && !this._collidesAt(this.pos.x, this.pos.y + 0.22, nz)) {
      this.pos.z = nz;
      this.pos.y += 0.22;
    } else {
      this.vel.z = 0;
    }

    // Y axis
    const ny = this.pos.y + this.vel.y * dt;
    this.onGround = false;
    if (!this._collidesAt(this.pos.x, ny, this.pos.z)) {
      this.pos.y = ny;
    } else {
      if (this.vel.y < 0) {
        // Snap cleanly to top of block underneath
        this.onGround = true;
        const footBlockY = Math.floor(ny);
        const b = this.world.getBlock(this.pos.x, footBlockY, this.pos.z);
        if (b === B.LILYPAD) {
          this.pos.y = footBlockY + 0.05;
        } else {
          this.pos.y = Math.floor(ny) + 1.0001;
        }
      }
      this.vel.y = 0;
    }

    // Reliable ground probe (prevents 120Hz/144Hz micro-frame onGround flicker)
    if (!this.onGround && this.vel.y <= 0 && this._collidesAt(this.pos.x, this.pos.y - 0.04, this.pos.z)) {
      this.onGround = true;
    }
    if (this.onGround) {
      this.coyoteTimer = 0.12;
    }
  }

  _collidesAt(x, y, z) {
    const r = this.radius;
    const minX = Math.floor(x - r);
    const maxX = Math.floor(x + r);
    const minY = Math.floor(y);
    const maxY = Math.floor(y + this.height);
    const minZ = Math.floor(z - r);
    const maxZ = Math.floor(z + r);

    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          const b = this.world.getBlock(bx, by, bz);
          const info = BLOCK_INFO[b];
          if (!info || !info.solid) continue;
          if (info.flat) {
            // Lilypad only collides in its thin top band [by - 0.1, by + 0.05]
            if (y < by + 0.05 && y + this.height > by - 0.1) {
              return true;
            }
          } else {
            return true;
          }
        }
      }
    }
    return false;
  }

  _animate(dt, isMoving, sprint) {
    const p = this.parts;
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.walkCycle += dt * (this.inWater ? (sprint ? 14 : 9) : Math.max(2, horizSpeed * 2.4));

    if (this.crackTimer > 0) {
      // Adorable otter clam-cracking wiggle on belly!
      const t = this.crackTimer * 18;
      p.bodyPivot.rotation.x = -0.35;
      p.bodyPivot.rotation.z = Math.sin(t) * 0.22;
      p.bodyPivot.position.y = 0.08 + Math.abs(Math.sin(t)) * 0.08;
      p.pawFL.rotation.x = -1.2 + Math.sin(t * 1.5) * 0.5;
      p.pawFR.rotation.x = -1.2 - Math.sin(t * 1.5) * 0.5;
      p.tail1.rotation.y = Math.sin(t) * 0.45;
      return;
    }

    p.bodyPivot.rotation.z = 0;

    if (this.inWater) {
      // Sleek horizontal otter swimming pose + undulating tail
      const pitchTarget = Math.max(-0.55, Math.min(0.55, -this.vel.y * 0.11));
      p.bodyPivot.rotation.x += (pitchTarget - p.bodyPivot.rotation.x) * Math.min(1, dt * 8);
      p.bodyPivot.position.y = Math.sin(this.walkCycle * 0.5) * 0.05;

      const wave = Math.sin(this.walkCycle);
      p.tail1.rotation.x = wave * 0.25;
      p.tail2.rotation.x = Math.sin(this.walkCycle - 0.8) * 0.35;
      p.tail1.rotation.y = Math.cos(this.walkCycle * 0.7) * 0.28;
      p.pawFL.rotation.x = -0.6 + wave * 0.55;
      p.pawFR.rotation.x = -0.6 - wave * 0.55;
      p.pawBL.rotation.x = 0.8 - wave * 0.5;
      p.pawBR.rotation.x = 0.8 + wave * 0.5;
      p.headGroup.rotation.x = -pitchTarget * 0.4;
    } else {
      // Cute waddle on land
      p.bodyPivot.rotation.x += (0 - p.bodyPivot.rotation.x) * Math.min(1, dt * 10);
      const amp = isMoving ? 0.65 : 0.04;
      const w = Math.sin(this.walkCycle);
      p.pawFL.rotation.x = w * amp;
      p.pawBR.rotation.x = w * amp;
      p.pawFR.rotation.x = -w * amp;
      p.pawBL.rotation.x = -w * amp;
      p.bodyPivot.position.y = isMoving ? Math.abs(w) * 0.05 : Math.sin(this.walkCycle * 0.4) * 0.015;
      p.tail1.rotation.x = -0.15;
      p.tail1.rotation.y = Math.sin(this.walkCycle * 0.8) * (isMoving ? 0.32 : 0.12);
      p.tail2.rotation.y = Math.sin(this.walkCycle * 0.8 - 0.6) * 0.24;
      p.tail2.rotation.x = 0.1;
      p.headGroup.rotation.x = Math.sin(this.walkCycle * 0.3) * 0.04;
    }

    // Paw swipe when mining / placing
    if (this.swingTimer > 0) {
      const s = Math.sin((this.swingTimer / 0.22) * Math.PI);
      p.pawFR.rotation.x = -1.4 * s;
      p.pawFR.rotation.z = -0.35 * s;
    } else {
      p.pawFR.rotation.z = 0;
    }
  }
}

export class FriendlyOtterNPC {
  constructor(scene, name, pos, palette, quotes) {
    this.name = name;
    this.pos = pos.clone();
    this.quotes = quotes;
    this.quoteIdx = 0;
    this.parts = buildVoxelOtterMesh(palette);
    this.parts.heldMesh.visible = false;
    this.mesh = this.parts.root;
    this.mesh.position.copy(pos);
    scene.add(this.mesh);
    this.time = Math.random() * 10;
  }

  update(dt, playerPos) {
    this.time += dt;
    // Gently bob and turn toward player when nearby
    const dist = this.pos.distanceTo(playerPos);
    if (dist < 10) {
      const targetYaw = Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
      let d = targetYaw - this.mesh.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.mesh.rotation.y += d * Math.min(1, dt * 4);
      // Friendly paw wave!
      this.parts.pawFR.rotation.x = -1.6 + Math.sin(this.time * 8) * 0.35;
    } else {
      this.parts.pawFR.rotation.x = 0;
    }
    this.parts.tail1.rotation.y = Math.sin(this.time * 3.5) * 0.3;
    this.parts.bodyPivot.position.y = Math.sin(this.time * 2.5) * 0.04;
    return dist;
  }

  nextQuote() {
    const q = this.quotes[this.quoteIdx % this.quotes.length];
    this.quoteIdx++;
    return `${this.name}: "${q}"`;
  }
}
