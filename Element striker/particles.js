/**
 * particles.js — Lightweight CPU-driven particle system.
 * Creates visual effects for projectile impacts, abilities, etc.
 */

class ParticleSystem {
  constructor(scene) {
    this.scene  = scene;
    this.pools  = []; // array of { mesh, vel, life, maxLife, gravity }
  }

  // ── Spawn a burst of particles ──────────────────────────────
  // pos   : THREE.Vector3  origin
  // count : int
  // opts  : { color, speed, spread, size, lifetime, gravity, trail }
  burst(pos, count, opts = {}) {
    const {
      color    = 0xffffff,
      speed    = 5,
      spread   = 1,
      size     = 0.12,
      lifetime = CONFIG.PARTICLE_LIFETIME,
      gravity  = true,
    } = opts;

    for (let i = 0; i < count; i++) {
      const geo = new THREE.SphereGeometry(size * (0.5 + Math.random() * 0.5), 4, 4);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);

      // random hemisphere velocity
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * spread,
        Math.random() * spread * 0.8 + 0.5,
        (Math.random() - 0.5) * spread
      ).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6));

      this.scene.add(mesh);
      this.pools.push({ mesh, vel, life: lifetime, maxLife: lifetime, gravity });
    }
  }

  // ── Spawn a ring shockwave at ground level ──────────────────
  ring(pos, color = 0xffffff, radius = 2) {
    const geo = new THREE.RingGeometry(radius * 0.1, radius, 32);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.8, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.position.y = 0.05;
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);

    // Animate via pool with special tag
    this.pools.push({ mesh, vel: null, life: 0.6, maxLife: 0.6, gravity: false, isRing: true, maxRadius: radius });
  }

  // ── Freeze shard spray ──────────────────────────────────────
  iceShard(pos, count = 12) {
    for (let i = 0; i < count; i++) {
      const h = 0.05 + Math.random() * 0.2;
      const geo = new THREE.ConeGeometry(0.04, h, 4);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x80DEEA, transparent: true, opacity: 0.9
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);

      const angle = (Math.PI * 2 * i / count) + Math.random() * 0.4;
      const speed = 2 + Math.random() * 4;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        Math.random() * 3,
        Math.sin(angle) * speed
      );

      mesh.rotation.set(Math.random(), Math.random(), Math.random());
      this.scene.add(mesh);
      this.pools.push({ mesh, vel, life: 0.8, maxLife: 0.8, gravity: true });
    }
  }

  // ── Wind spiral ─────────────────────────────────────────────
  windSpiral(pos) {
    for (let i = 0; i < 20; i++) {
      const t = i / 20;
      const angle = t * Math.PI * 4;
      const r = t * 1.5;
      const geo = new THREE.SphereGeometry(0.06, 4, 4);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xAED581, transparent: true, opacity: 1 - t * 0.5
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        pos.x + Math.cos(angle) * r,
        pos.y + t * 0.5,
        pos.z + Math.sin(angle) * r
      );
      this.scene.add(mesh);
      const vel = new THREE.Vector3(
        Math.cos(angle + Math.PI/2) * 2,
        1 + t * 2,
        Math.sin(angle + Math.PI/2) * 2
      );
      this.pools.push({ mesh, vel, life: 0.6, maxLife: 0.6, gravity: false });
    }
  }

  // ── Earth impact debris ─────────────────────────────────────
  earthDebris(pos) {
    for (let i = 0; i < 15; i++) {
      const s = 0.08 + Math.random() * 0.15;
      const geo = new THREE.BoxGeometry(s, s, s);
      const mat = new THREE.MeshLambertMaterial({ color: 0x8B6914 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        Math.random() * 6 + 1,
        (Math.random() - 0.5) * 8
      );
      this.scene.add(mesh);
      this.pools.push({ mesh, vel, life: 1.2, maxLife: 1.2, gravity: true,
        angVel: new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).multiplyScalar(5) });
    }
  }

  // ── Water splash ────────────────────────────────────────────
  waterSplash(pos) {
    // Droplets
    this.burst(pos, 18, { color: 0x42A5F5, speed: 6, spread: 1.2, size: 0.09, lifetime: 0.9 });
    // Ring
    this.ring(pos, 0x42A5F5, 1.5);
  }

  // ── Update all particles ─────────────────────────────────────
  update(dt) {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i];
      p.life -= dt;

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.pools.splice(i, 1);
        continue;
      }

      const t = p.life / p.maxLife; // 1→0 as it dies

      if (p.isRing) {
        // Expand ring outward
        const scale = 1 + (1 - t) * 3;
        p.mesh.scale.setScalar(scale);
        p.mesh.material.opacity = t * 0.7;
        continue;
      }

      // Move
      if (p.vel) {
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.gravity) p.vel.y -= CONFIG.GRAVITY * 0.4 * dt;
        if (p.angVel) p.mesh.rotation.addScaledVector(p.angVel, dt);
      }

      // Fade out
      p.mesh.material.opacity = t;
      // Shrink
      p.mesh.scale.setScalar(t * 0.8 + 0.2);
    }
  }

  // ── Cleanup ──────────────────────────────────────────────────
  dispose() {
    this.pools.forEach(p => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    });
    this.pools = [];
  }
}
