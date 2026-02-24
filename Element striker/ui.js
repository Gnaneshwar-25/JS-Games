/**
 * ui.js — HUD and overlay manager.
 * All DOM manipulation lives here to keep other modules clean.
 */

const UI = (() => {
  // Element refs
  const scoreEl   = document.getElementById('score-value');
  const killEl    = document.getElementById('kill-value');
  const waveEl    = document.getElementById('wave-value');
  const healthBar = document.getElementById('health-bar');
  const healthTxt = document.getElementById('health-text');
  const specialBar = document.getElementById('special-bar');
  const hitInd    = document.getElementById('hit-indicator');
  const killFeed  = document.getElementById('kill-feed');
  const elemIcon  = document.getElementById('element-icon');
  const elemName  = document.getElementById('element-name');

  const cdOverlays = [1,2,3,4].map(i => document.getElementById(`cd-${i}`));
  const slots      = [1,2,3,4].map(i => document.getElementById(`slot-${i}`));

  let score = 0;
  let kills = 0;
  let hitTimeout = null;
  let killFeedEntries = [];

  // ── Show/hide HUD ────────────────────────────────────────────
  function showHUD(visible) {
    document.getElementById('hud').classList.toggle('hidden', !visible);
  }

  // ── Show an overlay screen ───────────────────────────────────
  function showScreen(id) {
    document.getElementById('overlay').style.display = 'flex';
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    if (id) document.getElementById(id).classList.add('active');
    else document.getElementById('overlay').style.display = 'none';
  }

  function hideOverlay() {
    document.getElementById('overlay').style.display = 'none';
  }

  // ── Score ────────────────────────────────────────────────────
  function addScore(amount) {
    score += amount;
    scoreEl.textContent = score;

    // Pulse animation
    scoreEl.style.transform = 'scale(1.3)';
    setTimeout(() => { scoreEl.style.transform = 'scale(1)'; }, 200);

    return score;
  }

  function addKill() {
    kills++;
    killEl.textContent = kills;
    return kills;
  }

  function resetScore() {
    score = 0;
    kills = 0;
    scoreEl.textContent = '0';
    killEl.textContent  = '0';
  }

  function getScore() { return score; }
  function getKills() { return kills; }

  // ── Health bar ───────────────────────────────────────────────
  function updateHealth(hp, maxHp) {
    const pct = Math.max(0, hp / maxHp) * 100;
    healthBar.style.width      = pct + '%';
    healthTxt.textContent      = Math.ceil(hp);

    if (pct > 50)      healthBar.style.background = 'var(--hp-green)';
    else if (pct > 25) healthBar.style.background = 'var(--hp-mid)';
    else               healthBar.style.background = 'var(--hp-low)';
  }

  // ── Hit flash ────────────────────────────────────────────────
  function flashHit() {
    hitInd.classList.add('flash');
    clearTimeout(hitTimeout);
    hitTimeout = setTimeout(() => hitInd.classList.remove('flash'), 200);
  }

  // ── Active element ───────────────────────────────────────────
  function updateElement(name, index) {
    elemIcon.textContent = ELEMENT_EMOJIS[index];
    elemName.textContent = name.toUpperCase();

    // Update slot active states
    slots.forEach((s, i) => {
      s.classList.toggle('active', i === index);
    });

    // Change crosshair colour per element
    const colors = { earth: '#C4A44A', water: '#42A5F5', ice: '#80DEEA', wind: '#AED581' };
    document.querySelectorAll('.ch-line, .ch-dot').forEach(el => {
      el.style.background = colors[name] || '#fff';
    });
  }

  // ── Cooldown indicators ──────────────────────────────────────
  function updateCooldowns(abilitySystem) {
    // Fire cooldown per current element slot
    const fireMax = CONFIG.FIRE_RATE[abilitySystem.currentElement];
    const firePct = abilitySystem.fireCooldown / fireMax;

    // We don't show per-slot fire cooldown — just special
    const spPct = 1 - abilitySystem.getSpecialProgress();
    specialBar.style.width = (abilitySystem.getSpecialProgress() * 100) + '%';

    // Show per-slot cooldown text if on cooldown
    // (We show fire cooldown on active slot only)
    cdOverlays.forEach((cd, i) => {
      if (i === ELEMENT_NAMES.indexOf(abilitySystem.currentElement) && abilitySystem.fireCooldown > 0) {
        cd.classList.add('active');
        cd.textContent = abilitySystem.fireCooldown.toFixed(1);
      } else {
        cd.classList.remove('active');
        cd.textContent = '';
      }
    });
  }

  // ── Wave indicator ───────────────────────────────────────────
  function updateWave(w) {
    waveEl.textContent = w;
  }

  // ── Kill feed messages ───────────────────────────────────────
  function showKillFeed(msg) {
    const el = document.createElement('div');
    el.className = 'kill-entry';
    el.textContent = msg;
    killFeed.appendChild(el);
    killFeedEntries.push(el);

    // Remove after 3 seconds
    setTimeout(() => {
      el.remove();
      killFeedEntries = killFeedEntries.filter(e => e !== el);
    }, 3000);

    // Keep max 5 entries
    if (killFeedEntries.length > 5) {
      killFeedEntries[0].remove();
      killFeedEntries.shift();
    }
  }

  function clearKillFeed() {
    killFeed.innerHTML = '';
    killFeedEntries = [];
  }

  // ── Game over stats ──────────────────────────────────────────
  function showGameOver(wave) {
    document.getElementById('go-score').textContent = score;
    document.getElementById('go-kills').textContent = kills;
    document.getElementById('go-wave').textContent  = wave;
    showScreen('gameover-screen');
  }

  // Public API
  return {
    showHUD, showScreen, hideOverlay,
    addScore, addKill, resetScore, getScore, getKills,
    updateHealth, flashHit,
    updateElement, updateCooldowns,
    updateWave, showKillFeed, clearKillFeed,
    showGameOver,
  };
})();
