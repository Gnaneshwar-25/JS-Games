# ELEMENTAL STRIKER — Browser FPS

A complete browser-based first-person shooter with a 4-element ability system, built with Three.js.

## How to Run

### Option 1: Simple local server (recommended)
Because the game loads multiple `.js` files, you need a local HTTP server (not just opening the HTML file directly in some browsers).

```bash
# Python 3 (most systems have this)
cd fps-game
python3 -m http.server 8080

# Then open: http://localhost:8080
```

```bash
# Node.js alternative
npx serve .
# or
npx live-server
```

### Option 2: VS Code
Install the **Live Server** extension, right-click `index.html` → **Open with Live Server**.

### Option 3: Direct open
Some browsers (Firefox, Chrome) will load local JS modules if you just double-click `index.html`. Try it first!

---

## Controls

| Key | Action |
|-----|--------|
| W A S D | Move |
| Mouse | Look |
| Left Click | Shoot current element |
| F | Activate special ability |
| 1 | Switch to 🌍 Earth |
| 2 | Switch to 🌊 Water |
| 3 | Switch to ❄️ Ice |
| 4 | Switch to 🌪️ Wind |
| Shift | Sprint / Wind Dash |
| Escape | Pause |

---

## Elements

### 🌍 Earth
- **Primary**: Heavy rock projectile — high damage (35), slow fire rate
- **Special [F]**: Erect a stone wall shield in front of you (lasts 5s)

### 🌊 Water
- **Primary**: Water blast with splash damage — hits nearby enemies too
- **Special [F]**: Healing Waters — restores 30 HP instantly

### ❄️ Ice
- **Primary**: Ice shard — freezes hit enemy for 3 seconds
- **Special [F]**: Blizzard — temporarily freezes ALL enemies in the arena

### 🌪️ Wind
- **Primary**: Rapid air shots — fastest fire rate, lower damage
- **Special [F]**: Wind Dash — burst of speed in your look direction

---

## Enemy Types

| Enemy | HP | Speed | Threat |
|-------|----|-------|--------|
| Grunt | 60 | Medium | Basic attacker |
| Scout | 35 | Fast | Agile flanker, appears wave 2+ |
| Brute | 150 | Slow | Tanky heavy, appears wave 3+ |

Enemies come in waves. Clear all enemies to advance to the next wave. Waves get progressively larger and include harder enemy types.

---

## Project Structure

```
fps-game/
├── index.html          ← Entry point, HTML structure + HUD
├── style.css           ← All CSS (HUD, menus, animations)
├── js/
│   ├── config.js       ← Global constants (tuning values)
│   ├── particles.js    ← Particle system for visual effects
│   ├── abilities.js    ← Elemental projectiles + specials
│   ├── player.js       ← FPS controller, health, collision
│   ├── enemies.js      ← Enemy AI + wave spawning
│   ├── map.js          ← Arena geometry + lighting
│   ├── ui.js           ← HUD DOM updates
│   └── game.js         ← Main loop + game state management
└── README.md
```

---

## Tips for Tuning

All gameplay values are in `js/config.js`:
- `PLAYER_SPEED` — movement speed
- `MOUSE_SENSITIVITY` — turn speed
- `PROJECTILE_DAMAGE` — damage per element
- `FIRE_RATE` — seconds between shots per element
- `SPECIAL_COOLDOWN` — seconds until special recharges
- `WAVE_BASE_ENEMIES / WAVE_SCALE` — enemy count progression
- `ENEMY_TYPES` — per-enemy HP, speed, damage, score
