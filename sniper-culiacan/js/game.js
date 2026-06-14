'use strict';

// ── STATE ──────────────────────────────────────────────────────────────────
const state = {
  selectedChar: null,
  currentMission: 0,
  unlockedMissions: 1,
  totalScore: 0,
  missionActive: false,
};

const CHARS = {
  mermas: {
    name: 'SGT. MERMAS',
    emoji: '🪖',
    color: '#00ff88',
    specialAbility: 'CAMUFLAJE TÁCTICO',
    timeBonus: 15,
    ammo: 6,
  },
  toto: {
    name: 'MR. TOTO',
    emoji: '🕶️',
    color: '#ff2244',
    specialAbility: 'DISPARO ÉLITE',
    timeBonus: 0,
    ammo: 5,
    damageBonus: true,
  },
};

const MISSIONS = [
  {
    id: 0,
    title: 'TECHO GARMENDIA',
    objective: '🎯 ELIMINA AL OBJETIVO ANTES QUE ESCAPE',
    time: 60,
    targetCount: 5,
    enemyCount: 5,
    camouflage: false,
    bgColor: '#060d14',
    buildingColor: '#1a2030',
    description: 'Objetivo neutralizado. Culiacán respira.',
  },
  {
    id: 1,
    title: 'CAMUFLAJE EN LA LOMITA',
    objective: '🌿 PERMANECE OCULTO — ELIMINA 3 VIGÍAS',
    time: 75,
    targetCount: 3,
    enemyCount: 3,
    camouflage: true,
    bgColor: '#060f08',
    buildingColor: '#1a3020',
    description: 'Vigías eliminados. El cerro es tuyo.',
  },
  {
    id: 2,
    title: 'OPERATIVO BOULEVARD',
    objective: '🚗 DETÉN EL CONVOY — 60 SEGUNDOS',
    time: 60,
    targetCount: 7,
    enemyCount: 7,
    camouflage: false,
    bgColor: '#140a06',
    buildingColor: '#302015',
    description: 'Convoy detenido. El jefe no pudo escapar.',
  },
  {
    id: 3,
    title: 'LA CÚPULA',
    objective: '💀 ELIMINA AL JEFE DEL CARTEL',
    time: 45,
    targetCount: 4,
    enemyCount: 4,
    camouflage: false,
    bgColor: '#100614',
    buildingColor: '#251535',
    description: 'El jefe cayó. Operación completada.',
  },
];

// ── GAME VARIABLES ─────────────────────────────────────────────────────────
let canvas, ctx;
let targets = [];
let timer, timerVal;
let shots = 0, hits = 0, score = 0;
let ammoLeft = 5;
let camLevel = 100;
let missionData = null;
let animFrame = null;
let scopeX = 0, scopeY = 0;
let isDragging = false;
let lastTouch = null;

// ── SCREENS ────────────────────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  el.classList.add('active');
}

// ── CHARACTER SELECT ───────────────────────────────────────────────────────
function selectChar(id) {
  state.selectedChar = id;
  const char = CHARS[id];

  // Update mission screen
  document.getElementById('mission-agent-name').textContent = char.name;

  const strip = document.getElementById('agent-strip');
  strip.innerHTML = `
    <span class="agent-emoji">${char.emoji}</span>
    <div>
      <div class="agent-label">${char.name}</div>
      <div style="font-size:0.7rem;color:#556;">HAB. ESPECIAL: ${char.specialAbility}</div>
    </div>
  `;

  // Update mission locks
  updateMissionCards();
  showScreen('screen-missions');
}

function updateMissionCards() {
  const cards = document.querySelectorAll('.mission-card');
  cards.forEach((card, i) => {
    if (i < state.unlockedMissions) {
      card.classList.remove('locked');
      card.classList.add('unlocked');
      card.querySelector('.mission-num').style.color = '#334';
    }
  });
}

function checkLock(idx) {
  if (idx >= state.unlockedMissions) {
    showToast('🔒 COMPLETA LA MISIÓN ANTERIOR PRIMERO');
  }
}

function showToast(msg) {
  const t = document.createElement('div');
  t.style.cssText = `
    position:fixed;bottom:5rem;left:50%;transform:translateX(-50%);
    background:#1a2030;border:1px solid #334;border-radius:4px;
    padding:.6rem 1.2rem;font-size:.75rem;color:#aab;letter-spacing:1px;
    z-index:999;pointer-events:none;
  `;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2000);
}

// ── MISSION START ──────────────────────────────────────────────────────────
function startMission(idx) {
  if (idx >= state.unlockedMissions) { checkLock(idx); return; }

  state.currentMission = idx;
  missionData = MISSIONS[idx];
  const char = CHARS[state.selectedChar];

  shots = 0; hits = 0; score = 0;
  ammoLeft = char.ammo + (idx * 1);
  timerVal = missionData.time + char.timeBonus;
  camLevel = 100;

  showScreen('screen-game');

  // HUD
  document.getElementById('hud-agent').textContent = char.emoji + ' ' + char.name;
  document.getElementById('hud-mission').textContent = 'M' + (idx + 1) + ': ' + missionData.title;
  document.getElementById('hud-ammo').textContent = '🔫 ' + ammoLeft;
  document.getElementById('hud-score').textContent = '⭐ 0';
  document.getElementById('hud-timer').textContent = '⏱ ' + timerVal;
  document.getElementById('mission-objective').textContent = missionData.objective;

  const camEl = document.getElementById('camouflage-meter');
  if (missionData.camouflage) camEl.classList.remove('hidden');
  else camEl.classList.add('hidden');

  initCanvas();
  spawnTargets();
  startTimer();
  addFireButton();
  addScopeControls();
  state.missionActive = true;
}

// ── CANVAS ─────────────────────────────────────────────────────────────────
function initCanvas() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  const area = document.getElementById('game-area');
  canvas.width = area.clientWidth;
  canvas.height = area.clientHeight;
  scopeX = canvas.width / 2;
  scopeY = canvas.height / 2;
  if (animFrame) cancelAnimationFrame(animFrame);
  gameLoop();
}

function gameLoop() {
  if (!state.missionActive) return;
  drawScene();
  animFrame = requestAnimationFrame(gameLoop);
}

function drawScene() {
  const m = missionData;
  ctx.fillStyle = m.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Stars / sky
  if (!m.camouflage) {
    for (let i = 0; i < 40; i++) {
      const sx = (i * 137 + 50) % canvas.width;
      const sy = (i * 89 + 20) % (canvas.height * 0.5);
      ctx.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.1})`;
      ctx.fillRect(sx, sy, 1, 1);
    }
  } else {
    // Green hills for camouflage mission
    ctx.fillStyle = '#0d2010';
    ctx.beginPath();
    ctx.moveTo(0, canvas.height * 0.45);
    ctx.quadraticCurveTo(canvas.width * 0.3, canvas.height * 0.25, canvas.width * 0.6, canvas.height * 0.42);
    ctx.quadraticCurveTo(canvas.width * 0.8, canvas.height * 0.55, canvas.width, canvas.height * 0.4);
    ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height);
    ctx.fill();
  }

  // Buildings / rooftops
  const buildings = [
    { x: 0,              w: canvas.width * 0.18, h: canvas.height * 0.35 },
    { x: canvas.width * 0.2, w: canvas.width * 0.22, h: canvas.height * 0.45 },
    { x: canvas.width * 0.44, w: canvas.width * 0.15, h: canvas.height * 0.3 },
    { x: canvas.width * 0.62, w: canvas.width * 0.2, h: canvas.height * 0.5 },
    { x: canvas.width * 0.84, w: canvas.width * 0.16, h: canvas.height * 0.38 },
  ];
  buildings.forEach(b => {
    const y = canvas.height - b.h;
    ctx.fillStyle = m.buildingColor;
    ctx.fillRect(b.x, y, b.w, b.h);
    // Windows
    ctx.fillStyle = 'rgba(255,220,100,0.15)';
    for (let wy = y + 10; wy < canvas.height - 10; wy += 18) {
      for (let wx = b.x + 6; wx < b.x + b.w - 6; wx += 14) {
        if (Math.random() > 0.3) ctx.fillRect(wx, wy, 8, 10);
      }
    }
    // Rooftop line
    ctx.fillStyle = 'rgba(0,255,136,0.12)';
    ctx.fillRect(b.x, y, b.w, 2);
  });

  // Ground
  ctx.fillStyle = m.camouflage ? '#0a1a0c' : '#0d1117';
  ctx.fillRect(0, canvas.height * 0.85, canvas.width, canvas.height * 0.15);

  // Targets
  targets.forEach(t => {
    if (!t.alive) return;
    t.x += t.vx;
    if (t.x < 0 || t.x > canvas.width - t.w) t.vx *= -1;

    // Enemy silhouette
    const grd = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
    grd.addColorStop(0, t.isMain ? '#ff4060' : '#cc3050');
    grd.addColorStop(1, t.isMain ? '#880020' : '#440010');
    ctx.fillStyle = grd;

    // Body
    ctx.beginPath();
    ctx.ellipse(t.x + t.w / 2, t.y + t.h * 0.2, t.w * 0.22, t.h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(t.x + t.w * 0.3, t.y + t.h * 0.35, t.w * 0.4, t.h * 0.45);

    // Main target indicator
    if (t.isMain) {
      ctx.strokeStyle = 'rgba(255,200,0,0.8)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(t.x - 4, t.y - 4, t.w + 8, t.h + 8);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffcc00';
      ctx.font = '10px Rajdhani';
      ctx.fillText('⬛ OBJETIVO', t.x, t.y - 8);
    }

    // Health bar
    ctx.fillStyle = '#300';
    ctx.fillRect(t.x, t.y - 6, t.w, 3);
    ctx.fillStyle = '#f00';
    ctx.fillRect(t.x, t.y - 6, t.w * (t.hp / t.maxHp), 3);
  });
}

// ── TARGETS ────────────────────────────────────────────────────────────────
function spawnTargets() {
  targets = [];
  const m = missionData;
  const floorY = canvas.height * 0.85;
  const roofYs = [
    canvas.height - canvas.height * 0.35 - 30,
    canvas.height - canvas.height * 0.45 - 30,
    canvas.height - canvas.height * 0.3  - 30,
    canvas.height - canvas.height * 0.5  - 30,
    canvas.height - canvas.height * 0.38 - 30,
  ];

  for (let i = 0; i < m.targetCount; i++) {
    const onRoof = Math.random() > 0.3;
    const ri = i % 5;
    const y = onRoof ? roofYs[ri] : floorY - 40;
    const w = 28, h = 40;
    const x = 30 + Math.random() * (canvas.width - 80);
    targets.push({
      x, y, w, h,
      vx: (Math.random() > 0.5 ? 1 : -1) * (0.5 + Math.random() * 1.5),
      alive: true,
      hp: m.id === 3 && i === 0 ? 3 : 1,
      maxHp: m.id === 3 && i === 0 ? 3 : 1,
      isMain: m.id === 3 && i === 0,
    });
  }
}

// ── CONTROLS ───────────────────────────────────────────────────────────────
function addScopeControls() {
  // Remove old listeners
  const area = document.getElementById('game-area');
  area.replaceWith(area.cloneNode(true));
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');

  const gameArea = document.getElementById('game-area');
  gameArea.addEventListener('touchstart', onTouchStart, { passive: false });
  gameArea.addEventListener('touchmove', onTouchMove,  { passive: false });
  gameArea.addEventListener('touchend', onTouchEnd,    { passive: false });
}

function onTouchStart(e) {
  e.preventDefault();
  isDragging = true;
  const t = e.touches[0];
  lastTouch = { x: t.clientX, y: t.clientY };
}
function onTouchMove(e) {
  e.preventDefault();
  if (!isDragging || !lastTouch) return;
  const t = e.touches[0];
  const dx = t.clientX - lastTouch.x;
  const dy = t.clientY - lastTouch.y;
  lastTouch = { x: t.clientX, y: t.clientY };

  scopeX = Math.max(0, Math.min(canvas.width,  scopeX + dx * 1.2));
  scopeY = Math.max(0, Math.min(canvas.height, scopeY + dy * 1.2));

  // Move scope overlay
  const ring = document.getElementById('scope-ring');
  const overlay = document.getElementById('scope-overlay');
  const bounds = overlay.getBoundingClientRect();
  ring.style.position = 'absolute';
  ring.style.left = (scopeX - ring.offsetWidth / 2) + 'px';
  ring.style.top  = (scopeY - ring.offsetHeight / 2) + 'px';
  ring.style.transform = '';

  // Camouflage: moving reduces camo
  if (missionData.camouflage) {
    camLevel = Math.max(0, camLevel - 0.5);
    updateCamoMeter();
    if (camLevel <= 0) missionFail('¡Te detectaron! Camuflaje comprometido.');
  }
}
function onTouchEnd(e) { isDragging = false; }

function addFireButton() {
  let old = document.getElementById('fire-btn');
  if (old) old.remove();
  const btn = document.createElement('button');
  btn.id = 'fire-btn';
  btn.textContent = '🔫';
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); fireShot(); });
  document.body.appendChild(btn);

  let hint = document.getElementById('move-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'move-hint';
    hint.innerHTML = '👆 ARRASTRA<br>PARA APUNTAR';
    document.body.appendChild(hint);
  }
}

// ── FIRE ───────────────────────────────────────────────────────────────────
function fireShot() {
  if (!state.missionActive || ammoLeft <= 0) return;
  ammoLeft--;
  shots++;
  document.getElementById('hud-ammo').textContent = '🔫 ' + ammoLeft;

  let hit = false;
  const sx = scopeX, sy = scopeY;

  targets.forEach(t => {
    if (!t.alive) return;
    if (sx >= t.x && sx <= t.x + t.w && sy >= t.y && sy <= t.y + t.h) {
      t.hp--;
      if (t.hp <= 0) {
        t.alive = false;
        hits++;
        const bonus = t.isMain ? 500 : 200;
        score += bonus;
        document.getElementById('hud-score').textContent = '⭐ ' + score;
        showFeedback(t.isMain ? '💥 OBJETIVO!' : '✅ ELIMINADO');
      } else {
        showFeedback('🩸 HIT');
      }
      hit = true;

      // Camouflage recovers on kill
      if (missionData.camouflage) {
        camLevel = Math.min(100, camLevel + 20);
        updateCamoMeter();
      }
    }
  });

  if (!hit) showFeedback('❌ FALLO');

  const alive = targets.filter(t => t.alive).length;
  if (alive === 0) missionSuccess();
  else if (ammoLeft <= 0) missionFail('Sin munición. El objetivo escapó.');
}

function showFeedback(msg) {
  const el = document.getElementById('shot-feedback');
  el.textContent = msg;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  requestAnimationFrame(() => {
    el.style.animation = 'feedbackPop 0.6s ease forwards';
  });
  setTimeout(() => el.classList.add('hidden'), 650);
}

// ── TIMER ──────────────────────────────────────────────────────────────────
function startTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    timerVal--;
    const el = document.getElementById('hud-timer');
    el.textContent = '⏱ ' + timerVal;
    el.style.color = timerVal <= 10 ? '#ff4444' : 'var(--green)';
    if (timerVal <= 0) missionFail('Se acabó el tiempo. Objetivo no neutralizado.');
  }, 1000);
}

// ── CAMUFLAJE ──────────────────────────────────────────────────────────────
function updateCamoMeter() {
  const fill = document.getElementById('cam-fill');
  fill.style.width = camLevel + '%';
  fill.style.background = camLevel > 50 ? 'var(--green)' : camLevel > 20 ? 'var(--gold)' : 'var(--red)';
}

// ── WIN / LOSE ─────────────────────────────────────────────────────────────
function endMission() {
  state.missionActive = false;
  clearInterval(timer);
  cancelAnimationFrame(animFrame);
  const fb = document.getElementById('fire-btn');
  if (fb) fb.remove();
  const mh = document.getElementById('move-hint');
  if (mh) mh.remove();
}

function missionSuccess() {
  endMission();
  state.unlockedMissions = Math.max(state.unlockedMissions, state.currentMission + 2);
  state.totalScore += score;

  const timeBonus = timerVal * 10;
  const acc = shots > 0 ? Math.round((hits / shots) * 100) : 0;
  const total = score + timeBonus;

  document.getElementById('result-icon').textContent = '🎯';
  document.getElementById('result-title').textContent = 'MISIÓN COMPLETADA';
  document.getElementById('result-desc').textContent = missionData.description;
  document.getElementById('r-shots').textContent = shots;
  document.getElementById('r-acc').textContent = acc + '%';
  document.getElementById('r-score').textContent = total;
  showScreen('screen-result');
}

function missionFail(reason) {
  endMission();
  document.getElementById('go-desc').textContent = reason;
  showScreen('screen-gameover');
}

function nextMission() {
  const next = state.currentMission + 1;
  if (next < MISSIONS.length) startMission(next);
  else {
    showScreen('screen-missions');
    showToast('🏆 ¡TODAS LAS MISIONES COMPLETADAS!');
  }
}

function retryMission() { startMission(state.currentMission); }

// ── SERVICE WORKER REGISTER ────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
