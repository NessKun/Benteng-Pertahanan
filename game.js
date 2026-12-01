(() => {
  const CFG = window.GAME_CONFIG;
  const SFX = window.soundFX;

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & UI elements
  const hudLives = document.getElementById('hud-lives');
  const hudGold = document.getElementById('hud-gold');
  const hudWave = document.getElementById('hud-wave');
  const hudScore = document.getElementById('hud-score');

  const btnStartWave = document.getElementById('btn-start-wave');
  const btnSpeed = document.getElementById('btn-speed');
  const btnPause = document.getElementById('btn-pause');
  const btnSound = document.getElementById('btn-sound');

  const towerShopEl = document.getElementById('tower-shop');
  const waveBanner = document.getElementById('wave-banner');
  const waveBannerText = document.getElementById('wave-banner-text');

  const overlay = document.getElementById('game-overlay');
  const overlayBadge = document.getElementById('overlay-badge');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayStats = document.getElementById('overlay-stats');
  const finalWaveEl = document.getElementById('final-wave');
  const finalKillsEl = document.getElementById('final-kills');
  const finalScoreEl = document.getElementById('final-score');
  const btnOverlayAction = document.getElementById('btn-overlay-action');
  const btnEndless = document.getElementById('btn-endless');

  const inspectorEmpty = document.getElementById('inspector-empty');
  const inspectorContent = document.getElementById('inspector-content');
  const btnDeselect = document.getElementById('btn-deselect');
  const inspIcon = document.getElementById('insp-icon');
  const inspName = document.getElementById('insp-name');
  const inspLevel = document.getElementById('insp-level');
  const inspDmg = document.getElementById('insp-dmg');
  const inspRange = document.getElementById('insp-range');
  const inspRate = document.getElementById('insp-rate');
  const inspSpecial = document.getElementById('insp-special');
  const inspTarget = document.getElementById('insp-target');
  const btnUpgrade = document.getElementById('btn-upgrade');
  const inspUpgradeCost = document.getElementById('insp-upgrade-cost');
  const btnSell = document.getElementById('btn-sell');
  const inspSellValue = document.getElementById('insp-sell-value');

  // Precompute path tiles & pixel waypoints
  const pathTiles = new Set();
  const pixelWaypoints = CFG.WAYPOINTS.map((wp) => ({
    x: wp.col * CFG.TILE_SIZE + CFG.TILE_SIZE / 2,
    y: wp.row * CFG.TILE_SIZE + CFG.TILE_SIZE / 2
  }));

  for (let i = 0; i < CFG.WAYPOINTS.length - 1; i++) {
    const a = CFG.WAYPOINTS[i];
    const b = CFG.WAYPOINTS[i + 1];
    const dc = Math.sign(b.col - a.col);
    const dr = Math.sign(b.row - a.row);
    let c = a.col;
    let r = a.row;
    pathTiles.add(`${c},${r}`);
    while (c !== b.col || r !== b.row) {
      c += dc;
      r += dr;
      pathTiles.add(`${c},${r}`);
    }
  }

  // Game State
  let state = {
    started: false,
    paused: false,
    gameOver: false,
    victory: false,
    endless: false,
    speed: 1,
    gold: CFG.START_GOLD,
    lives: CFG.START_LIVES,
    wave: 0,
    score: 0,
    kills: 0,
    waveActive: false,
    spawnQueue: [],
    spawnTimer: 0,
    selectedShopTower: null,
    selectedPlacedTower: null,
    hoverTile: null,
    enemies: [],
    towers: [],
    projectiles: [],
    beams: [],
    shockwaves: [],
    particles: [],
    floatingTexts: []
  };

  let bannerTimeout = null;
  let lastTime = performance.now();

  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createTerrainCanvas() {
    const off = document.createElement('canvas');
    off.width = canvas.width;
    off.height = canvas.height;
    const g = off.getContext('2d');
    const rng = createRng(20261201);

    // 1. Lush Garden / Park Grass Base
    const bgGrad = g.createLinearGradient(0, 0, off.width, off.height);
    bgGrad.addColorStop(0, '#275423');
    bgGrad.addColorStop(0.5, '#2f6329');
    bgGrad.addColorStop(1, '#234c20');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, off.width, off.height);

    // Soft organic sunlight & moss patches
    for (let i = 0; i < 65; i++) {
      const px = rng() * off.width;
      const py = rng() * off.height;
      const pr = 28 + rng() * 65;
      const patch = g.createRadialGradient(px, py, 4, px, py, pr);
      const isLight = rng() > 0.45;
      patch.addColorStop(0, isLight ? 'rgba(101, 163, 62, 0.22)' : 'rgba(20, 50, 18, 0.22)');
      patch.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = patch;
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle tile grid on buildable grass so placement stays clear
    g.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    g.lineWidth = 1;
    for (let r = 0; r < CFG.ROWS; r++) {
      for (let c = 0; c < CFG.COLS; c++) {
        if (!pathTiles.has(tileKey(c, r))) {
          g.strokeRect(c * CFG.TILE_SIZE, r * CFG.TILE_SIZE, CFG.TILE_SIZE, CFG.TILE_SIZE);
        }
      }
    }

    // Grass tufts & tiny park wildflowers on non-path tiles
    for (let r = 0; r < CFG.ROWS; r++) {
      for (let c = 0; c < CFG.COLS; c++) {
        if (pathTiles.has(tileKey(c, r))) continue;
        const bx = c * CFG.TILE_SIZE;
        const by = r * CFG.TILE_SIZE;

        // Grass blade tufts
        const tufts = 4 + Math.floor(rng() * 4);
        for (let t = 0; t < tufts; t++) {
          const tx = bx + 8 + rng() * (CFG.TILE_SIZE - 16);
          const ty = by + 10 + rng() * (CFG.TILE_SIZE - 16);
          g.strokeStyle = rng() > 0.5 ? 'rgba(134, 197, 87, 0.38)' : 'rgba(28, 66, 25, 0.45)';
          g.lineWidth = 1.3;
          g.beginPath();
          g.moveTo(tx, ty);
          g.lineTo(tx - 2.5, ty - 6);
          g.moveTo(tx, ty);
          g.lineTo(tx + 2, ty - 7);
          g.stroke();
        }

        // Occasional small wildflowers
        if (rng() > 0.55) {
          const fx = bx + 12 + rng() * (CFG.TILE_SIZE - 24);
          const fy = by + 12 + rng() * (CFG.TILE_SIZE - 24);
          const flowerColors = ['#fef08a', '#f8fafc', '#fbcfe8'];
          g.fillStyle = flowerColors[Math.floor(rng() * flowerColors.length)];
          g.beginPath();
          g.arc(fx, fy, 2.1, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    // 2. Cobblestone / Rocky Road Base
    const tracePath = () => {
      g.beginPath();
      pixelWaypoints.forEach((wp, idx) => {
        if (idx === 0) g.moveTo(wp.x, wp.y);
        else g.lineTo(wp.x, wp.y);
      });
    };

    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Outer grass-to-road soil shadow & border
    tracePath();
    g.strokeStyle = 'rgba(20, 35, 16, 0.55)';
    g.lineWidth = CFG.TILE_SIZE + 8;
    g.stroke();

    // Stone curbing edge
    tracePath();
    g.strokeStyle = '#52493f';
    g.lineWidth = CFG.TILE_SIZE + 2;
    g.stroke();

    // Earthy mortar bed
    tracePath();
    g.strokeStyle = '#433b33';
    g.lineWidth = CFG.TILE_SIZE - 6;
    g.stroke();
    g.restore();

    // 3. Individual 3D Cobblestones along the road
    const stonePalette = ['#8c857b', '#7a736b', '#9c9489', '#6c665f', '#a69e93'];
    const drawStone = (sx, sy, rx, ry, rot) => {
      g.save();
      g.translate(sx, sy);
      g.rotate(rot);

      // Shadow
      g.fillStyle = 'rgba(18, 15, 12, 0.55)';
      g.beginPath();
      g.ellipse(1, 2, rx, ry, 0, 0, Math.PI * 2);
      g.fill();

      // Main stone body
      g.fillStyle = stonePalette[Math.floor(rng() * stonePalette.length)];
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();

      // Subtle top-left highlight
      g.strokeStyle = 'rgba(255, 250, 240, 0.22)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(0, 0, Math.max(1, rx - 1), Math.max(1, ry - 1), 0, Math.PI * 0.9, Math.PI * 1.85);
      g.stroke();

      g.restore();
    };

    // Pack stones segment by segment
    for (let i = 0; i < pixelWaypoints.length - 1; i++) {
      const a = pixelWaypoints[i];
      const b = pixelWaypoints[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;

      for (let d = 0; d <= len; d += 13) {
        const cx = a.x + ux * d;
        const cy = a.y + uy * d;
        for (let offSide = -20; offSide <= 20; offSide += 13) {
          const jitterAlong = (rng() - 0.5) * 6;
          const jitterSide = (rng() - 0.5) * 5;
          const sx = cx + ux * jitterAlong + nx * (offSide + jitterSide);
          const sy = cy + uy * jitterAlong + ny * (offSide + jitterSide);
          const rx = 5.5 + rng() * 3.5;
          const ry = 4.2 + rng() * 2.8;
          drawStone(sx, sy, rx, ry, rng() * Math.PI);
        }
      }
    }

    return off;
  }

  const terrainCanvas = createTerrainCanvas();

  function tileKey(col, row) {
    return `${col},${row}`;
  }

  function isBuildable(col, row) {
    if (col < 0 || col >= CFG.COLS || row < 0 || row >= CFG.ROWS) return false;
    if (pathTiles.has(tileKey(col, row))) return false;
    return !state.towers.some((t) => t.col === col && t.row === row);
  }

  function showBanner(text) {
    waveBannerText.textContent = text;
    waveBanner.classList.remove('hidden');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => {
      waveBanner.classList.add('hidden');
    }, 2400);
  }

  function buildShopUI() {
    towerShopEl.innerHTML = '';
    const keys = Object.keys(CFG.TOWERS);
    keys.forEach((key, idx) => {
      const t = CFG.TOWERS[key];
      const card = document.createElement('button');
      card.className = 'tower-card';
      card.dataset.towerId = t.id;
      card.innerHTML = `
        <div class="tower-icon" style="background: ${t.color}22; border: 1px solid ${t.color}66;">${t.icon}</div>
        <div class="tower-meta">
          <div class="tower-meta-top">
            <span>${idx + 1}. ${t.name}</span>
            <span class="tower-cost">🪙 ${t.cost}</span>
          </div>
          <div class="tower-desc">${t.desc}</div>
        </div>
      `;
      card.addEventListener('click', () => selectShopTower(t.id));
      towerShopEl.appendChild(card);
    });
  }

  function selectShopTower(towerId) {
    if (!state.started || state.gameOver) return;
    if (state.selectedShopTower === towerId) {
      state.selectedShopTower = null;
    } else {
      state.selectedShopTower = towerId;
      state.selectedPlacedTower = null;
    }
    syncUI();
  }

  function getTowerStats(tower) {
    const base = CFG.TOWERS[tower.type];
    const lvlMult = 1 + (tower.level - 1) * 0.45;
    const rangeMult = 1 + (tower.level - 1) * 0.1;
    const rateMult = 1 + (tower.level - 1) * 0.12;
    return {
      damage: Math.round(base.damage * lvlMult),
      range: Math.round(base.range * rangeMult),
      fireRate: +(base.fireRate * rateMult).toFixed(2),
      upgradeCost: tower.level < CFG.MAX_LEVEL ? Math.round(base.upgradeCostBase * tower.level * 1.15) : null,
      sellValue: Math.round(tower.totalInvested * CFG.SELL_REFUND_RATE)
    };
  }

  function syncUI() {
    hudLives.textContent = state.lives;
    hudGold.textContent = state.gold;
    hudWave.textContent = state.endless ? `${state.wave} (∞)` : `${state.wave} / ${CFG.WAVES.length}`;
    hudScore.textContent = state.score;

    btnStartWave.disabled = !state.started || state.gameOver || state.waveActive;
    btnStartWave.textContent = state.waveActive ? '⏳ Gelombang Aktif' : '▶ Mulai Gelombang';
    btnSpeed.textContent = `${state.speed}x`;
    btnPause.textContent = state.paused ? '▶ Lanjut' : '⏸ Jeda';
    btnSound.textContent = SFX.enabled ? '🔊' : '🔇';

    // Update shop cards
    document.querySelectorAll('.tower-card').forEach((card) => {
      const id = card.dataset.towerId;
      const cost = CFG.TOWERS[id].cost;
      card.classList.toggle('selected', state.selectedShopTower === id);
      card.classList.toggle('too-expensive', state.gold < cost);
    });

    // Update inspector
    const sel = state.selectedPlacedTower;
    if (!sel) {
      inspectorEmpty.classList.remove('hidden');
      inspectorContent.classList.add('hidden');
      btnDeselect.classList.add('hidden');
    } else {
      const base = CFG.TOWERS[sel.type];
      const stats = getTowerStats(sel);
      inspectorEmpty.classList.add('hidden');
      inspectorContent.classList.remove('hidden');
      btnDeselect.classList.remove('hidden');

      inspIcon.textContent = base.icon;
      inspName.textContent = base.name;
      inspLevel.textContent = `Level ${sel.level}${sel.level >= CFG.MAX_LEVEL ? ' (MAX)' : ''}`;
      inspDmg.textContent = stats.damage;
      inspRange.textContent = stats.range;
      inspRate.textContent = `${stats.fireRate}/s`;
      inspSpecial.textContent = base.special;
      inspTarget.value = sel.targetMode;

      if (stats.upgradeCost !== null) {
        btnUpgrade.disabled = state.gold < stats.upgradeCost;
        btnUpgrade.innerHTML = `⬆ Upgrade (<span>${stats.upgradeCost}</span>)`;
      } else {
        btnUpgrade.disabled = true;
        btnUpgrade.textContent = '★ Level Maks';
      }
      inspSellValue.textContent = stats.sellValue;
    }
  }

  function resetGame() {
    state = {
      started: true,
      paused: false,
      gameOver: false,
      victory: false,
      endless: false,
      speed: 1,
      gold: CFG.START_GOLD,
      lives: CFG.START_LIVES,
      wave: 0,
      score: 0,
      kills: 0,
      waveActive: false,
      spawnQueue: [],
      spawnTimer: 0,
      selectedShopTower: null,
      selectedPlacedTower: null,
      hoverTile: null,
      enemies: [],
      towers: [],
      projectiles: [],
      beams: [],
      shockwaves: [],
      particles: [],
      floatingTexts: []
    };
    overlay.classList.add('hidden');
    btnEndless.classList.add('hidden');
    syncUI();
  }

  function buildWaveQueue(waveNum) {
    if (waveNum <= CFG.WAVES.length) {
      const groups = CFG.WAVES[waveNum - 1];
      const queue = [];
      groups.forEach((g) => {
        for (let i = 0; i < g.count; i++) {
          queue.push({ type: g.type, interval: g.interval, hpScale: 1 });
        }
      });
      return queue;
    }
    // Endless wave scaling
    const extra = waveNum - CFG.WAVES.length;
    const hpScale = 1 + extra * 0.25;
    const queue = [];
    const totalCount = 14 + extra * 3;
    for (let i = 0; i < totalCount; i++) {
      let type = 'grunt';
      if (i % 5 === 0) type = 'tank';
      else if (i % 3 === 0) type = 'scout';
      if (waveNum % 5 === 0 && i === totalCount - 1) type = 'boss';
      queue.push({ type, interval: Math.max(0.35, 0.7 - extra * 0.03), hpScale });
    }
    return queue;
  }

  function startNextWave() {
    if (!state.started || state.gameOver || state.waveActive) return;
    state.wave += 1;
    state.waveActive = true;
    state.spawnQueue = buildWaveQueue(state.wave);
    state.spawnTimer = 0.2;
    SFX.waveStart();
    showBanner(`Gelombang ${state.wave} Dimulai!`);
    syncUI();
  }

  function spawnEnemy(spec) {
    const tpl = CFG.ENEMIES[spec.type];
    const start = pixelWaypoints[0];
    const maxHp = Math.round(tpl.hp * spec.hpScale);
    state.enemies.push({
      type: spec.type,
      x: start.x,
      y: start.y,
      waypointIdx: 1,
      hp: maxHp,
      maxHp,
      speed: tpl.speed,
      reward: tpl.reward,
      score: tpl.score,
      radius: tpl.radius,
      color: tpl.color,
      damage: tpl.damage,
      progress: 0,
      slowTimer: 0,
      slowFactor: 1,
      hitFlash: 0
    });
  }

  function addFloatingText(x, y, text, color = '#fbbf24') {
    state.floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function addParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 40 + Math.random() * 90;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 2 + Math.random() * 2.5,
        color,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55
      });
    }
  }

  function damageEnemy(enemy, amount) {
    enemy.hp -= amount;
    enemy.hitFlash = 0.1;
    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      state.gold += enemy.reward;
      state.score += enemy.score;
      state.kills += 1;
      SFX.enemyKill();
      addParticles(enemy.x, enemy.y, enemy.color, 10);
      addFloatingText(enemy.x, enemy.y - 12, `+${enemy.reward}`, '#fbbf24');
    }
  }

  function pickTarget(tower, stats) {
    const inRange = state.enemies.filter((e) => {
      if (e.dead) return false;
      const dx = e.x - tower.x;
      const dy = e.y - tower.y;
      return dx * dx + dy * dy <= stats.range * stats.range;
    });
    if (inRange.length === 0) return null;

    if (tower.targetMode === 'strongest') {
      inRange.sort((a, b) => b.hp - a.hp);
    } else if (tower.targetMode === 'closest') {
      inRange.sort((a, b) => {
        const da = (a.x - tower.x) ** 2 + (a.y - tower.y) ** 2;
        const db = (b.x - tower.x) ** 2 + (b.y - tower.y) ** 2;
        return da - db;
      });
    } else {
      // 'first' (furthest along the path)
      inRange.sort((a, b) => b.progress - a.progress);
    }
    return inRange[0];
  }

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  function fireTower(tower, target, stats) {
    const base = CFG.TOWERS[tower.type];
    tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
    tower.recoil = 1;
    tower.flash = 1;
    SFX.shoot(tower.type);

    if (tower.type === 'tesla') {
      // Chain lightning hits up to 3 enemies
      const hitSet = new Set([target]);
      const points = [{ x: tower.x, y: tower.y }, { x: target.x, y: target.y }];
      damageEnemy(target, stats.damage);

      let current = target;
      for (let c = 1; c < base.chainCount; c++) {
        let nearest = null;
        let bestDist = 130 * 130;
        for (const e of state.enemies) {
          if (e.dead || hitSet.has(e)) continue;
          const d2 = (e.x - current.x) ** 2 + (e.y - current.y) ** 2;
          if (d2 < bestDist) {
            bestDist = d2;
            nearest = e;
          }
        }
        if (!nearest) break;
        hitSet.add(nearest);
        points.push({ x: nearest.x, y: nearest.y });
        damageEnemy(nearest, Math.round(stats.damage * 0.8));
        current = nearest;
      }

      state.beams.push({ points, color: base.color, life: 0.16, maxLife: 0.16 });
      return;
    }

    const muzzleDist = tower.type === 'cannon' ? 22 : 16;
    const sx = tower.x + Math.cos(tower.angle) * muzzleDist;
    const sy = tower.y + Math.sin(tower.angle) * muzzleDist;
    if (tower.type === 'cannon') {
      addParticles(sx, sy, '#fb923c', 6);
    }

    const totalDist = Math.max(1, Math.hypot(target.x - sx, target.y - sy));
    state.projectiles.push({
      type: tower.type,
      x: sx,
      y: sy,
      startX: sx,
      startY: sy,
      totalDist,
      angle: tower.angle,
      target,
      tx: target.x,
      ty: target.y,
      speed: base.projectileSpeed,
      damage: stats.damage,
      splashRadius: base.splashRadius || 0,
      slowFactor: base.slowFactor || 1,
      slowDuration: base.slowDuration || 0,
      color: base.color
    });
  }

  function triggerEndScreen(isVictory) {
    state.gameOver = !isVictory;
    state.victory = isVictory;
    overlayStats.classList.remove('hidden');
    finalWaveEl.textContent = state.wave;
    finalKillsEl.textContent = state.kills;
    finalScoreEl.textContent = state.score;

    if (isVictory) {
      overlayBadge.textContent = 'KEMENANGAN';
      overlayTitle.textContent = 'Markas Berhasil Dipertahankan!';
      overlayDesc.textContent = 'Semua gelombang musuh berhasil dipukul mundur. Kamu bisa bermain ulang atau melanjutkan ke Mode Endless.';
      btnOverlayAction.textContent = 'Main Lagi';
      btnEndless.classList.remove('hidden');
    } else {
      overlayBadge.textContent = 'MARKAS HANCUR';
      overlayTitle.textContent = 'Pertahanan Jebol!';
      overlayDesc.textContent = 'Musuh berhasil menembus pertahanan markas. Atur ulang strategi penempatan menara dan coba lagi!';
      btnOverlayAction.textContent = 'Coba Lagi';
      btnEndless.classList.add('hidden');
    }
    overlay.classList.remove('hidden');
    syncUI();
  }

  function update(dt) {
    if (!state.started || state.paused || state.gameOver || (state.victory && !state.endless)) {
      return;
    }

    const simDt = dt * state.speed;

    // Spawn enemies
    if (state.waveActive && state.spawnQueue.length > 0) {
      state.spawnTimer -= simDt;
      if (state.spawnTimer <= 0) {
        const nextSpec = state.spawnQueue.shift();
        spawnEnemy(nextSpec);
        state.spawnTimer = nextSpec.interval;
      }
    }

    // Update enemies
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= simDt;
      if (e.slowTimer > 0) {
        e.slowTimer -= simDt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      const wp = pixelWaypoints[e.waypointIdx];
      if (!wp) continue;
      const dx = wp.x - e.x;
      const dy = wp.y - e.y;
      const dist = Math.hypot(dx, dy);
      const step = e.speed * e.slowFactor * simDt;

      if (dist <= step) {
        e.x = wp.x;
        e.y = wp.y;
        e.progress += dist;
        e.waypointIdx += 1;
        if (e.waypointIdx >= pixelWaypoints.length) {
          // Reached base
          e.dead = true;
          state.lives = Math.max(0, state.lives - e.damage);
          SFX.baseHit();
          addParticles(e.x, e.y, '#f43f5e', 14);
          if (state.lives <= 0) {
            triggerEndScreen(false);
            return;
          }
        }
      } else {
        e.x += (dx / dist) * step;
        e.y += (dy / dist) * step;
        e.progress += step;
      }
    }

    // Update towers
    for (const tower of state.towers) {
      const stats = getTowerStats(tower);
      tower.cooldown = Math.max(0, tower.cooldown - simDt);
      tower.recoil = Math.max(0, (tower.recoil || 0) - simDt * 5.5);
      tower.flash = Math.max(0, (tower.flash || 0) - simDt * 8);

      const target = pickTarget(tower, stats);
      if (target) {
        const desiredAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
        tower.angle = lerpAngle(tower.angle || 0, desiredAngle, simDt * 12);
        if (tower.cooldown <= 0) {
          fireTower(tower, target, stats);
          tower.cooldown = 1 / stats.fireRate;
        }
      }
    }

    // Update projectiles
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (p.target && !p.target.dead) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * simDt;
      if (dist > 0.001) {
        p.angle = Math.atan2(dy, dx);
      }

      if (dist <= step) {
        // Impact
        if (p.splashRadius > 0) {
          addParticles(p.tx, p.ty, p.color, p.type === 'cannon' ? 18 : 12);
          state.shockwaves.push({
            x: p.tx,
            y: p.ty,
            maxRadius: p.splashRadius,
            color: p.type === 'cannon' ? '#fb923c' : '#67e8f9',
            life: 0.28,
            maxLife: 0.28
          });
          for (const e of state.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - p.tx, e.y - p.ty);
            if (d <= p.splashRadius) {
              damageEnemy(e, p.damage);
              if (p.slowDuration > 0) {
                e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
                e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
              }
            }
          }
        } else if (p.target && !p.target.dead) {
          damageEnemy(p.target, p.damage);
          addParticles(p.tx, p.ty, p.color, 6);
        }
        state.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }

    // Cleanup dead enemies
    state.enemies = state.enemies.filter((e) => !e.dead);

    // Update beams, shockwaves, particles, floating texts
    for (let i = state.beams.length - 1; i >= 0; i--) {
      state.beams[i].life -= simDt;
      if (state.beams[i].life <= 0) state.beams.splice(i, 1);
    }

    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      state.shockwaves[i].life -= simDt;
      if (state.shockwaves[i].life <= 0) state.shockwaves.splice(i, 1);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * simDt;
      pt.y += pt.vy * simDt;
      pt.life -= simDt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 26 * simDt;
      ft.life -= simDt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    // Check wave completion
    if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      state.waveActive = false;
      const bonus = 20 + state.wave * 5;
      state.gold += bonus;
      state.score += bonus * 2;
      addFloatingText(canvas.width / 2, 70, `Gelombang Selesai! +${bonus} Emas`, '#34d399');

      if (!state.endless && state.wave >= CFG.WAVES.length) {
        triggerEndScreen(true);
        return;
      }
    }

    syncUI();
  }

  function drawOctagonBase(x, y, radius, fillColor, strokeColor, lineWidth) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = x + Math.cos(a) * radius;
      const py = y + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  function drawTower(tower, nowSec) {
    const base = CFG.TOWERS[tower.type];
    const isSelected = tower === state.selectedPlacedTower;
    const strokeCol = isSelected ? '#ffffff' : (tower.level === 3 ? '#fbbf24' : base.color);
    const strokeW = isSelected ? 3 : 2;
    const recoil = tower.recoil || 0;

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(tower.x, tower.y + 4, 23, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base platform
    drawOctagonBase(tower.x, tower.y, 22, '#0f172a', strokeCol, strokeW);
    drawOctagonBase(tower.x, tower.y, 16, '#1e293b', 'rgba(255,255,255,0.08)', 1);

    ctx.save();
    ctx.translate(tower.x, tower.y);

    if (tower.type === 'archer') {
      ctx.rotate(tower.angle || 0);
      const stats = getTowerStats(tower);
      const maxCd = 1 / stats.fireRate;
      const drawProgress = Math.max(0, Math.min(1, 1 - tower.cooldown / maxCd));
      const pull = recoil > 0.1 ? (1 - recoil) * 3 : 4 + drawProgress * 6;

      // Ranger cloak / shoulders
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bow limbs (curved)
      ctx.strokeStyle = tower.level >= 2 ? '#fbbf24' : '#38bdf8';
      ctx.lineWidth = tower.level === 3 ? 3.5 : 2.8;
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.quadraticCurveTo(16, 0, 6, 15);
      ctx.stroke();

      // Bowstring
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.lineTo(6 - pull, 0);
      ctx.lineTo(6, 15);
      ctx.stroke();

      // Nocked arrow when nearly ready
      if (recoil < 0.35) {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6 - pull, 0);
        ctx.lineTo(20 - pull * 0.4, 0);
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(23 - pull * 0.4, 0);
        ctx.lineTo(17 - pull * 0.4, -3.5);
        ctx.lineTo(17 - pull * 0.4, 3.5);
        ctx.closePath();
        ctx.fill();
      }

      // Hooded head
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(-1, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(2, 0, 3.5, -0.8, 0.8);
      ctx.fill();
    } else if (tower.type === 'cannon') {
      ctx.rotate(tower.angle || 0);
      const kick = recoil * 7;

      // Heavy turret carriage
      ctx.fillStyle = '#334155';
      ctx.fillRect(-11, -11, 20, 22);
      ctx.strokeStyle = tower.level >= 2 ? '#fbbf24' : '#f97316';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-11, -11, 20, 22);

      // Cannon barrel(s) with recoil slide
      const drawBarrel = (yOffset, width) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-4 - kick, yOffset - width / 2, 26, width);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-4 - kick, yOffset - width / 2, 26, width);
        // Muzzle ring
        ctx.fillStyle = '#f97316';
        ctx.fillRect(18 - kick, yOffset - width / 2 - 1, 5, width + 2);
      };

      if (tower.level >= 3) {
        drawBarrel(-5.5, 7);
        drawBarrel(5.5, 7);
      } else {
        drawBarrel(0, tower.level === 2 ? 12 : 10);
      }

      // Turret hatch
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(-3 - kick * 0.3, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Muzzle flash
      if ((tower.flash || 0) > 0.1) {
        ctx.fillStyle = `rgba(251, 146, 60, ${tower.flash})`;
        ctx.beginPath();
        ctx.arc(25 - kick, 0, 8 * tower.flash + 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tower.type === 'frost') {
      const pulse = Math.sin(nowSec * 4) * 1.5;
      ctx.fillStyle = '#0891b2';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + nowSec * 0.6;
        const r = 12 + pulse + (i % 2 === 0 ? 3 : -1);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#cffafe';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (tower.type === 'tesla') {
      // Copper/violet coil rings
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();

      const glow = 6 + Math.sin(nowSec * 8) * 1.8 + (tower.flash || 0) * 4;
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.arc(0, 0, glow, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();

    // Level stars
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★'.repeat(tower.level), tower.x, tower.y + 23);
  }

  function render() {
    const nowSec = performance.now() / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw pre-rendered realistic garden & cobblestone road background
    ctx.drawImage(terrainCanvas, 0, 0);

    // Subtle warm path guide line
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.14)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    pixelWaypoints.forEach((wp, idx) => {
      if (idx === 0) ctx.moveTo(wp.x, wp.y);
      else ctx.lineTo(wp.x, wp.y);
    });
    ctx.stroke();
    ctx.restore();

    // Draw Spawn Portal & Base
    const spawnWp = pixelWaypoints[0];
    ctx.fillStyle = '#ef444433';
    ctx.beginPath();
    ctx.arc(spawnWp.x, spawnWp.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌀', spawnWp.x, spawnWp.y);

    const baseWp = pixelWaypoints[pixelWaypoints.length - 1];
    ctx.fillStyle = '#38bdf833';
    ctx.beginPath();
    ctx.arc(baseWp.x, baseWp.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('🏰', baseWp.x, baseWp.y);

    // Placement preview on hover
    if (state.hoverTile && state.selectedShopTower && state.started && !state.gameOver) {
      const { col, row } = state.hoverTile;
      const tpl = CFG.TOWERS[state.selectedShopTower];
      const canBuild = isBuildable(col, row) && state.gold >= tpl.cost;
      const cx = col * CFG.TILE_SIZE + CFG.TILE_SIZE / 2;
      const cy = row * CFG.TILE_SIZE + CFG.TILE_SIZE / 2;

      ctx.fillStyle = canBuild ? 'rgba(52, 211, 153, 0.22)' : 'rgba(244, 63, 94, 0.25)';
      ctx.fillRect(col * CFG.TILE_SIZE, row * CFG.TILE_SIZE, CFG.TILE_SIZE, CFG.TILE_SIZE);

      ctx.strokeStyle = canBuild ? 'rgba(52, 211, 153, 0.7)' : 'rgba(244, 63, 94, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, tpl.range, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Selected placed tower range
    if (state.selectedPlacedTower) {
      const t = state.selectedPlacedTower;
      const stats = getTowerStats(t);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.beginPath();
      ctx.arc(t.x, t.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Draw towers
    for (const tower of state.towers) {
      drawTower(tower, nowSec);
    }

    // Draw enemies
    for (const e of state.enemies) {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : (e.slowTimer > 0 ? '#67e8f9' : e.color);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // HP bar
      const barW = e.radius * 2.2;
      const barH = 5;
      const bx = e.x - barW / 2;
      const by = e.y - e.radius - 10;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#34d399' : '#f43f5e';
      ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), barH);
    }

    // Draw projectiles
    for (const p of state.projectiles) {
      if (p.type === 'archer') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        // Motion trail
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-4, 0);
        ctx.stroke();
        // Arrow shaft
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        // Arrowhead
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(4, -3.5);
        ctx.lineTo(4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'cannon') {
        const traveled = Math.hypot(p.x - (p.startX || p.x), p.y - (p.startY || p.y));
        const prog = Math.min(1, traveled / Math.max(1, p.totalDist || 1));
        const arcHeight = Math.sin(prog * Math.PI) * 26;

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 6, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bomb body elevated by arc
        const by = p.y - arcHeight;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(p.x, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glowing fuse spark
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(p.x + 2, by - 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw shockwaves
    for (const sw of state.shockwaves) {
      const progress = 1 - sw.life / sw.maxLife;
      const r = 10 + (sw.maxRadius - 10) * progress;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (sw.life / sw.maxLife) * 0.75);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw lightning beams
    for (const b of state.beams) {
      ctx.save();
      ctx.globalAlpha = b.life / b.maxLife;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      b.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Draw particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw floating texts
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Canvas interactions
  function getTileFromMouse(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (evt.clientX - rect.left) * scaleX;
    const y = (evt.clientY - rect.top) * scaleY;
    return {
      col: Math.floor(x / CFG.TILE_SIZE),
      row: Math.floor(y / CFG.TILE_SIZE)
    };
  }

  canvas.addEventListener('mousemove', (evt) => {
    state.hoverTile = getTileFromMouse(evt);
  });

  canvas.addEventListener('mouseleave', () => {
    state.hoverTile = null;
  });

  canvas.addEventListener('click', (evt) => {
    if (!state.started || state.gameOver) return;
    const { col, row } = getTileFromMouse(evt);

    // Check if clicked on an existing tower
    const existing = state.towers.find((t) => t.col === col && t.row === row);
    if (existing) {
      state.selectedPlacedTower = existing;
      state.selectedShopTower = null;
      syncUI();
      return;
    }

    // Build selected tower
    if (state.selectedShopTower) {
      const tpl = CFG.TOWERS[state.selectedShopTower];
      if (!isBuildable(col, row)) {
        addFloatingText(col * CFG.TILE_SIZE + 32, row * CFG.TILE_SIZE + 24, 'Tidak bisa dibangun!', '#f43f5e');
        return;
      }
      if (state.gold < tpl.cost) {
        addFloatingText(col * CFG.TILE_SIZE + 32, row * CFG.TILE_SIZE + 24, 'Emas kurang!', '#f43f5e');
        return;
      }

      state.gold -= tpl.cost;
      const newTower = {
        type: tpl.id,
        col,
        row,
        x: col * CFG.TILE_SIZE + CFG.TILE_SIZE / 2,
        y: row * CFG.TILE_SIZE + CFG.TILE_SIZE / 2,
        level: 1,
        totalInvested: tpl.cost,
        cooldown: 0,
        angle: 0,
        targetMode: 'first'
      };
      state.towers.push(newTower);
      state.selectedPlacedTower = newTower;
      SFX.build();
      addParticles(newTower.x, newTower.y, tpl.color, 10);
      syncUI();
      return;
    }

    state.selectedPlacedTower = null;
    syncUI();
  });

  // Inspector & Control buttons
  btnDeselect.addEventListener('click', () => {
    state.selectedPlacedTower = null;
    syncUI();
  });

  inspTarget.addEventListener('change', () => {
    if (state.selectedPlacedTower) {
      state.selectedPlacedTower.targetMode = inspTarget.value;
    }
  });

  btnUpgrade.addEventListener('click', () => {
    const t = state.selectedPlacedTower;
    if (!t) return;
    const stats = getTowerStats(t);
    if (stats.upgradeCost === null || state.gold < stats.upgradeCost) return;
    state.gold -= stats.upgradeCost;
    t.totalInvested += stats.upgradeCost;
    t.level += 1;
    SFX.upgrade();
    addParticles(t.x, t.y, '#fbbf24', 12);
    addFloatingText(t.x, t.y - 20, `Level ${t.level}!`, '#38bdf8');
    syncUI();
  });

  btnSell.addEventListener('click', () => {
    const t = state.selectedPlacedTower;
    if (!t) return;
    const stats = getTowerStats(t);
    state.gold += stats.sellValue;
    state.towers = state.towers.filter((item) => item !== t);
    state.selectedPlacedTower = null;
    SFX.sell();
    addFloatingText(t.x, t.y - 16, `+${stats.sellValue} Emas`, '#fbbf24');
    syncUI();
  });

  btnStartWave.addEventListener('click', startNextWave);

  btnSpeed.addEventListener('click', () => {
    state.speed = state.speed === 1 ? 2 : 1;
    syncUI();
  });

  btnPause.addEventListener('click', () => {
    if (!state.started || state.gameOver) return;
    state.paused = !state.paused;
    syncUI();
  });

  btnSound.addEventListener('click', () => {
    SFX.enabled = !SFX.enabled;
    syncUI();
  });

  btnOverlayAction.addEventListener('click', resetGame);

  btnEndless.addEventListener('click', () => {
    state.endless = true;
    state.victory = false;
    overlay.classList.add('hidden');
    btnEndless.classList.add('hidden');
    showBanner('Mode Endless Aktif!');
    syncUI();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (evt) => {
    if (evt.key === '1') selectShopTower('archer');
    else if (evt.key === '2') selectShopTower('cannon');
    else if (evt.key === '3') selectShopTower('frost');
    else if (evt.key === '4') selectShopTower('tesla');
    else if (evt.key === 'Escape') {
      state.selectedShopTower = null;
      state.selectedPlacedTower = null;
      syncUI();
    } else if (evt.key === 'p' || evt.key === 'P') {
      if (state.started && !state.gameOver) {
        state.paused = !state.paused;
        syncUI();
      }
    } else if (evt.code === 'Space') {
      if (state.started && !state.gameOver && !state.waveActive) {
        evt.preventDefault();
        startNextWave();
      }
    }
  });

  buildShopUI();
  syncUI();
  requestAnimationFrame(loop);
})();
