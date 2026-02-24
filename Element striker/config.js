/**
 * config.js — Global constants for the game.
 * Centralised here so tuning is easy without hunting through files.
 */

const CONFIG = {
  // ── Renderer ──────────────────────────────
  FOV: 75,
  NEAR_CLIP: 0.1,
  FAR_CLIP: 500,

  // ── Player ────────────────────────────────
  PLAYER_SPEED:        8,
  PLAYER_SPRINT_MULT:  1.7,
  PLAYER_HEIGHT:       1.6,   // camera eye height
  PLAYER_MAX_HP:       100,
  GRAVITY:             18,
  JUMP_FORCE:          7,
  MOUSE_SENSITIVITY:   0.002,

  // ── Shooting ──────────────────────────────
  PROJECTILE_SPEED: {
    earth: 18,
    water: 22,
    ice:   20,
    wind:  35,
  },
  PROJECTILE_DAMAGE: {
    earth: 35,
    water: 20,
    ice:   15,
    wind:  12,
  },
  FIRE_RATE: {            // seconds between shots
    earth: 0.7,
    water: 0.45,
    ice:   0.5,
    wind:  0.18,
  },
  SPECIAL_COOLDOWN: {     // seconds
    earth: 8,
    water: 10,
    ice:   9,
    wind:  5,
  },

  // ── Enemies ───────────────────────────────
  ENEMY_TYPES: {
    grunt: {
      hp: 60, speed: 3.5, damage: 10, score: 100,
      color: 0xff3333, size: 0.9, attackRange: 12, attackRate: 1.2,
    },
    brute: {
      hp: 150, speed: 2.0, damage: 25, score: 250,
      color: 0xff6600, size: 1.3, attackRange: 10, attackRate: 2.0,
    },
    scout: {
      hp: 35, speed: 6.0, damage: 8,  score: 150,
      color: 0xcc00ff, size: 0.7, attackRange: 18, attackRate: 0.8,
    },
  },

  // ── Waves ─────────────────────────────────
  WAVE_BASE_ENEMIES: 4,
  WAVE_SCALE: 2,          // extra enemies per wave
  WAVE_PAUSE: 4,          // seconds between waves

  // ── Map ───────────────────────────────────
  ARENA_SIZE: 60,
  WALL_HEIGHT: 5,

  // ── Particles ─────────────────────────────
  PARTICLE_LIFETIME: 1.2,
};

// Element colour palettes used by abilities + particles
const ELEMENT_COLORS = {
  earth: { primary: 0xC4A44A, secondary: 0x8B6914, light: 0xF5DEB3 },
  water: { primary: 0x42A5F5, secondary: 0x1565C0, light: 0xE3F2FD },
  ice:   { primary: 0x80DEEA, secondary: 0x00838F, light: 0xE0F7FA },
  wind:  { primary: 0xAED581, secondary: 0x558B2F, light: 0xF9FBE7 },
};

const ELEMENT_NAMES = ['earth', 'water', 'ice', 'wind'];
const ELEMENT_EMOJIS = ['🌍', '🌊', '❄️', '🌪️'];
