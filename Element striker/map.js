/**
 * map.js — ELEMENTAL STRIKER arena (redesigned).
 *
 * Features:
 *  • Multi-level central platform with solid ramps
 *  • Four elemental towers (Earth / Water / Ice / Wind) in corners
 *  • Ruined archways for tactical cover
 *  • Decorative energy trenches (glowing floor strips)
 *  • Animated central obelisk with rotating rings
 *  • 12 themed point lights for rich atmosphere
 *  • Dense star field + nebula fog
 *  • Full AABB collider registration for every walkable surface
 */

class GameMap {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // THREE.Box3 objects
    this._animatedMeshes = []; // { mesh, rotAxis, speed }
    this._build();
  }

  // ── Build entire arena ───────────────────────────────────────
  _build() {
    this._buildSky();
    this._buildFloor();
    this._buildWalls();
    this._buildEnergyTrenches();
    this._buildCentralPlatform();
    this._buildElementalTowers();
    this._buildArchways();
    this._buildCoverBunkers();
    this._buildObelisk();
    this._buildLights();
  }

  // ═══════════════════════════════════════════════════════════
  // Helper: add a solid box to scene + register AABB collider
  // ═══════════════════════════════════════════════════════════
  _addBox(px, py, pz, sx, sy, sz, color, opts = {}) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mat = new THREE.MeshLambertMaterial({ color, ...opts });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py + sy / 2, pz);
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Glow rim cap
    if (!opts.noRim) {
      const rimCol = opts.rimColor || 0x445566;
      const rimGeo = new THREE.BoxGeometry(sx + 0.08, 0.04, sz + 0.08);
      const rimMat = new THREE.MeshBasicMaterial({ color: rimCol, transparent: true, opacity: 0.55 });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = sy / 2 + 0.02;
      mesh.add(rim);
    }

    mesh.updateMatrixWorld(true);
    this.colliders.push(new THREE.Box3().setFromObject(mesh));
    return mesh;
  }

  // Helper: decorative (non-collidable) box
  _addDeco(px, py, pz, sx, sy, sz, color, opts = {}) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mat = new THREE.MeshLambertMaterial({ color, ...opts });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  // ── Sky ──────────────────────────────────────────────────────
  _buildSky() {
    this.scene.background = new THREE.Color(0x04040f);
    this.scene.fog = new THREE.FogExp2(0x06060f, 0.018);

    // Dense star field — two layers for depth
    for (const [count, yMin, spread, sz, op] of [
      [1200, 18, 340, 0.22, 0.9],
      [400, 60, 200, 0.45, 0.6],
    ]) {
      const geo = new THREE.BufferGeometry();
      const pos = [];
      for (let i = 0; i < count; i++) {
        pos.push(
          (Math.random() - 0.5) * spread,
          yMin + Math.random() * 80,
          (Math.random() - 0.5) * spread
        );
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: 0xffffff, size: sz, transparent: true, opacity: op });
      this.scene.add(new THREE.Points(geo, mat));
    }

    // Faint nebula tint — large billboard plane far overhead
    const nebGeo = new THREE.PlaneGeometry(300, 300);
    const nebMat = new THREE.MeshBasicMaterial({
      color: 0x1a0a3a, transparent: true, opacity: 0.18, side: THREE.DoubleSide
    });
    const neb = new THREE.Mesh(nebGeo, nebMat);
    neb.rotation.x = -Math.PI / 2;
    neb.position.y = 120;
    this.scene.add(neb);
  }

  // ── Floor ─────────────────────────────────────────────────────
  _buildFloor() {
    const size = CONFIG.ARENA_SIZE;

    // Base dark floor
    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0x0d0d1a });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Hex-ish grid — two GridHelpers at slight offsets for a denser pattern
    const g1 = new THREE.GridHelper(size, 24, 0x1a1a44, 0x111133);
    g1.position.y = 0.005;
    this.scene.add(g1);

    // Subtle secondary grid rotated 30°
    const g2 = new THREE.GridHelper(size, 12, 0x0a0a30, 0x0a0a28);
    g2.position.y = 0.008;
    g2.rotation.y = Math.PI / 6;
    this.scene.add(g2);

    // Floor tile quadrants with slight colour variation
    const tiles = [
      { x: 14, z: 14, col: 0x0e1020 },
      { x: -14, z: 14, col: 0x0e1018 },
      { x: 14, z: -14, col: 0x0e1018 },
      { x: -14, z: -14, col: 0x0e1020 },
    ];
    tiles.forEach(t => {
      const tGeo = new THREE.PlaneGeometry(26, 26);
      const tMat = new THREE.MeshLambertMaterial({ color: t.col });
      const tMesh = new THREE.Mesh(tGeo, tMat);
      tMesh.rotation.x = -Math.PI / 2;
      tMesh.position.set(t.x, 0.002, t.z);
      this.scene.add(tMesh);
    });
  }

  // ── Perimeter walls ───────────────────────────────────────────
  _buildWalls() {
    const s = CONFIG.ARENA_SIZE;
    const h = CONFIG.WALL_HEIGHT;
    const t = 1.2;

    const wallDefs = [
      { pos: [0, 0, -s / 2], size: [s + t, h, t] }, // North
      { pos: [0, 0, s / 2], size: [s + t, h, t] }, // South
      { pos: [-s / 2, 0, 0], size: [t, h, s + t] }, // West
      { pos: [s / 2, 0, 0], size: [t, h, s + t] }, // East
    ];

    wallDefs.forEach(def => {
      const geo = new THREE.BoxGeometry(...def.size);
      const mat = new THREE.MeshLambertMaterial({ color: 0x080812 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(def.pos[0], h / 2, def.pos[2]);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Glowing cyan top-edge strip
      const eGeo = new THREE.BoxGeometry(def.size[0] + 0.1, 0.1, def.size[2] + 0.1);
      const eMat = new THREE.MeshBasicMaterial({ color: 0x64FFDA, transparent: true, opacity: 0.35 });
      const edge = new THREE.Mesh(eGeo, eMat);
      edge.position.set(def.pos[0], h, def.pos[2]);
      this.scene.add(edge);

      // Wall panel lines (decorative vertical groove strips)
      for (let i = -2; i <= 2; i++) {
        const pGeo = new THREE.BoxGeometry(0.06, h * 0.85, def.size[2] + 0.05);
        const pMat = new THREE.MeshBasicMaterial({ color: 0x1a2244, transparent: true, opacity: 0.6 });
        const panel = new THREE.Mesh(pGeo, pMat);
        panel.position.set(
          def.pos[0] + i * (def.size[0] / 5),
          h / 2,
          def.pos[2]
        );
        this.scene.add(panel);
      }

      mesh.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(mesh));
    });
  }

  // ── Energy trenches — glowing cross channels on the floor ─────
  _buildEnergyTrenches() {
    // Sunken glowing strips — purely decorative (flush with floor)
    const trenchDefs = [
      // Cross channels
      { x: 0, z: 0, w: CONFIG.ARENA_SIZE - 4, d: 1.4, axis: 'x' },
      { x: 0, z: 0, w: CONFIG.ARENA_SIZE - 4, d: 1.4, axis: 'z' },
      // Diagonal accent strips
      { x: 13, z: 13, w: 14, d: 0.7, axis: 'x', rot: Math.PI / 4 },
      { x: -13, z: 13, w: 14, d: 0.7, axis: 'x', rot: -Math.PI / 4 },
      { x: 13, z: -13, w: 14, d: 0.7, axis: 'x', rot: -Math.PI / 4 },
      { x: -13, z: -13, w: 14, d: 0.7, axis: 'x', rot: Math.PI / 4 },
    ];

    const trenchColors = [0x0044ff, 0x00aaff, 0x4400ff, 0x00ffcc, 0x0033cc, 0x002299];

    trenchDefs.forEach((td, i) => {
      const w = td.axis === 'x' ? td.w : td.d;
      const d = td.axis === 'x' ? td.d : td.w;
      const geo = new THREE.PlaneGeometry(w, d);
      const mat = new THREE.MeshBasicMaterial({
        color: trenchColors[i % trenchColors.length],
        transparent: true, opacity: 0.35
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(td.x, 0.012, td.z);
      if (td.rot) mesh.rotation.z = td.rot;
      this.scene.add(mesh);

      // Slightly brighter inner glow line
      const igGeo = new THREE.PlaneGeometry(w, d * 0.3);
      const igMat = new THREE.MeshBasicMaterial({
        color: 0xaaddff, transparent: true, opacity: 0.5
      });
      const ig = new THREE.Mesh(igGeo, igMat);
      ig.rotation.x = -Math.PI / 2;
      ig.position.set(td.x, 0.014, td.z);
      if (td.rot) ig.rotation.z = td.rot;
      this.scene.add(ig);
    });
  }

  // ── Central raised platform with ramps ───────────────────────
  _buildCentralPlatform() {
    // Platform — level 1 (low ring)
    this._addBox(0, 0, 0, 12, 0.5, 12, 0x1c1c30, { rimColor: 0x4466ff });

    // Level 2 — inner raised dais
    this._addBox(0, 0.5, 0, 6.5, 0.8, 6.5, 0x202038, { rimColor: 0x6688ff });

    // Level 3 — top pedestal
    this._addBox(0, 1.3, 0, 3, 0.6, 3, 0x28284a, { rimColor: 0x88aaff });

    // Ramps: 4 cardinal directions from ground to level 1
    const rampDefs = [
      { x: 0, z: 7.2, ry: 0 },
      { x: 0, z: -7.2, ry: Math.PI },
      { x: 7.2, z: 0, ry: -Math.PI / 2 },
      { x: -7.2, z: 0, ry: Math.PI / 2 },
    ];

    rampDefs.forEach(rd => {
      const geo = new THREE.BoxGeometry(3.5, 0.12, 3);
      const mat = new THREE.MeshLambertMaterial({ color: 0x181828 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(rd.x, 0.28, rd.z);
      mesh.rotation.y = rd.ry;
      // pitch the ramp ~9°
      mesh.rotation.x = rd.ry === 0 || rd.ry === Math.PI
        ? (rd.ry === 0 ? -0.17 : 0.17)
        : 0;
      mesh.rotation.z = rd.ry === -Math.PI / 2
        ? -0.17
        : rd.ry === Math.PI / 2 ? 0.17 : 0;

      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Glow strip along ramp edge
      const rgGeo = new THREE.BoxGeometry(3.5, 0.04, 0.08);
      const rgMat = new THREE.MeshBasicMaterial({ color: 0x4466ff, transparent: true, opacity: 0.7 });
      [-1.45, 1.45].forEach(off => {
        const rg = new THREE.Mesh(rgGeo, rgMat);
        rg.position.z = off;
        mesh.add(rg);
      });

      mesh.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(mesh));
    });

    // Corner accent pillars around level-1 platform
    const cornerPositions = [
      [5.5, 5.5], [-5.5, 5.5],
      [5.5, -5.5], [-5.5, -5.5],
    ];
    cornerPositions.forEach(([cx, cz]) => {
      this._addBox(cx, 0.5, cz, 0.5, 1.8, 0.5, 0x2a2a50, { rimColor: 0x6666ff });
      // Glowing cap orb
      const orbGeo = new THREE.SphereGeometry(0.22, 8, 8);
      const orbMat = new THREE.MeshBasicMaterial({ color: 0x4466ff, transparent: true, opacity: 0.85 });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(cx, 2.5, cz);
      this.scene.add(orb);
    });
  }

  // ── Four elemental towers — one per corner ───────────────────
  _buildElementalTowers() {
    const towers = [
      {
        x: 22, z: 22, label: 'earth',
        baseCol: 0x3d2800, midCol: 0x4a3300, topCol: 0xC4A44A,
        lightCol: 0xC4A44A, rimCol: 0xC4A44A,
        shape: 'square',
      },
      {
        x: -22, z: 22, label: 'water',
        baseCol: 0x001833, midCol: 0x002244, topCol: 0x42A5F5,
        lightCol: 0x42A5F5, rimCol: 0x42A5F5,
        shape: 'square',
      },
      {
        x: 22, z: -22, label: 'wind',
        baseCol: 0x1a2a00, midCol: 0x223300, topCol: 0xAED581,
        lightCol: 0xAED581, rimCol: 0xAED581,
        shape: 'square',
      },
      {
        x: -22, z: -22, label: 'ice',
        baseCol: 0x001a22, midCol: 0x002233, topCol: 0x80DEEA,
        lightCol: 0x80DEEA, rimCol: 0x80DEEA,
        shape: 'square',
      },
    ];

    towers.forEach(t => {
      // Tower base — wide and low
      this._addBox(t.x, 0, t.z, 5, 1.5, 5, t.baseCol, { rimColor: t.rimCol });

      // Tower mid — narrower
      this._addBox(t.x, 1.5, t.z, 3.5, 2.5, 3.5, t.midCol, { rimColor: t.rimCol });

      // Tower top — narrow spire section
      this._addBox(t.x, 4, t.z, 2, 2, 2, t.topCol, { rimColor: t.rimCol });

      // Spire tip octahedron
      const spireGeo = new THREE.OctahedronGeometry(0.7, 0);
      const spireMat = new THREE.MeshBasicMaterial({ color: t.lightCol, transparent: true, opacity: 0.92 });
      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.position.set(t.x, 6.8, t.z);
      this.scene.add(spire);
      this._animatedMeshes.push({ mesh: spire, rotAxis: 'y', speed: 0.6 + Math.random() * 0.4 });

      // Point light emanating from spire
      const tLight = new THREE.PointLight(t.lightCol, 2.0, 18);
      tLight.position.set(t.x, 7, t.z);
      this.scene.add(tLight);

      // Step platforms around tower (tactical cover)
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
        this._addBox(
          t.x + dx * 3.8, 0, t.z + dz * 3.8,
          2.5, 0.7, 2.5, t.baseCol,
          { rimColor: t.rimCol, noRim: false }
        );
      });

      // Decorative buttresses on the corners
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dz]) => {
        const bGeo = new THREE.BoxGeometry(0.5, 5, 0.5);
        const bMat = new THREE.MeshLambertMaterial({ color: t.midCol });
        const b = new THREE.Mesh(bGeo, bMat);
        b.position.set(t.x + dx * 2.2, 2.5, t.z + dz * 2.2);
        this.scene.add(b);
      });
    });
  }

  // ── Ruined archways — tactical cover mid-lanes ───────────────
  _buildArchways() {
    //  Each archway = two pillars + a crossbar overhead
    const arches = [
      { x: 0, z: 14, ry: 0 },
      { x: 0, z: -14, ry: 0 },
      { x: 14, z: 0, ry: Math.PI / 2 },
      { x: -14, z: 0, ry: Math.PI / 2 },
    ];

    arches.forEach(a => {
      const col = 0x1a1a2e;
      const rimC = 0x3344aa;

      // Left pillar
      this._addBox(a.x - 2.2 * Math.cos(a.ry), 0, a.z - 2.2 * Math.sin(a.ry), 1, 4, 1, col, { rimColor: rimC });
      // Right pillar
      this._addBox(a.x + 2.2 * Math.cos(a.ry), 0, a.z + 2.2 * Math.sin(a.ry), 1, 4, 1, col, { rimColor: rimC });

      // Crossbar
      const cbGeo = new THREE.BoxGeometry(5.5, 0.8, 0.9);
      const cbMat = new THREE.MeshLambertMaterial({ color: 0x222244 });
      const cb = new THREE.Mesh(cbGeo, cbMat);
      cb.position.set(a.x, 4.4, a.z);
      cb.rotation.y = a.ry;
      cb.castShadow = true;
      this.scene.add(cb);

      cb.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(cb));

      // Glowing arch rune strip along crossbar
      const rgGeo = new THREE.BoxGeometry(5.4, 0.1, 0.15);
      const rgMat = new THREE.MeshBasicMaterial({ color: 0x4466dd, transparent: true, opacity: 0.6 });
      const rg = new THREE.Mesh(rgGeo, rgMat);
      rg.position.set(a.x, 4.0, a.z);
      rg.rotation.y = a.ry;
      this.scene.add(rg);
    });
  }

  // ── Cover bunkers — asymmetric low walls for combat cover ────
  _buildCoverBunkers() {
    const bunkers = [
      // Mid-field L-shaped cover sets
      { x: 9, z: 5, w: 4, h: 1.4, d: 0.7, ry: 0 },
      { x: 9, z: 7, w: 0.7, h: 1.4, d: 2.5, ry: 0 },

      { x: -9, z: 5, w: 4, h: 1.4, d: 0.7, ry: 0 },
      { x: -9, z: 7, w: 0.7, h: 1.4, d: 2.5, ry: 0 },

      { x: 9, z: -5, w: 4, h: 1.4, d: 0.7, ry: 0 },
      { x: 9, z: -7, w: 0.7, h: 1.4, d: 2.5, ry: 0 },

      { x: -9, z: -5, w: 4, h: 1.4, d: 0.7, ry: 0 },
      { x: -9, z: -7, w: 0.7, h: 1.4, d: 2.5, ry: 0 },

      // Diagonal shard barriers near corners
      { x: 16, z: 8, w: 5, h: 1.8, d: 0.8, ry: 0.4 },
      { x: -16, z: 8, w: 5, h: 1.8, d: 0.8, ry: -0.4 },
      { x: 16, z: -8, w: 5, h: 1.8, d: 0.8, ry: -0.4 },
      { x: -16, z: -8, w: 5, h: 1.8, d: 0.8, ry: 0.4 },

      // Stacked crate clusters
      { x: 3, z: 9, w: 1.4, h: 1.2, d: 1.4, ry: 0 },
      { x: 5, z: 9, w: 1.4, h: 0.8, d: 1.4, ry: 0 },
      { x: -3, z: 9, w: 1.4, h: 1.2, d: 1.4, ry: 0 },
      { x: -5, z: 9, w: 1.4, h: 0.8, d: 1.4, ry: 0 },
      { x: 3, z: -9, w: 1.4, h: 1.2, d: 1.4, ry: 0 },
      { x: 5, z: -9, w: 1.4, h: 0.8, d: 1.4, ry: 0 },
      { x: -3, z: -9, w: 1.4, h: 1.2, d: 1.4, ry: 0 },
      { x: -5, z: -9, w: 1.4, h: 0.8, d: 1.4, ry: 0 },
    ];

    const crateColors = [0x2a1e10, 0x1e2a10, 0x101e2a, 0x1e1020];

    bunkers.forEach((b, i) => {
      const col = crateColors[i % crateColors.length];
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      const mat = new THREE.MeshLambertMaterial({ color: col });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.rotation.y = b.ry || 0;
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Worn edge highlight
      const eGeo = new THREE.BoxGeometry(b.w + 0.05, 0.04, b.d + 0.05);
      const eMat = new THREE.MeshBasicMaterial({ color: 0x334455, transparent: true, opacity: 0.5 });
      const edge = new THREE.Mesh(eGeo, eMat);
      edge.position.y = b.h / 2 + 0.02;
      mesh.add(edge);

      mesh.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(mesh));
    });
  }

  // ── Central obelisk with animated rings ──────────────────────
  _buildObelisk() {
    // Main obelisk shaft
    const shaftGeo = new THREE.BoxGeometry(1.2, 8, 1.2);
    const shaftMat = new THREE.MeshLambertMaterial({ color: 0x111128 });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(0, 4 + 1.9, 0); // raised above the top dais
    shaft.castShadow = true;
    this.scene.add(shaft);

    // Pyramid tip
    const tipGeo = new THREE.ConeGeometry(0.75, 1.8, 4);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xaaeeff, transparent: true, opacity: 0.8 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(0, 9.8 + 1.9, 0);
    this.scene.add(tip);
    this._animatedMeshes.push({ mesh: tip, rotAxis: 'y', speed: 0.3 });

    // Etched rune panels on shaft faces (emissive-ish stripes)
    [-1, 1].forEach(side => {
      for (let j = 0; j < 4; j++) {
        const rGeo = new THREE.PlaneGeometry(0.5, 0.6);
        const rMat = new THREE.MeshBasicMaterial({
          color: [0x4466ff, 0x44ffcc, 0xff4466, 0xffcc44][j],
          transparent: true, opacity: 0.7, side: THREE.DoubleSide
        });
        const r = new THREE.Mesh(rGeo, rMat);
        r.position.set(side * 0.61, 2 + j * 1.5 + 1.9, 0);
        r.rotation.y = side > 0 ? 0 : Math.PI;
        this.scene.add(r);
      }
    });

    // Animated concentric rings orbiting the obelisk
    const ringDefs = [
      { radius: 2.2, tubeR: 0.07, color: 0x4488ff, speed: 0.8, tiltX: 0.4 },
      { radius: 3.0, tubeR: 0.06, color: 0xff4488, speed: -0.55, tiltX: -0.6 },
      { radius: 3.8, tubeR: 0.05, color: 0x44ffcc, speed: 0.4, tiltX: 0.9 },
      { radius: 1.5, tubeR: 0.09, color: 0xffcc44, speed: -1.1, tiltX: 0.1 },
    ];

    ringDefs.forEach(rd => {
      const geo = new THREE.TorusGeometry(rd.radius, rd.tubeR, 8, 48);
      const mat = new THREE.MeshBasicMaterial({ color: rd.color, transparent: true, opacity: 0.85 });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.set(0, 7 + 1.9, 0);
      ring.rotation.x = rd.tiltX;
      this.scene.add(ring);
      this._animatedMeshes.push({ mesh: ring, rotAxis: 'y', speed: rd.speed });
    });

    // Energy burst - glowing sphere at base of obelisk
    const burstGeo = new THREE.SphereGeometry(0.9, 12, 12);
    const burstMat = new THREE.MeshBasicMaterial({ color: 0x2244ff, transparent: true, opacity: 0.35 });
    const burst = new THREE.Mesh(burstGeo, burstMat);
    burst.position.set(0, 1.9 + 0.9, 0);
    this.scene.add(burst);
    this._animatedMeshes.push({ mesh: burst, rotAxis: 'y', speed: 0.2, pulse: true });

    // Obelisk light
    const oLight = new THREE.PointLight(0x6688ff, 2.5, 14);
    oLight.position.set(0, 8, 0);
    this.scene.add(oLight);
  }

  // ── Lighting ──────────────────────────────────────────────────
  _buildLights() {
    // Faint ambient — night-time feel
    const ambient = new THREE.AmbientLight(0x0a0a1a, 1.0);
    this.scene.add(ambient);

    // Moonlight directional
    const dir = new THREE.DirectionalLight(0x8899cc, 0.5);
    dir.position.set(15, 30, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 120;
    dir.shadow.camera.left = -40;
    dir.shadow.camera.right = 40;
    dir.shadow.camera.top = 40;
    dir.shadow.camera.bottom = -40;
    this.scene.add(dir);

    // Elemental tower lights (matching tower spire lights already added;
    //  these add extra low-level fill from the *ground* around each tower)
    const zoneLights = [
      { pos: [22, 1.5, 22], col: 0x663300, intensity: 1.2, dist: 22 }, // earth warm
      { pos: [-22, 1.5, 22], col: 0x0033aa, intensity: 1.2, dist: 22 }, // water blue
      { pos: [22, 1.5, -22], col: 0x224400, intensity: 1.2, dist: 22 }, // wind green
      { pos: [-22, 1.5, -22], col: 0x004444, intensity: 1.2, dist: 22 }, // ice teal
    ];

    zoneLights.forEach(zl => {
      const l = new THREE.PointLight(zl.col, zl.intensity, zl.dist);
      l.position.set(...zl.pos);
      this.scene.add(l);
    });

    // Mid-lane accent lights along trench lines
    const trenchLights = [
      { pos: [0, 1, 10], col: 0x0022ff },
      { pos: [0, 1, -10], col: 0x0022ff },
      { pos: [10, 1, 0], col: 0x0044cc },
      { pos: [-10, 1, 0], col: 0x0044cc },
    ];
    trenchLights.forEach(tl => {
      const l = new THREE.PointLight(tl.col, 1.0, 10);
      l.position.set(...tl.pos);
      this.scene.add(l);

      // Glowing orb marker
      const oGeo = new THREE.SphereGeometry(0.18, 6, 6);
      const oMat = new THREE.MeshBasicMaterial({ color: tl.col, transparent: true, opacity: 0.8 });
      const o = new THREE.Mesh(oGeo, oMat);
      o.position.set(...tl.pos);
      this.scene.add(o);
    });

    // Archway lights — one per arch to dramatise the frame
    [
      { x: 0, z: 14, col: 0x3355ff },
      { x: 0, z: -14, col: 0x3355ff },
      { x: 14, z: 0, col: 0x3355ff },
      { x: -14, z: 0, col: 0x3355ff },
    ].forEach(al => {
      const l = new THREE.PointLight(al.col, 1.5, 8);
      l.position.set(al.x, 5, al.z);
      this.scene.add(l);
    });
  }

  // ── Public: call each frame from the game loop ───────────────
  update(dt) {
    const t = performance.now() / 1000;
    this._animatedMeshes.forEach(entry => {
      entry.mesh.rotation[entry.rotAxis] += entry.speed * dt;
      if (entry.pulse) {
        // Breathe scale
        const s = 0.85 + 0.15 * Math.sin(t * 1.8);
        entry.mesh.scale.setScalar(s);
      }
    });
  }

  // ── Dispose ──────────────────────────────────────────────────
  dispose() {
    this.scene.clear();
    this._animatedMeshes = [];
  }
}
