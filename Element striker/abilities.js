/**
 * abilities.js — Elemental ability system.
 * Handles projectile creation, movement, hit detection,
 * and special ability logic for all 4 elements.
 */

class AbilitySystem {
  constructor(scene, camera, particles) {
    this.scene = scene;
    this.camera = camera;
    this.particles = particles;

    this.currentElement = 'earth'; // active element name
    this.projectiles = [];       // active projectile objects

    // Cooldown timers (seconds remaining)
    this.fireCooldown = 0;
    this.specialCooldown = 0;

    // Stone wall mesh (Earth special)
    this.stoneWall = null;
    this.stoneWallTimer = 0;

    // Ice slow effect active flag
    this.iceSlowActive = false;
    this.iceSlowTimer = 0;

    // Wind dash state
    this.dashActive = false;
    this.dashTimer = 0;
    this.dashVelocity = new THREE.Vector3();
  }

  // ── Switch active element (1-4) ─────────────────────────────
  switchElement(index) {
    this.currentElement = ELEMENT_NAMES[index];
    UI.updateElement(this.currentElement, index);
  }

  // ── Fire primary projectile ──────────────────────────────────
  firePrimary() {
    if (this.fireCooldown > 0) return;

    const el = this.currentElement;
    const col = ELEMENT_COLORS[el];
    const spd = CONFIG.PROJECTILE_SPEED[el];
    const dmg = CONFIG.PROJECTILE_DAMAGE[el];

    this.fireCooldown = CONFIG.FIRE_RATE[el];

    // Build direction from camera
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);

    // Create projectile mesh — shape varies by element
    let mesh;
    if (el === 'earth') {
      const geo = new THREE.DodecahedronGeometry(0.18);
      const mat = new THREE.MeshLambertMaterial({ color: col.primary });
      mesh = new THREE.Mesh(geo, mat);
    } else if (el === 'water') {
      const geo = new THREE.SphereGeometry(0.15, 8, 8);
      const mat = new THREE.MeshLambertMaterial({ color: col.primary, transparent: true, opacity: 0.85 });
      mesh = new THREE.Mesh(geo, mat);
    } else if (el === 'ice') {
      const geo = new THREE.OctahedronGeometry(0.16);
      const mat = new THREE.MeshLambertMaterial({ color: col.primary, transparent: true, opacity: 0.9 });
      mesh = new THREE.Mesh(geo, mat);
    } else { // wind
      const geo = new THREE.TorusGeometry(0.1, 0.04, 6, 12);
      const mat = new THREE.MeshLambertMaterial({ color: col.primary, transparent: true, opacity: 0.8 });
      mesh = new THREE.Mesh(geo, mat);
    }

    // Start slightly in front of camera
    const startPos = this.camera.position.clone().addScaledVector(dir, 0.8);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    // Add a point light for glow effect
    const light = new THREE.PointLight(col.primary, 1.5, 4);
    mesh.add(light);

    this.projectiles.push({
      mesh,
      vel: dir.clone().multiplyScalar(spd),
      element: el,
      damage: dmg,
      age: 0,
      maxAge: 3,
      splashRadius: el === 'water' ? 2.5 : 0,
    });
  }

  // ── Activate special ability ─────────────────────────────────
  fireSpecial(player) {
    if (this.specialCooldown > 0) return;

    const el = this.currentElement;
    this.specialCooldown = CONFIG.SPECIAL_COOLDOWN[el];

    if (el === 'earth') this._specialEarth(player);
    if (el === 'water') this._specialWater(player);
    if (el === 'ice') this._specialIce();
    if (el === 'wind') this._specialWind(player);
  }

  // ── Earth special: create a stone wall shield ────────────────
  _specialEarth(player) {
    // Remove old wall
    if (this.stoneWall) {
      this.scene.remove(this.stoneWall);
      this.stoneWall = null;
    }

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    const geo = new THREE.BoxGeometry(4, 3, 0.5);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8B6914 });
    const wall = new THREE.Mesh(geo, mat);

    // Place wall 3 units in front of player
    wall.position.copy(player.position).addScaledVector(dir, 3);
    wall.position.y = 1.5;

    // Rotate wall to face player
    wall.lookAt(player.position.x, 1.5, player.position.z);

    this.scene.add(wall);
    this.stoneWall = wall;
    this.stoneWallTimer = 5; // lasts 5 seconds

    // Visual burst
    this.particles.earthDebris(wall.position);
    UI.showKillFeed('🌍 Stone Wall erected!');
  }

  // ── Water special: heal player ───────────────────────────────
  _specialWater(player) {
    const heal = 30;
    player.heal(heal);
    this.particles.burst(player.position.clone().setY(1), 30, {
      color: 0x42A5F5, speed: 3, spread: 1.5, size: 0.1, lifetime: 1.2
    });
    this.particles.ring(player.position.clone().setY(0), 0x42A5F5, 3);
    UI.showKillFeed('🌊 Healing Waters! +' + heal + ' HP');
  }

  // ── Ice special: freeze all enemies briefly ──────────────────
  _specialIce() {
    this.iceSlowActive = true;
    this.iceSlowTimer = 4; // freeze lasts 4s

    // Signal to enemy manager (read via this.iceSlowActive)
    const pos = this.camera.position.clone();
    this.particles.ring(pos.clone().setY(0), 0x80DEEA, 8);
    this.particles.iceShard(pos.clone().setY(0.5));
    UI.showKillFeed('❄️ Blizzard — enemies frozen!');
  }

  // ── Wind special: dash forward ───────────────────────────────
  _specialWind(player) {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    this.dashActive = true;
    this.dashTimer = 0.25;
    this.dashVelocity.copy(dir).multiplyScalar(30);

    this.particles.windSpiral(player.position.clone().setY(0.5));
    UI.showKillFeed('🌪️ Wind Dash!');
  }

  // ── Update all projectiles ───────────────────────────────────
  update(dt, enemies, player) {
    // Cooldowns
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;
    if (this.iceSlowTimer > 0) this.iceSlowTimer -= dt;
    if (this.iceSlowTimer <= 0) this.iceSlowActive = false; // separate check — always fires when timer expires

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.dashActive = false;
        this.dashVelocity.set(0, 0, 0);
      }
    }

    // Stone wall timer
    if (this.stoneWall && this.stoneWallTimer > 0) {
      this.stoneWallTimer -= dt;
      if (this.stoneWallTimer <= 0) {
        this.scene.remove(this.stoneWall);
        this.stoneWall = null;
      }
    }

    // Projectile update
    const arena = CONFIG.ARENA_SIZE / 2;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;

      // Move
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 3;
      p.mesh.rotation.y += dt * 5;

      // Expire or out-of-bounds
      const pos = p.mesh.position;
      if (p.age > p.maxAge ||
        Math.abs(pos.x) > arena || Math.abs(pos.z) > arena || pos.y < 0) {
        this._destroyProjectile(i, null);
        continue;
      }

      // Enemy hit detection
      let hit = false;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (!e.mesh) continue;

        const dist = p.mesh.position.distanceTo(e.mesh.position);
        const hitRadius = e.size + 0.4;

        if (dist < hitRadius) {
          // Direct damage
          const killed = e.takeDamage(p.damage);

          // Splash damage (water)
          if (p.splashRadius > 0) {
            enemies.forEach(other => {
              if (other !== e && other.alive && other.mesh) {
                const sd = p.mesh.position.distanceTo(other.mesh.position);
                if (sd < p.splashRadius) {
                  other.takeDamage(p.damage * 0.5 * (1 - sd / p.splashRadius));
                }
              }
            });
            this.particles.waterSplash(p.mesh.position.clone());
          }

          // Ice freeze
          if (p.element === 'ice') {
            e.freeze(3);
            this.particles.iceShard(p.mesh.position.clone());
          }

          // Earth debris
          if (p.element === 'earth') {
            this.particles.earthDebris(p.mesh.position.clone());
            this.particles.ring(p.mesh.position.clone().setY(0), 0xC4A44A, 1.5);
          }

          // Wind burst
          if (p.element === 'wind') {
            this.particles.burst(p.mesh.position.clone(), 10, {
              color: 0xAED581, speed: 4, spread: 1, size: 0.08, lifetime: 0.5, gravity: false
            });
          }
          // (water splash already fired in the splash-damage block above)

          this._destroyProjectile(i, killed);
          hit = true;
          break;
        }
      }
    }

    // Update UI cooldown indicators
    UI.updateCooldowns(this);
  }

  // ── Destroy a projectile and clean up ───────────────────────
  _destroyProjectile(index, killed) {
    const p = this.projectiles[index];
    this.scene.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mesh.material.dispose();
    this.projectiles.splice(index, 1);
  }

  // ── Helpers ──────────────────────────────────────────────────
  getSpecialProgress() {
    // returns 0-1, 1 = ready
    const max = CONFIG.SPECIAL_COOLDOWN[this.currentElement];
    return Math.max(0, 1 - this.specialCooldown / max);
  }

  dispose() {
    this.projectiles.forEach(p => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    });
    this.projectiles = [];
    if (this.stoneWall) this.scene.remove(this.stoneWall);
  }
}
