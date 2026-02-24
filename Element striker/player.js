/**
 * player.js — First-person player controller.
 * Handles WASD movement, mouse look, gravity, health, and pointer lock.
 */

class Player {
  constructor(camera) {
    this.camera = camera;
    this.position = camera.position; // alias for convenience

    // Physics
    this.velocity = new THREE.Vector3();
    this.onGround = false;

    // Mouse look state
    this.yaw = 0; // horizontal rotation (radians)
    this.pitch = 0; // vertical rotation (clamped)

    // Health
    this.hp = CONFIG.PLAYER_MAX_HP;
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.alive = true;
    this.invTimer = 0; // invincibility frames after being hit

    // Input state
    this.keys = {
      forward: false, back: false,
      left: false, right: false,
      sprint: false,
    };

    // Track AABB collision boxes for the map
    this.colliders = []; // populated by map.js

    this._bindEvents();
  }

  // ── Bind keyboard + mouse ────────────────────────────────────
  _bindEvents() {
    document.addEventListener('keydown', e => this._onKey(e, true));
    document.addEventListener('keyup', e => this._onKey(e, false));
    document.addEventListener('mousemove', e => this._onMouse(e));
  }

  _onKey(e, down) {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp': this.keys.forward = down; break;
      case 'KeyS': case 'ArrowDown': this.keys.back = down; break;
      case 'KeyA': case 'ArrowLeft': this.keys.left = down; break;
      case 'KeyD': case 'ArrowRight': this.keys.right = down; break;
      case 'ShiftLeft': case 'ShiftRight': this.keys.sprint = down; break;
    }
  }

  _onMouse(e) {
    // Only rotate when pointer is locked (use global flag for reliability)
    if (typeof isPointerLocked !== 'undefined' ? !isPointerLocked
      : document.pointerLockElement !== document.getElementById('game-canvas')) return;

    const sens = CONFIG.MOUSE_SENSITIVITY;
    this.yaw -= e.movementX * sens;
    this.pitch -= e.movementY * sens;
    // Clamp pitch so you can't look fully upside-down
    this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch));
  }

  // ── Apply camera orientation from yaw/pitch ──────────────────
  _applyRotation() {
    // Create euler from our yaw/pitch (yaw = Y-axis, pitch = X-axis)
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  // ── Main update ──────────────────────────────────────────────
  update(dt, abilities) {
    if (!this.alive) return;

    // Invincibility countdown
    if (this.invTimer > 0) this.invTimer -= dt;

    this._applyRotation();

    // ── Build movement direction from keys ──
    const moveDir = new THREE.Vector3();

    if (this.keys.forward) moveDir.z -= 1;
    if (this.keys.back) moveDir.z += 1;
    if (this.keys.left) moveDir.x -= 1;
    if (this.keys.right) moveDir.x += 1;

    if (moveDir.lengthSq() > 0) moveDir.normalize();

    // Transform movement to world space using yaw rotation matrix.
    // R_y(yaw) applied to local (moveDir.x, moveDir.z):
    //   worldX =  localX·cos + localZ·sin
    //   worldZ = -localX·sin + localZ·cos
    const angle = this.yaw;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const worldX = moveDir.x * cos + moveDir.z * sin;
    const worldZ = -moveDir.x * sin + moveDir.z * cos;

    let speed = CONFIG.PLAYER_SPEED;
    if (this.keys.sprint) speed *= CONFIG.PLAYER_SPRINT_MULT;

    // Wind dash overrides movement
    if (abilities && abilities.dashActive) {
      this.velocity.x = abilities.dashVelocity.x;
      this.velocity.z = abilities.dashVelocity.z;
    } else {
      this.velocity.x = worldX * speed;
      this.velocity.z = worldZ * speed;
    }

    // Gravity
    if (!this.onGround) {
      this.velocity.y -= CONFIG.GRAVITY * dt;
    }

    // Move and collide
    this._moveAndCollide(dt);

    // Clamp inside arena
    const half = CONFIG.ARENA_SIZE / 2 - 0.8;
    this.position.x = Math.max(-half, Math.min(half, this.position.x));
    this.position.z = Math.max(-half, Math.min(half, this.position.z));

    // Update UI
    UI.updateHealth(this.hp, this.maxHp);
  }

  // ── Simple AABB collision movement ──────────────────────────
  _moveAndCollide(dt) {
    // Move X
    this.position.x += this.velocity.x * dt;
    this._resolveCollisions('x');

    // Move Y
    this.position.y += this.velocity.y * dt;
    this._resolveCollisions('y');

    // Ground check
    if (this.position.y <= CONFIG.PLAYER_HEIGHT) {
      this.position.y = CONFIG.PLAYER_HEIGHT;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // Move Z
    this.position.z += this.velocity.z * dt;
    this._resolveCollisions('z');
  }

  _resolveCollisions(axis) {
    const r = 0.4; // player radius
    const h = CONFIG.PLAYER_HEIGHT;

    for (const box of this.colliders) {
      // Expand box by player radius
      const minX = box.min.x - r, maxX = box.max.x + r;
      const minY = box.min.y, maxY = box.max.y + h;
      const minZ = box.min.z - r, maxZ = box.max.z + r;

      const px = this.position.x, py = this.position.y - h * 0.5, pz = this.position.z;

      if (px > minX && px < maxX && py > box.min.y && py < box.max.y && pz > minZ && pz < maxZ) {
        if (axis === 'x') {
          if (this.velocity.x > 0) this.position.x = box.min.x - r;
          else this.position.x = box.max.x + r;
          this.velocity.x = 0;
        }
        if (axis === 'z') {
          if (this.velocity.z > 0) this.position.z = box.min.z - r;
          else this.position.z = box.max.z + r;
          this.velocity.z = 0;
        }
        if (axis === 'y') {
          if (this.velocity.y < 0) { this.position.y = box.max.y + h; this.onGround = true; }
          else { this.position.y = box.min.y - 0.1; }
          this.velocity.y = 0;
        }
      }
    }
  }

  // ── Take damage ──────────────────────────────────────────────
  takeDamage(amount) {
    if (this.invTimer > 0 || !this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.invTimer = 0.4; // brief invincibility
    UI.flashHit();
    UI.updateHealth(this.hp, this.maxHp);

    if (this.hp <= 0) {
      this.alive = false;
    }
  }

  // ── Heal ────────────────────────────────────────────────────
  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    UI.updateHealth(this.hp, this.maxHp);
  }

  // ── Respawn / reset ──────────────────────────────────────────
  reset() {
    this.position.set(0, CONFIG.PLAYER_HEIGHT, 0);
    this.velocity.set(0, 0, 0);
    this.hp = this.maxHp;
    this.alive = true;
    this.yaw = 0;
    this.pitch = 0;
    this.invTimer = 0;
  }
}
