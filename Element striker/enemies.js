/**
 * enemies.js — Enemy AI, wave management, and combat.
 * Enemies patrol, spot the player, chase, and attack.
 */

class Enemy {
  constructor(scene, type, spawnPos) {
    this.scene = scene;
    this.type = type;
    const cfg = CONFIG.ENEMY_TYPES[type];

    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.speed = cfg.speed;
    this.damage = cfg.damage;
    this.score = cfg.score;
    this.attackRange = cfg.attackRange;
    this.attackRate = cfg.attackRate;
    this.size = cfg.size;
    this.color = cfg.color;

    this.alive = true;
    this.frozenTimer = 0;
    this.attackTimer = this.attackRate * Math.random(); // stagger initial attacks

    // AI state
    this.state = 'patrol'; // 'patrol' | 'chase' | 'attack'
    this.patrolTarget = spawnPos.clone();
    this.patrolTimer = 0;

    this._buildMesh(cfg, spawnPos);
    this._buildHealthBar();
  }

  // ── Build 3D mesh ────────────────────────────────────────────
  _buildMesh(cfg, pos) {
    const group = new THREE.Group();

    // Body
    let bodyGeo;
    if (this.type === 'brute') {
      bodyGeo = new THREE.BoxGeometry(1.0, 1.4, 0.8);
    } else if (this.type === 'scout') {
      bodyGeo = new THREE.ConeGeometry(0.4, 1.2, 6);
    } else {
      bodyGeo = new THREE.CapsuleGeometry ?
        new THREE.CapsuleGeometry(0.35, 0.8, 4, 8) :
        new THREE.SphereGeometry(0.45, 8, 8); // fallback for older three.js
    }

    const bodyMat = new THREE.MeshLambertMaterial({ color: cfg.color });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;

    // Head (all types)
    const headGeo = new THREE.SphereGeometry(0.28 * cfg.size, 8, 8);
    const headMat = new THREE.MeshLambertMaterial({ color: cfg.color });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 0.75;

    // Eyes (glow)
    const eyeGeo = new THREE.SphereGeometry(0.07, 6, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.1, 0.78, 0.22);
    eyeR.position.set(0.1, 0.78, 0.22);

    group.add(body, head, eyeL, eyeR);

    // Point light for ambiance
    const light = new THREE.PointLight(cfg.color, 0.8, 4);
    light.position.y = 0.5;
    group.add(light);

    group.scale.setScalar(cfg.size);
    group.position.copy(pos);
    group.position.y = 0;

    this.mesh = group;
    this.scene.add(group);
  }

  // ── Build floating health bar ─────────────────────────────────
  _buildHealthBar() {
    const barGroup = new THREE.Group();

    // Background
    const bgGeo = new THREE.PlaneGeometry(1, 0.12);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x333333, side: THREE.DoubleSide });
    const bg = new THREE.Mesh(bgGeo, bgMat);

    // Fill
    const fgGeo = new THREE.PlaneGeometry(1, 0.12);
    const fgMat = new THREE.MeshBasicMaterial({ color: 0x4CAF50, side: THREE.DoubleSide });
    this.hpBar = new THREE.Mesh(fgGeo, fgMat);
    this.hpBar.position.z = 0.001; // slightly in front

    barGroup.add(bg, this.hpBar);
    barGroup.position.y = 1.8;

    // Billboard (face camera) handled in update
    this.hpBarGroup = barGroup;
    this.mesh.add(barGroup);
  }

  // ── Update HP bar fill ────────────────────────────────────────
  _updateHPBar() {
    const pct = Math.max(0.001, Math.min(1, this.hp / this.maxHp)); // clamp: scale.x=0 is degenerate
    this.hpBar.scale.x = pct;
    this.hpBar.position.x = -(1 - pct) / 2;

    // Colour: green → yellow → red
    if (pct > 0.5) this.hpBar.material.color.setHex(0x4CAF50);
    else if (pct > 0.25) this.hpBar.material.color.setHex(0xFFC107);
    else this.hpBar.material.color.setHex(0xF44336);
  }

  // ── Take damage (returns true if killed) ────────────────────
  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    this._updateHPBar();

    // Flash red
    this.mesh.children.forEach(c => {
      if (c.material) {
        const orig = c.material.color.clone();
        c.material.color.setHex(0xffffff);
        setTimeout(() => { if (c.material) c.material.color.copy(orig); }, 80);
      }
    });

    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  // ── Freeze (ice ability) ─────────────────────────────────────
  freeze(duration) {
    this.frozenTimer = duration;
    // Tint blue
    this.mesh.children.forEach(c => {
      if (c.material && c.material.color) c.material.color.lerp(new THREE.Color(0x80DEEA), 0.6);
    });
  }

  // ── Die ──────────────────────────────────────────────────────
  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  // ── Main update ──────────────────────────────────────────────
  update(dt, playerPos, abilitySystem) {
    if (!this.alive) return false; // false = not attacking

    // Frozen?
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      // Billboard health bar
      this.hpBarGroup.lookAt(new THREE.Vector3(
        this.mesh.position.x + (playerPos.x - this.mesh.position.x),
        this.hpBarGroup.getWorldPosition(new THREE.Vector3()).y,
        this.mesh.position.z + (playerPos.z - this.mesh.position.z)
      ));
      return false;
    }

    // Also freeze if global ice special active
    if (abilitySystem && abilitySystem.iceSlowActive) {
      const slowFactor = 0.3;
      this._moveToward(playerPos, dt * slowFactor);
      return false;
    }

    const distSq = this.mesh.position.distanceToSquared(playerPos);
    const dist = Math.sqrt(distSq);
    const sightRange = 28;

    // ── State machine ──
    if (dist < this.attackRange) {
      this.state = 'attack';
    } else if (dist < sightRange) {
      this.state = 'chase';
    } else {
      this.state = 'patrol';
    }

    if (this.state === 'chase' || this.state === 'attack') {
      this._moveToward(playerPos, dt);
    } else {
      this._patrol(dt);
    }

    // Attack
    if (this.state === 'attack') {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = this.attackRate;
        // Billboard hp bar
        this.hpBarGroup.lookAt(playerPos);
        return true; // signals a hit on player
      }
    }

    // Billboard HP bar
    this.hpBarGroup.lookAt(playerPos);

    return false;
  }

  _moveToward(target, dt) {
    const dir = new THREE.Vector3(
      target.x - this.mesh.position.x,
      0,
      target.z - this.mesh.position.z
    );
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();

    this.mesh.position.addScaledVector(dir, this.speed * dt);
    this.mesh.position.y = 0;

    // Face player
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
  }

  _patrol(dt) {
    this.patrolTimer -= dt;

    const dist = this.mesh.position.distanceTo(this.patrolTarget);
    if (dist < 1.0 || this.patrolTimer <= 0) {
      // Pick new random patrol point
      const half = CONFIG.ARENA_SIZE / 2 - 5;
      this.patrolTarget.set(
        (Math.random() - 0.5) * half * 2,
        0,
        (Math.random() - 0.5) * half * 2
      );
      this.patrolTimer = 3 + Math.random() * 4;
    }

    this._moveToward(this.patrolTarget, dt * 0.5);
  }
}

// ══════════════════════════════════════════════════════════════
// Wave / spawn manager
// ══════════════════════════════════════════════════════════════
class EnemyManager {
  constructor(scene) {
    this.scene = scene;
    this.enemies = [];
    this.wave = 1;
    this.waveTimer = 0;
    this.spawning = false;
  }

  // ── Spawn a new wave ─────────────────────────────────────────
  spawnWave() {
    this.spawning = false;
    this.waveTimer = 0;

    const count = CONFIG.WAVE_BASE_ENEMIES + (this.wave - 1) * CONFIG.WAVE_SCALE;
    const arena = CONFIG.ARENA_SIZE / 2 - 6;

    for (let i = 0; i < count; i++) {
      // Choose type: higher waves get harder enemies
      let type = 'grunt';
      const r = Math.random();
      if (this.wave >= 3 && r < 0.25) type = 'brute';
      if (this.wave >= 2 && r > 0.75) type = 'scout';

      // Spawn around perimeter so they don't land on player (who starts at 0,0)
      const angle = Math.random() * Math.PI * 2;
      const rad = arena * (0.5 + Math.random() * 0.5);
      const pos = new THREE.Vector3(
        Math.cos(angle) * rad,
        0,
        Math.sin(angle) * rad
      );

      this.enemies.push(new Enemy(this.scene, type, pos));
    }

    UI.showKillFeed(`⚔ WAVE ${this.wave} — ${count} enemies!`);
    UI.updateWave(this.wave);
  }

  // ── Update all enemies ───────────────────────────────────────
  update(dt, player, abilitySystem) {
    // Next wave countdown
    if (this.enemies.length === 0) {
      if (!this.spawning) {
        this.spawning = true;
        this.waveTimer = CONFIG.WAVE_PAUSE;
        UI.showKillFeed(`✅ Wave ${this.wave} cleared!`); // wave hasn't incremented yet
        this.wave++;
      }
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.spawnWave();
      return;
    }

    // Update living enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }

      const attacked = e.update(dt, player.position, abilitySystem);
      if (attacked) {
        player.takeDamage(e.damage);
      }
    }
  }

  // ── Reset ────────────────────────────────────────────────────
  reset() {
    this.enemies.forEach(e => {
      if (e.alive) this.scene.remove(e.mesh);
    });
    this.enemies = [];
    this.wave = 1;
    this.spawning = false;
    this.waveTimer = 0;
  }
}
