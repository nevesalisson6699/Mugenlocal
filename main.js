/**
 * MUGEN: BATTLEWORLD — Orquestrador Principal (v0.6.3-beta)
 */

import { ROSTER, COMING_SOON_SLOTS, ROSTER_MAP } from './roster/index.js';
import { InputManager } from './engine/input.js';
import { AudioEngine } from './engine/audio.js';
import { CutsceneEngine } from './engine/cutscene.js';
import { BattleEngine, FIXED_DT } from './engine/game.js';
import { NetplayClient } from './engine/netplay.js';
import { drawFighterPortrait } from './engine/charArt.js';
import { spriteLoader } from './engine/spriteLoader.js';
import { DeadpoolEasterEgg } from './engine/deadpoolEasterEgg.js';

const SETTINGS_KEY = 'mugen_battleworld_settings';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Kick off plug-and-play PNG sprite manifest load (empty manifest -> zero 404s)
const spriteManifestPromise = spriteLoader.init();

const screens = {
  boot: document.getElementById('screen-boot'),
  menu: document.getElementById('screen-menu'),
  mode: document.getElementById('screen-mode'),
  tutorial: document.getElementById('screen-tutorial'),
  online: document.getElementById('screen-online'),
  select: document.getElementById('screen-select'),
};
const modals = {
  victory: document.getElementById('victory-modal'),
  pause: document.getElementById('pause-modal'),
  options: document.getElementById('options-modal'),
};

const input = new InputManager();
const audio = new AudioEngine();
const cutscene = new CutsceneEngine(audio);
const battle = new BattleEngine(audio);
const netplay = new NetplayClient();
const deadpoolEasterEgg = new DeadpoolEasterEgg(audio);
deadpoolEasterEgg.load();
const audioMuteButton = document.getElementById('btn-audio-mute');

function syncAudioMuteButton() {
  if (!audioMuteButton) return;
  const muted = audio.settings.muted;
  audioMuteButton.textContent = muted ? '🔇' : '🔊';
  audioMuteButton.title = muted ? 'Ativar som' : 'Silenciar som';
  audioMuteButton.setAttribute('aria-label', audioMuteButton.title);
  audioMuteButton.setAttribute('aria-pressed', String(muted));
  const option = document.getElementById('opt-audio-muted');
  if (option) option.checked = muted;
}

syncAudioMuteButton();

const app = {
  screen: 'BOOT', // BOOT | CUTSCENE | MENU | MODE | TUTORIAL | ONLINE | SELECT | BATTLE | VICTORY
  activeModal: null, // null | 'pause' | 'options' | 'victory'
  modalReturnTo: null, // null | 'pause'
  tutorialReturnTo: 'select', // 'select' | 'select-back' | 'pause'
  menuFocusIndex: 0,
  mode: 'ai', // ai | local2p
  difficulty: 'normal',
  p1Index: 0, // goku
  p2Index: 3, // hulk
  lastWinnerDef: ROSTER[0],
  selectTurn: 0,
  animTime: 0,
};

const menuButtons = Array.from(document.querySelectorAll('#main-menu-nav .arcade-btn'));
function updateMenuFocus() {
  menuButtons.forEach((btn, i) => btn.classList.toggle('is-focused', i === app.menuFocusIndex));
}
menuButtons.forEach((btn, i) => {
  btn.addEventListener('mouseenter', () => {
    app.menuFocusIndex = i;
    updateMenuFocus();
  });
});

// Clean Modal Manager — guarantees two modals are NEVER visible at once
function closeAllModals() {
  Object.values(modals).forEach((el) => el.classList.add('hidden'));
  app.activeModal = null;
  app.modalReturnTo = null;
}

function openModal(name, returnTo = null) {
  Object.entries(modals).forEach(([k, el]) => {
    el.classList.toggle('hidden', k !== name);
  });
  app.activeModal = name;
  app.modalReturnTo = returnTo;
  if (name === 'options') {
    syncOptionsUI();
  }
  if (app.screen === 'BATTLE' && (name === 'pause' || name === 'options')) {
    battle.setPaused(true);
  }
}

function closeModal() {
  const prev = app.activeModal;
  const ret = app.modalReturnTo;
  if (!prev) return;

  if (prev === 'options' && ret === 'pause') {
    audio.playSfx('menuBack');
    openModal('pause', null);
    return;
  }

  closeAllModals();
  if (prev === 'options' || prev === 'pause') {
    audio.playSfx('menuBack');
    if (app.screen === 'BATTLE') {
      battle.setPaused(false);
    }
  }
}

// Load persisted preferences
function loadPrefs() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.difficulty) app.difficulty = data.difficulty;
    if (typeof data.showFps === 'boolean') battle.showFps = data.showFps;
    if (typeof data.debugHitboxes === 'boolean') battle.debugHitboxes = data.debugHitboxes;
  } catch {
    // ignore
  }
}

function savePrefs() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const prev = raw ? JSON.parse(raw) : {};
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        ...prev,
        difficulty: app.difficulty,
        showFps: battle.showFps,
        debugHitboxes: battle.debugHitboxes,
      })
    );
  } catch {
    // ignore
  }
}

loadPrefs();

// Load version badge & footer readout
fetch('./version.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((v) => {
    if (v && v.version) {
      const txt = `v${v.version}`;
      const badge = document.getElementById('version-badge');
      const footer = document.getElementById('menu-version-footer');
      if (badge) badge.textContent = txt;
      if (footer) footer.textContent = txt;
    }
  })
  .catch(() => {});

// Screen transitions
function showScreen(name) {
  app.screen = name;
  deadpoolEasterEgg.hide();
  closeAllModals();
  if (name !== 'TUTORIAL' || app.tutorialReturnTo !== 'pause') {
    battle.setPaused(false);
  }

  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('hidden', k !== name.toLowerCase());
  });

  if (name === 'CUTSCENE') {
    cutscene.start();
  } else if (name === 'MENU' || name === 'MODE' || name === 'TUTORIAL' || name === 'ONLINE' || name === 'SELECT') {
    audio.setBattleIntensity(false);
    audio.setMusicTrack('menu');
  }

  if (name === 'MENU') {
    updateMenuFocus();
  }

  if (name === 'TUTORIAL') {
    const modeLabel = app.mode === 'ai' ? '1P vs CPU' : 'LOCAL 2P';
    document.getElementById('tutorial-mode-badge').textContent = modeLabel;
    document.getElementById('tut-sec-tag').textContent = app.mode === 'ai' ? 'PAD' : '2P';
    document.getElementById('tut-sec-heading').textContent =
      app.mode === 'ai' ? 'GAMEPAD & TECLADO 2P' : 'TECLADO 2P & GAMEPAD';
    const contBtn = document.getElementById('btn-tutorial-continue');
    if (contBtn) {
      contBtn.textContent = app.tutorialReturnTo === 'pause' ? 'VOLTAR À PAUSA ▶' : 'CONTINUAR ▶';
    }
  }

  if (name === 'SELECT') {
    document.getElementById('select-mode-badge').textContent =
      app.mode === 'ai' ? `1P vs CPU (${app.difficulty.toUpperCase()})` : 'LOCAL 2P';
    document.getElementById('p2-side-label').textContent = app.mode === 'ai' ? 'CPU' : '2P';
    document.getElementById('select-status').textContent =
      app.mode === 'ai'
        ? 'J Soco • K Chute • I Defesa • L Poder • P Especial • Espaço Carregar'
        : 'P1: WASD + J/K/I/L/P • P2: Setas + Num1-5 • Clique/Enter: LUTAR!';
    renderRosterGrid();
    updateSelectInfo();
  }
}

function syncOptionsUI() {
  const mv = Math.round(audio.settings.master * 100);
  const sv = Math.round(audio.settings.sfx * 100);
  const muv = Math.round(audio.settings.music * 100);
  document.getElementById('opt-vol-master').value = String(mv);
  document.getElementById('opt-vol-master-val').textContent = `${mv}%`;
  document.getElementById('opt-vol-sfx').value = String(sv);
  document.getElementById('opt-vol-sfx-val').textContent = `${sv}%`;
  document.getElementById('opt-vol-music').value = String(muv);
  document.getElementById('opt-vol-music-val').textContent = `${muv}%`;
  document.getElementById('opt-audio-muted').checked = audio.settings.muted;
  document.getElementById('opt-show-fps').checked = battle.showFps;
  document.getElementById('opt-debug-hitboxes').checked = battle.debugHitboxes;

  document.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.diff === app.difficulty);
  });

  const pads = input.getConnectedGamepads();
  document.getElementById('gamepad-status').textContent =
    pads.length > 0
      ? `Controles conectados: ${pads.map((p) => `#${p.index + 1} (${p.id.slice(0, 28)})`).join(', ')}`
      : 'Controles conectados: nenhum detectado (pressione um botão do controle)';
}

// Build the 5x4 roster grid, with Dr. Doom spanning the final two cells.
const rosterGrid = document.getElementById('roster-grid');
const ROSTER_POSITIONS = ROSTER.map((fighter, index) => ({
  index,
  row: Math.floor(index / 5),
  column: index === 18 ? 4 : index % 5,
}));

function moveRosterSelection(index, dx, dy) {
  const current = ROSTER_POSITIONS[index];
  if (!current) return index;
  const candidates = ROSTER_POSITIONS.filter((pos) => {
    if (dx !== 0) return pos.row === current.row && (dx < 0 ? pos.column < current.column : pos.column > current.column);
    return pos.column >= 0 && pos.row === current.row + dy;
  });
  if (candidates.length === 0) return index;
  if (dx !== 0) {
    candidates.sort((a, b) => dx < 0 ? b.column - a.column : a.column - b.column);
    return candidates[0].index;
  }
  candidates.sort((a, b) => Math.abs(a.column - current.column) - Math.abs(b.column - current.column));
  return candidates[0].index;
}

function renderRosterGrid() {
  rosterGrid.innerHTML = '';

  ROSTER.forEach((f, idx) => {
    const btn = document.createElement('button');
    btn.className = 'slot-tile';
    if (f.isBoss) btn.classList.add('boss-slot');
    btn.dataset.fighterId = f.id;
    if (f.isBoss) btn.style.gridColumn = 'span 2';
    if (idx === app.p1Index) btn.classList.add('p1-selected');
    if (idx === app.p2Index) btn.classList.add('p2-selected');
    btn.style.background = `linear-gradient(155deg, ${f.accentColor}40 0%, #0f172a 75%)`;

    if (idx === app.p1Index) {
      const m1 = document.createElement('span');
      m1.className = 'slot-marker p1';
      m1.textContent = '1P';
      btn.appendChild(m1);
    }
    if (idx === app.p2Index) {
      const m2 = document.createElement('span');
      m2.className = 'slot-marker p2';
      m2.textContent = app.mode === 'ai' ? 'CPU' : '2P';
      btn.appendChild(m2);
    }

    const img = document.createElement('img');
    img.className = 'slot-thumb';
    img.src = `./assets/sprites/${f.id}/portrait.png`;
    img.alt = f.name;
    btn.appendChild(img);

    if (spriteLoader.hasRegisteredSheet(f.id)) {
      const animBadge = document.createElement('span');
      animBadge.className = 'slot-badge-anim';
      animBadge.textContent = 'ANIM';
      btn.appendChild(animBadge);
    }

    const name = document.createElement('div');
    name.className = 'slot-name';
    name.textContent = f.isBoss ? `★ ${f.name}` : f.name;
    btn.appendChild(name);

    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playSfx('menuMove');
      if (app.mode === 'ai') {
        app.p1Index = idx;
      } else if (app.selectTurn === 0) {
        app.p1Index = idx;
        app.selectTurn = 1;
      } else {
        app.p2Index = idx;
        app.selectTurn = 0;
      }
      renderRosterGrid();
      updateSelectInfo();
    });

    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      audio.unlock();
      audio.playSfx('menuMove');
      app.p2Index = idx;
      renderRosterGrid();
      updateSelectInfo();
    });

    rosterGrid.appendChild(btn);
  });

  // Coming soon slots (empty in v0.4.0-beta — all 16 unlocked!)
  COMING_SOON_SLOTS.forEach((slot) => {
    const div = document.createElement('div');
    div.className = 'slot-tile locked';
    div.innerHTML = `<div class="slot-name">${slot.name}</div><div class="slot-sub">${slot.label}</div>`;
    rosterGrid.appendChild(div);
  });
}

spriteManifestPromise.then(() => {
  if (app.screen === 'SELECT') renderRosterGrid();
});

function buildFighterCardHTML(def) {
  const stats = [
    ['FORÇA', def.stats.power],
    ['VELOC.', def.stats.speed],
    ['ESPECIAL', def.stats.special],
  ];
  const statsHtml = stats
    .map(
      ([lbl, val]) =>
        `<div class="stat-bar-row"><span>${lbl}</span><div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div><span>${val}</span></div>`
    )
    .join('');
  const movesHtml =
    `<div><strong>Poder Simples [L]:</strong> ${def.moves.special.name}</div>` +
    `<div><strong>Especial [P • 100%]:</strong> ${def.moves.super.name}</div>` +
    `<div class="moves-basic">J Soco • K Chute • I Defesa (segurar)</div>`;
  return { statsHtml, movesHtml };
}

function updateSelectInfo() {
  const f1 = ROSTER[app.p1Index];
  const f2 = ROSTER[app.p2Index];
  document.getElementById('p1-name').textContent = f1.name;
  document.getElementById('p1-universe').textContent = f1.universe;
  const h1 = buildFighterCardHTML(f1);
  document.getElementById('p1-stats').innerHTML = h1.statsHtml;
  document.getElementById('p1-moves').innerHTML = h1.movesHtml;

  document.getElementById('p2-name').textContent = f2.name;
  document.getElementById('p2-universe').textContent = f2.universe;
  const h2 = buildFighterCardHTML(f2);
  document.getElementById('p2-stats').innerHTML = h2.statsHtml;
  document.getElementById('p2-moves').innerHTML = h2.movesHtml;
}

function startBattle() {
  deadpoolEasterEgg.hide();
  audio.unlock();
  audio.playSfx('menuConfirm');
  // Blur any focused UI button so Space never triggers a DOM click during combat
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  const def1 = ROSTER[app.p1Index];
  const def2 = ROSTER[app.p2Index];
  app.screen = 'BATTLE';
  Object.values(screens).forEach((el) => el.classList.add('hidden'));
  closeAllModals();
  battle.startMatch(def1, def2, app.mode, app.difficulty);
}

battle.onMatchEnd = (matchResult) => {
  const { winner, loser, draw, fighterA, fighterB } = matchResult;
  app.screen = 'VICTORY';
  const displayFighter = winner || fighterA;
  app.lastWinnerDef = displayFighter.def;
  document.getElementById('winner-name').textContent = draw ? 'EMPATE!' : winner.def.name;
  document.getElementById('winner-universe').textContent = draw ? 'DOUBLE K.O.' : winner.def.universe;
  document.getElementById('winner-quote').textContent = draw
    ? '“Os dois caíram. O placar não escolheu um vencedor.”'
    : `“${winner.def.victoryQuote}”`;
  document.getElementById('winner-stats').textContent = draw
    ? `Rounds: ${fighterA.roundsWon}–${fighterB.roundsWon} • Double K.O. • ${fighterA.def.name} vs ${fighterB.def.name}`
    : `Rounds: ${winner.roundsWon}–${loser.roundsWon} • Dano Total: ${winner.totalDamageDealt} • Maior Combo: ${winner.maxCombo} • Supers: ${winner.supersUsed}`;
  openModal('victory', null);
  deadpoolEasterEgg.show({ ...matchResult, fighterA: fighterA.def, fighterB: fighterB.def });
  audio.setBattleIntensity(false);
  audio.setMusicTrack('menu');
};

// Input global hooks
input.onUserGesture = () => audio.unlock();
input.onDebugToggle = () => {
  battle.debugHitboxes = !battle.debugHitboxes;
  savePrefs();
  const chk = document.getElementById('opt-debug-hitboxes');
  if (chk) chk.checked = battle.debugHitboxes;
};

function startFromBoot() {
  if (app.screen !== 'BOOT') return;
  audio.unlock();
  audio.playSfx('bootStart');
  showScreen('CUTSCENE');
}

screens.boot?.addEventListener('click', startFromBoot);
window.addEventListener('keydown', () => {
  if (app.screen === 'BOOT') startFromBoot();
});
canvas.addEventListener('click', () => {
  if (app.screen === 'CUTSCENE') cutscene.skip();
});

// Bind UI buttons
document.getElementById('btn-play').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  showScreen('MODE');
});
document.getElementById('btn-options').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  openModal('options', null);
});
document.getElementById('btn-replay-cutscene').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  showScreen('CUTSCENE');
});

document.getElementById('btn-mode-back').addEventListener('click', () => {
  audio.playSfx('menuBack');
  showScreen('MENU');
});
function advanceFromTutorial() {
  audio.unlock();
  audio.playSfx('menuConfirm');
  if (app.tutorialReturnTo === 'pause') {
    app.screen = 'BATTLE';
    Object.values(screens).forEach((el) => el.classList.add('hidden'));
    audio.setMusicTrack('battle');
    openModal('pause', null);
    return;
  }
  showScreen('SELECT');
}

function backFromTutorial() {
  audio.playSfx('menuBack');
  if (app.tutorialReturnTo === 'pause') {
    app.screen = 'BATTLE';
    Object.values(screens).forEach((el) => el.classList.add('hidden'));
    audio.setMusicTrack('battle');
    openModal('pause', null);
    return;
  }
  if (app.tutorialReturnTo === 'select-back') {
    showScreen('SELECT');
    return;
  }
  showScreen('MODE');
}

document.getElementById('btn-mode-ai').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  app.mode = 'ai';
  app.selectTurn = 0;
  app.tutorialReturnTo = 'select';
  showScreen('TUTORIAL');
});
document.getElementById('btn-mode-local').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  app.mode = 'local2p';
  app.selectTurn = 0;
  app.tutorialReturnTo = 'select';
  showScreen('TUTORIAL');
});
document.getElementById('btn-mode-online').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  showScreen('ONLINE');
});

document.getElementById('btn-tutorial-continue').addEventListener('click', advanceFromTutorial);
document.getElementById('btn-tutorial-back').addEventListener('click', backFromTutorial);
document.getElementById('btn-select-tutorial').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  app.tutorialReturnTo = 'select-back';
  showScreen('TUTORIAL');
});

// Online stub
document.getElementById('btn-online-back').addEventListener('click', () => {
  audio.playSfx('menuBack');
  showScreen('MODE');
});
document.getElementById('btn-online-create').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  const res = netplay.createRoom();
  document.getElementById('input-room-code').value = res.roomCode;
  document.getElementById('online-status').textContent = `Status: ${res.message}`;
});
document.getElementById('btn-online-join').addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuMove');
  const code = document.getElementById('input-room-code').value;
  const res = netplay.joinRoom(code);
  document.getElementById('online-status').textContent = `Status: ${res.message}`;
});

// Select screen buttons
document.getElementById('btn-select-back').addEventListener('click', () => {
  audio.playSfx('menuBack');
  showScreen('MODE');
});
document.getElementById('btn-start-match').addEventListener('click', startBattle);
document.getElementById('btn-random-pick')?.addEventListener('click', () => {
  audio.unlock();
  audio.playSfx('menuConfirm');
  app.p1Index = Math.floor(Math.random() * ROSTER.length);
  app.p2Index = Math.floor(Math.random() * ROSTER.length);
  renderRosterGrid();
  updateSelectInfo();
});

// Options controls
document.getElementById('btn-options-close').addEventListener('click', () => closeModal());
audioMuteButton?.addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  syncAudioMuteButton();
  if (!muted) audio.playSfx('menuMove');
});
const bindVol = (id, channel) => {
  const el = document.getElementById(id);
  const valEl = document.getElementById(`${id}-val`);
  el.addEventListener('input', () => {
    const pct = Number(el.value);
    valEl.textContent = `${pct}%`;
    audio.setVolume(channel, pct / 100);
  });
};
bindVol('opt-vol-master', 'master');
bindVol('opt-vol-sfx', 'sfx');
bindVol('opt-vol-music', 'music');
document.getElementById('opt-audio-muted').addEventListener('change', (e) => {
  audio.setMuted(e.target.checked);
  syncAudioMuteButton();
  if (!e.target.checked) audio.playSfx('menuMove');
});

document.querySelectorAll('[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => {
    app.difficulty = btn.dataset.diff;
    battle.ai.setDifficulty(app.difficulty);
    savePrefs();
    document.querySelectorAll('[data-diff]').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === app.difficulty);
    });
    audio.playSfx('menuMove');
  });
});

document.getElementById('opt-show-fps').addEventListener('change', (e) => {
  battle.showFps = e.target.checked;
  savePrefs();
});
document.getElementById('opt-debug-hitboxes').addEventListener('change', (e) => {
  battle.debugHitboxes = e.target.checked;
  savePrefs();
});

// Pause modal buttons
document.getElementById('btn-pause-resume').addEventListener('click', () => {
  closeAllModals();
  battle.setPaused(false);
  audio.playSfx('menuBack');
});
document.getElementById('btn-pause-restart').addEventListener('click', startBattle);
document.getElementById('btn-pause-tutorial').addEventListener('click', () => {
  audio.playSfx('menuConfirm');
  app.tutorialReturnTo = 'pause';
  showScreen('TUTORIAL');
});
document.getElementById('btn-pause-options').addEventListener('click', () => {
  audio.playSfx('menuConfirm');
  openModal('options', 'pause');
});
document.getElementById('btn-pause-select').addEventListener('click', () => {
  showScreen('SELECT');
});
document.getElementById('btn-pause-menu').addEventListener('click', () => {
  showScreen('MENU');
});

// Victory modal buttons
document.getElementById('btn-rematch').addEventListener('click', startBattle);
document.getElementById('btn-victory-select').addEventListener('click', () => showScreen('SELECT'));
document.getElementById('btn-victory-menu').addEventListener('click', () => showScreen('MENU'));

// Fullscreen API toggle (real browser fullscreen)
function updateFullscreenLabels() {
  const active = Boolean(document.fullscreenElement);
  const label = active ? '✕ SAIR TELA CHEIA' : '⛶ TELA CHEIA';
  const b1 = document.getElementById('btn-fullscreen-menu');
  const b2 = document.getElementById('btn-fullscreen-opt');
  if (b1) b1.textContent = label;
  if (b2) b2.textContent = active ? '✕ SAIR DA TELA CHEIA (F11)' : '⛶ TELA CHEIA (F11)';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

document.getElementById('btn-fullscreen-menu')?.addEventListener('click', toggleFullscreen);
document.getElementById('btn-fullscreen-opt')?.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFullscreenLabels);

// Portraits rendering contexts (crisp pixel art)
const p1PortCtx = document.getElementById('portrait-p1').getContext('2d');
const p2PortCtx = document.getElementById('portrait-p2').getContext('2d');
const winPortCtx = document.getElementById('portrait-winner').getContext('2d');
p1PortCtx.imageSmoothingEnabled = false;
p2PortCtx.imageSmoothingEnabled = false;
winPortCtx.imageSmoothingEnabled = false;

// Main Fixed-Timestep 60Hz Loop
let lastTime = performance.now();
let accumulator = 0;
let fpsFrames = 0;
let fpsClock = 0;

function handleUIInput(uiIn) {
  const { p1, p2, skipPressed } = uiIn;

  // 0. Arcade Boot Screen (unlock audio via any Gamepad confirm/button)
  if (app.screen === 'BOOT') {
    if (p1.confirmPressed || p1.lightPressed || p1.pausePressed || skipPressed) {
      startFromBoot();
    }
    return;
  }

  // 1. Cutscene skip
  if (app.screen === 'CUTSCENE') {
    if (skipPressed) cutscene.skip();
    return;
  }

  // 2. Active modal priority stack
  if (app.activeModal === 'options') {
    if (p1.backPressed) closeModal();
    return;
  }

  if (app.activeModal === 'pause') {
    if (p1.pausePressed || p1.backPressed) {
      closeAllModals();
      battle.setPaused(false);
      audio.playSfx('menuBack');
    }
    return;
  }

  if (app.activeModal === 'victory') {
    if (p1.backPressed) {
      audio.playSfx('menuBack');
      showScreen('MENU');
    } else if (p1.confirmPressed) {
      startBattle();
    }
    return;
  }

  // 3. Battle pause trigger (ESC / Gamepad Start — P is strictly SUPER!)
  if (app.screen === 'BATTLE') {
    if (p1.pausePressed) {
      audio.playSfx('menuConfirm');
      openModal('pause', null);
    }
    return;
  }

  // 3.5. Main Menu arcade keyboard/gamepad cursor
  if (app.screen === 'MENU' && !app.activeModal) {
    if (p1.upPressed) {
      app.menuFocusIndex = (app.menuFocusIndex + menuButtons.length - 1) % menuButtons.length;
      audio.playSfx('menuMove');
      updateMenuFocus();
    } else if (p1.downPressed) {
      app.menuFocusIndex = (app.menuFocusIndex + 1) % menuButtons.length;
      audio.playSfx('menuMove');
      updateMenuFocus();
    } else if (p1.confirmPressed) {
      menuButtons[app.menuFocusIndex]?.click();
    }
    return;
  }

  // 3.6. Pre-select Controls Tutorial
  if (app.screen === 'TUTORIAL') {
    if (p1.confirmPressed) {
      advanceFromTutorial();
    } else if (p1.backPressed) {
      backFromTutorial();
    }
    return;
  }

  // 4. Online Lobby back navigation
  if (app.screen === 'ONLINE') {
    if (p1.backPressed) {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        document.activeElement.blur();
      }
      audio.playSfx('menuBack');
      showScreen('MODE');
    }
    return;
  }

  // 5. Mode Select back navigation
  if (app.screen === 'MODE') {
    if (p1.backPressed) {
      audio.playSfx('menuBack');
      showScreen('MENU');
    }
    return;
  }

  // 6. Character Select 5×4 navigation, treating Doom as one wide tile.
  if (app.screen === 'SELECT') {
    let changed = false;
    if (p1.leftPressed) { app.p1Index = moveRosterSelection(app.p1Index, -1, 0); changed = true; }
    if (p1.rightPressed) { app.p1Index = moveRosterSelection(app.p1Index, 1, 0); changed = true; }
    if (p1.upPressed) { app.p1Index = moveRosterSelection(app.p1Index, 0, -1); changed = true; }
    if (p1.downPressed) { app.p1Index = moveRosterSelection(app.p1Index, 0, 1); changed = true; }

    if (p2.leftPressed) { app.p2Index = moveRosterSelection(app.p2Index, -1, 0); changed = true; }
    if (p2.rightPressed) { app.p2Index = moveRosterSelection(app.p2Index, 1, 0); changed = true; }
    if (p2.upPressed) { app.p2Index = moveRosterSelection(app.p2Index, 0, -1); changed = true; }
    if (p2.downPressed) { app.p2Index = moveRosterSelection(app.p2Index, 0, 1); changed = true; }
    if (changed) {
      audio.playSfx('menuMove');
      renderRosterGrid();
      updateSelectInfo();
    }
    if (p1.confirmPressed) startBattle();
    if (p1.backPressed) {
      audio.playSfx('menuBack');
      showScreen('MODE');
    }
  }
}

function mainLoop(now) {
  const rawDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  app.animTime += rawDt;

  fpsFrames += 1;
  fpsClock += rawDt;
  if (fpsClock >= 0.4) {
    battle.fps = fpsFrames / fpsClock;
    fpsFrames = 0;
    fpsClock = 0;
  }

  const snap = input.captureStep();
  handleUIInput(snap);
  ctx.imageSmoothingEnabled = false;

  if (app.screen === 'CUTSCENE') {
    cutscene.update(rawDt);
    cutscene.render(ctx, canvas.width, canvas.height);
    if (cutscene.isFinished()) {
      audio.stopCutsceneAudio();
      app.mode = 'ai';
      app.selectTurn = 0;
      app.tutorialReturnTo = 'select';
      showScreen('SELECT');
    }
  } else if (app.screen === 'BATTLE' || app.screen === 'VICTORY') {
    const stepP1 = app.activeModal ? null : snap.p1;
    const stepP2 = app.activeModal ? null : snap.p2;
    accumulator += rawDt;
    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < 5) {
      if (!app.activeModal) {
        battle.step(FIXED_DT, stepP1, stepP2);
      }
      accumulator -= FIXED_DT;
      substeps += 1;
    }
    battle.render(ctx, canvas.width, canvas.height);

    if (app.screen === 'VICTORY') {
      drawFighterPortrait(winPortCtx, app.lastWinnerDef, app.animTime, 1);
    }
  } else {
    battle.renderAmbientBackground(ctx, canvas.width, canvas.height, rawDt);
    if (app.screen === 'SELECT') {
      drawFighterPortrait(p1PortCtx, ROSTER[app.p1Index], app.animTime, 1);
      drawFighterPortrait(p2PortCtx, ROSTER[app.p2Index], app.animTime, -1);
    }
  }

  requestAnimationFrame(mainLoop);
}

// Debug inspection hook (read-only snapshot for automated validation)
window.__MUGEN_DEBUG__ = {
  getState: () => ({
    screen: app.screen,
    activeModal: app.activeModal,
    modalReturnTo: app.modalReturnTo,
    mode: app.mode,
    difficulty: app.difficulty,
    imageSmoothingEnabled: ctx.imageSmoothingEnabled,
    canvasSize: { w: canvas.width, h: canvas.height },
    sprites: spriteLoader.getStatus(),
    cutscene: cutscene.getDebugState(),
    audio: audio.getDebugAudioState(),
    netplay: netplay.getStatus(),
    rosterCount: ROSTER.length,
    comingSoonCount: COMING_SOON_SLOTS.length,
    fighterIds: ROSTER.map((r) => r.id),
    hasRosterEntry: (id) => Boolean(ROSTER_MAP[id]),
    battle: battle.getDebugSnapshot(),
  }),
};

// Start on 16-bit Arcade Boot Screen (first click/key unlocks full cutscene audio)
showScreen('BOOT');
requestAnimationFrame(mainLoop);
