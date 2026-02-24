/**
 * game.js — Main game entry point and game loop.
 * Initialises all systems, handles input events (click to shoot,
 * pointer lock, key presses), and runs requestAnimationFrame loop.
 */

// ══════════════════════════════════════════════════════════════
// Engine state
// ══════════════════════════════════════════════════════════════
let renderer, scene, camera;
let player, abilities, enemies, particles, map;
let gameState = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
let lastTime = 0;
let animFrame = null;
let isPointerLocked = false; // reliable cross-browser lock state

// ── Initialise Three.js renderer ─────────────────────────────
function initRenderer() {
  const canvas = document.getElementById('game-canvas');

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });
}

// ── Create scene and camera ───────────────────────────────────
function initScene() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(
    CONFIG.FOV,
    window.innerWidth / window.innerHeight,
    CONFIG.NEAR_CLIP,
    CONFIG.FAR_CLIP
  );
  camera.position.set(0, CONFIG.PLAYER_HEIGHT, 0);
}

// ── Create all game systems ───────────────────────────────────
function initSystems() {
  particles = new ParticleSystem(scene);
  map = new GameMap(scene);
  player = new Player(camera);
  abilities = new AbilitySystem(scene, camera, particles);
  enemies = new EnemyManager(scene);

  // Share map colliders with player
  player.colliders = map.colliders;

  // Set initial UI state
  UI.updateElement('earth', 0);
  UI.updateHealth(CONFIG.PLAYER_MAX_HP, CONFIG.PLAYER_MAX_HP);
  UI.updateWave(1);
}

// ── Reset everything for a new game ──────────────────────────
function resetGame() {
  // Clean up old objects from scene
  abilities.dispose();
  particles.dispose();
  enemies.reset(); // already resets wave=1, spawning=false, waveTimer=0

  // Re-init (map stays the same)
  particles = new ParticleSystem(scene);
  player.reset();
  abilities = new AbilitySystem(scene, camera, particles);

  // Reset UI
  UI.resetScore();
  UI.clearKillFeed();
  UI.updateElement('earth', 0);
  UI.updateWave(1);
  UI.updateHealth(CONFIG.PLAYER_MAX_HP, CONFIG.PLAYER_MAX_HP);
  // NOTE: spawnWave() is NOT called here — startGame() does it
}

// ══════════════════════════════════════════════════════════════
// Input handling
// ══════════════════════════════════════════════════════════════

// Mouse click → fire OR acquire pointer lock (never both — calling requestPointerLock
// while already locked causes some browsers to briefly cycle the lock, firing a
// pointerlockchange with null element that triggers an unwanted auto-pause)
document.getElementById('game-canvas').addEventListener('click', () => {
  if (gameState !== 'playing') return;
  if (isPointerLocked) {
    abilities.firePrimary(); // already locked: shoot
  } else {
    document.getElementById('game-canvas').requestPointerLock(); // not locked: acquire
  }
});

// Keyboard shortcuts in game
document.addEventListener('keydown', e => {
  if (gameState !== 'playing') return;

  switch (e.code) {
    case 'Digit1': abilities.switchElement(0); break;
    case 'Digit2': abilities.switchElement(1); break;
    case 'Digit3': abilities.switchElement(2); break;
    case 'Digit4': abilities.switchElement(3); break;
    case 'KeyF': abilities.fireSpecial(player); break;
    case 'Escape': pauseGame(); break;
  }
});

// Pointer lock management — debounced to handle brief browser lock-cycles
// (e.g. from rapid clicks or focus changes) that momentarily drop the lock.
let _lockLostTimer = null;
document.addEventListener('pointerlockchange', () => {
  isPointerLocked = (document.pointerLockElement === document.getElementById('game-canvas'));
  clearTimeout(_lockLostTimer);
  if (!isPointerLocked && gameState === 'playing') {
    // Wait 150 ms before pausing — if the lock is re-acquired within that window
    // (rapid click cycle), the pause is cancelled automatically.
    _lockLostTimer = setTimeout(() => {
      if (!isPointerLocked && gameState === 'playing') pauseGame();
    }, 150);
  }
});

// Also handle pointerlockerror gracefully
document.addEventListener('pointerlockerror', () => {
  console.warn('Pointer lock failed — mouse look requires the page to be served over HTTP (not file://).');
});

// ══════════════════════════════════════════════════════════════
// Game state transitions
// ══════════════════════════════════════════════════════════════

function startGame() {
  gameState = 'playing';
  UI.hideOverlay();
  UI.showHUD(true);

  // Kick off first wave only if no enemies are already spawned
  if (enemies.enemies.length === 0 && !enemies.spawning) {
    enemies.spawnWave();
  }

  // Request pointer lock (works on localhost / HTTPS)
  document.getElementById('game-canvas').requestPointerLock();
}

function pauseGame() {
  if (gameState !== 'playing') return;
  gameState = 'paused'; // update FIRST so pointerlockchange won't re-trigger pauseGame
  UI.showScreen('pause-screen');
  document.exitPointerLock();
}

function resumeGame() {
  if (gameState !== 'paused') return;
  gameState = 'playing';
  UI.hideOverlay();
  document.getElementById('game-canvas').requestPointerLock();
  lastTime = performance.now();
}

function gameOver() {
  if (gameState === 'gameover') return;
  gameState = 'gameover'; // update FIRST so pointerlockchange won't re-trigger pauseGame
  document.exitPointerLock();
  UI.showHUD(false);
  const waveReached = Math.max(1, enemies.wave - 1);
  UI.showGameOver(waveReached);
}

// ══════════════════════════════════════════════════════════════
// Button bindings
// ══════════════════════════════════════════════════════════════

document.getElementById('start-btn').addEventListener('click', () => {
  if (gameState === 'menu') {
    startGame();
  } else {
    // Retry
    resetGame();
    startGame();
  }
});

document.getElementById('restart-btn').addEventListener('click', () => {
  resetGame();
  startGame();
});

document.getElementById('resume-btn').addEventListener('click', (e) => {
  e.stopPropagation(); // prevent bubble to pause-screen listener
  resumeGame();
});

// Click anywhere on pause-screen (but not on buttons) to resume
document.getElementById('pause-screen').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) resumeGame(); // only fire if clicked the backdrop, not children
});

// ══════════════════════════════════════════════════════════════
// Main game loop
// ══════════════════════════════════════════════════════════════

function loop(timestamp) {
  animFrame = requestAnimationFrame(loop);

  const dt = Math.min((timestamp - lastTime) / 1000, 0.05); // cap at 50ms
  lastTime = timestamp;

  if (gameState !== 'playing') {
    // Still render scene for background effect
    renderer.render(scene, camera);
    return;
  }

  try {
    // ── Update systems ──
    player.update(dt, abilities);
    abilities.update(dt, enemies.enemies, player);
    enemies.update(dt, player, abilities);
    particles.update(dt);
    map.update(dt);

    // ── Check game over ──
    if (!player.alive) {
      gameOver();
      return;
    }
  } catch (err) {
    console.error('[game loop error]', err);
  }

  // ── Render ──
  renderer.render(scene, camera);

  // ── Update special bar ──
  UI.updateCooldowns(abilities);
}

// Monkey-patch: intercept enemy deaths to award score/kills
// We do this once after systems are available by wrapping Enemy.prototype.takeDamage
(function patchEnemyDamage() {
  const orig = Enemy.prototype.takeDamage;
  Enemy.prototype.takeDamage = function (amount) {
    const wasDead = !this.alive;
    const killed = orig.call(this, amount);
    if (killed && !wasDead) {
      UI.addScore(this.score);
      UI.addKill();
      // Kill feed
      const names = { grunt: 'GRUNT', brute: 'BRUTE', scout: 'SCOUT' };
      const emojis = { grunt: '💀', brute: '💥', scout: '⚡' };
      UI.showKillFeed(`${emojis[this.type]} ${names[this.type]} eliminated  +${this.score}`);
    }
    return killed;
  };
})();

// ══════════════════════════════════════════════════════════════
// Bootstrap
// ══════════════════════════════════════════════════════════════

(function init() {
  initRenderer();
  initScene();
  initSystems();

  // Show start menu
  UI.showHUD(false);
  UI.showScreen('start-screen');

  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
