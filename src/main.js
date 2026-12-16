import * as THREE from '../vendor/three.module.js';
import {
  B,
  BLOCK_INFO,
  HOTBAR_SIZE,
  ITEMS,
  QUALITY_PRESETS,
  QUESTS,
  RECIPES,
  SAVE_SCHEMA_VERSION,
  WATER_LEVEL,
  WORLD_X,
  WORLD_Y,
  WORLD_Z,
} from './constants.js';
import { createTextureAtlas } from './textures.js';
import { VoxelWorld } from './world.js';
import { FriendlyOtterNPC, OtterPlayer } from './otter.js';
import { EntityManager } from './entities.js';
import { SoundEngine } from './audio.js';

const SAVE_KEY = 'nutriacraft_save_v1';

// ── Device Detection & Save Migration ────────────────────────────────────────
const isCoarsePointer =
  Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalonePWA = Boolean(window.navigator.standalone) ||
  Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
  Boolean(window.matchMedia?.('(display-mode: standalone)').matches);
if (isIOS && !isStandalonePWA) {
  document.body.classList.add('ios-safari');
}

function getViewportSize() {
  const vv = window.visualViewport;
  return {
    w: Math.round(vv ? vv.width : window.innerWidth),
    h: Math.round(vv ? vv.height : window.innerHeight),
  };
}

function defaultInventory() {
  return {
    planks: 16,
    wood: 6,
    stone: 8,
    lilypad: 3,
    lantern: 2,
    clam: 1,
  };
}

function defaultHotbar() {
  return [
    'planks',
    'wood',
    'stone',
    'lilypad',
    'lantern',
    'clam',
    'pebble',
    'pearl',
    'fish_trout',
  ];
}

function defaultStats() {
  return {
    clamsOpened: 0,
    fishCaught: 0,
    rareFishCaught: 0,
    pebblesFound: 0,
    blocksPlaced: 0,
    blocksBroken: 0,
    lilypadsPlaced: 0,
    lanternsPlaced: 0,
    itemsCrafted: 0,
    goldenPearlsFound: 0,
    npcsGreeted: 0,
  };
}

function migrateSaveData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ver = Number(raw.schemaVersion || 1);
  const migrated = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    edits: raw.edits && typeof raw.edits === 'object' ? { ...raw.edits } : {},
    inventory: raw.inventory && typeof raw.inventory === 'object' ? { ...raw.inventory } : defaultInventory(),
    hotbar: Array.isArray(raw.hotbar) && raw.hotbar.length === HOTBAR_SIZE ? [...raw.hotbar] : defaultHotbar(),
    stats: { ...defaultStats(), ...(raw.stats || {}) },
    completedQuests: Array.isArray(raw.completedQuests) ? [...raw.completedQuests] : [],
    greetedNpcNames: Array.isArray(raw.greetedNpcNames) ? [...raw.greetedNpcNames] : [],
    upgrades: { fins: false, master_stone: false, ...(raw.upgrades || {}) },
    playerPos: raw.playerPos || null,
    settings: {
      quality: raw.settings?.quality || (isCoarsePointer ? 'media' : 'alta'),
      musicEnabled: raw.settings?.musicEnabled !== undefined ? Boolean(raw.settings.musicEnabled) : true,
      tutorialDone: raw.settings?.tutorialDone !== undefined ? Boolean(raw.settings.tutorialDone) : ver === 1 && (raw.stats?.blocksPlaced > 0 || raw.stats?.clamsOpened > 0),
    },
  };
  if (!QUALITY_PRESETS[migrated.settings.quality]) {
    migrated.settings.quality = isCoarsePointer ? 'media' : 'alta';
  }
  return migrated;
}

let savedData = null;
try {
  const rawStr = localStorage.getItem(SAVE_KEY);
  if (rawStr) savedData = migrateSaveData(JSON.parse(rawStr));
} catch {
  savedData = null;
}

// ── Setup Three.js Renderer & Scene ──────────────────────────────────────────
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const initSize = getViewportSize();
renderer.setSize(initSize.w, initSize.h);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.BasicShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7dd4ff);
scene.fog = new THREE.Fog(0x7dd4ff, 26, 72);

const camera = new THREE.PerspectiveCamera(64, initSize.w / Math.max(1, initSize.h), 0.1, 135);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xdff6ff, 0x5c7347, 0.92);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 0.95);
sunLight.position.set(24, 42, 18);
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 110;
const shadowBound = 32;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0015;
scene.add(sunLight);
sunLight.target.position.set(WORLD_X / 2, WATER_LEVEL, WORLD_Z / 2);
scene.add(sunLight.target);

// Blocky Minecraft-style clouds
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
for (let i = 0; i < 16; i++) {
  const w = 3 + Math.floor(Math.random() * 5);
  const d = 2 + Math.floor(Math.random() * 4);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, d), cloudMat);
  m.position.set(Math.random() * WORLD_X, WORLD_Y + 5 + Math.random() * 4, Math.random() * WORLD_Z);
  cloudGroup.add(m);
}
scene.add(cloudGroup);

// Evening fireflies
const fireflyGroup = new THREE.Group();
const fireflies = [];
const ffMat = new THREE.MeshBasicMaterial({ color: 0xffe875 });
const ffGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
for (let i = 0; i < 24; i++) {
  const m = new THREE.Mesh(ffGeo, ffMat);
  const bx = 8 + Math.random() * (WORLD_X - 16);
  const bz = 8 + Math.random() * (WORLD_Z - 16);
  const by = WATER_LEVEL + 1.4 + Math.random() * 4.5;
  m.position.set(bx, by, bz);
  fireflyGroup.add(m);
  fireflies.push({ mesh: m, bx, by, bz, phase: Math.random() * Math.PI * 2 });
}
fireflyGroup.visible = false;
scene.add(fireflyGroup);

// Crisp voxel target highlight (aimed block)
const targetMat = new THREE.LineBasicMaterial({ color: 0x1a140f });
const targetBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.022, 1.022, 1.022)),
  targetMat
);
targetBox.visible = false;
scene.add(targetBox);

// Ghost placement preview block (valid = aqua-green, blocked = red)
const ghostGroup = new THREE.Group();
const ghostFillMat = new THREE.MeshBasicMaterial({
  color: 0x66ffaa,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
const ghostEdgeMat = new THREE.LineBasicMaterial({ color: 0xbaffd6 });
const ghostCube = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.99, 0.99), ghostFillMat);
const ghostWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), ghostEdgeMat);
ghostGroup.add(ghostCube);
ghostGroup.add(ghostWire);
ghostGroup.visible = false;
scene.add(ghostGroup);

// 3D Floating Tutorial Objective Marker
const tutorialMarker = new THREE.Group();
const tutRing = new THREE.Mesh(
  new THREE.BoxGeometry(0.95, 0.12, 0.95),
  new THREE.MeshBasicMaterial({ color: 0xffd447, transparent: true, opacity: 0.72 })
);
const tutDiamond = new THREE.Mesh(
  new THREE.BoxGeometry(0.32, 0.32, 0.32),
  new THREE.MeshBasicMaterial({ color: 0xfff3a8 })
);
tutDiamond.position.y = 0.85;
tutorialMarker.add(tutRing);
tutorialMarker.add(tutDiamond);
tutorialMarker.visible = false;
scene.add(tutorialMarker);

// ── Core Systems & Game State ────────────────────────────────────────────────
const atlas = createTextureAtlas();
const world = new VoxelWorld(scene, atlas);

let inventory = savedData ? savedData.inventory : defaultInventory();
let hotbar = savedData ? savedData.hotbar : defaultHotbar();
let selectedSlot = 0;
let stats = savedData ? savedData.stats : defaultStats();
let completedQuests = new Set(savedData ? savedData.completedQuests : []);
let greetedNpcNames = new Set(savedData ? savedData.greetedNpcNames : []);
let upgrades = savedData ? savedData.upgrades : { fins: false, master_stone: false };
let qualityId = savedData ? savedData.settings.quality : (isCoarsePointer ? 'media' : 'alta');
let musicEnabled = savedData ? savedData.settings.musicEnabled : true;
let tutorialDone = savedData ? savedData.settings.tutorialDone : false;

const sound = new SoundEngine(musicEnabled);

if (savedData) {
  world.generate(savedData.edits);
} else {
  world.generate(null);
}

const player = new OtterPlayer(scene, world);
if (savedData && savedData.playerPos) {
  player.pos.set(savedData.playerPos.x, savedData.playerPos.y, savedData.playerPos.z);
}
player.hasFins = !!upgrades.fins;
player.hasMasterStone = !!upgrades.master_stone;
if (completedQuests.has('q_master')) player.unlockCrown();

const entities = new EntityManager(scene, world);

// Undo stack for placed blocks (Ctrl+Z / touch Undo)
const undoStack = [];
const MAX_UNDO = 25;

// Clear Break Mode toggle (B)
let breakMode = false;

// Dock / Dam build zone anchor for compass
const dockZonePos = new THREE.Vector3(23.5, WATER_LEVEL + 1, 23.5);

// Friendly NPC Otters
const npcs = [
  new FriendlyOtterNPC(
    scene,
    'Lula',
    new THREE.Vector3(22.6, WATER_LEVEL + 1.01, 22.4),
    { base: '#a36f49', light: '#b8825a', dark: '#855736', belly: '#f5e4ca' },
    [
      '¡Hola, nutria constructora! Sigue la brújula de arriba para encontrar almejas y peces en el río.',
      'Selecciona una almeja y pulsa Poner / Usar (Clic Der o R) para abrirla en tu barriga.',
      'Pulsa E para abrir la Mochila: puedes fabricar x1, x5 o Máximo, y arrastrar objetos a la barra.',
      'Si colocas un bloque por error, pulsa Ctrl+Z (o el botón ↶ en móvil) para deshacerlo al instante.',
    ]
  ),
  new FriendlyOtterNPC(
    scene,
    'Burbujas',
    new THREE.Vector3(30.5, WATER_LEVEL + 0.15, 29.5),
    { base: '#6e4e3a', light: '#825f48', dark: '#543a2a', belly: '#e8d5bd' },
    [
      '¡Glub glub! Debajo del arco de piedra en la laguna brillan cristales y piedritas mágicas.',
      'Los peces Zafiro y Dorados nadan rápido: usa Shift o empuja a fondo el joystick para Turbo-Nado.',
      'Si te quedas sin burbujas de aire, ¡no te preocupes! Flotarás suavemente hacia la superficie.',
    ]
  ),
];

// ── UI References ────────────────────────────────────────────────────────────
const elTitleModal = document.getElementById('title-modal');
const elCraftModal = document.getElementById('craft-modal');
const elJournalModal = document.getElementById('journal-modal');
const elConfirmResetModal = document.getElementById('confirm-reset-modal');
const elHotbar = document.getElementById('hotbar');
const elModalHotbar = document.getElementById('modal-hotbar');
const elSelectedLabel = document.getElementById('selected-label');
const elBreathBar = document.getElementById('breath-bar');
const elTurboPill = document.getElementById('turbo-pill');
const elUnderwater = document.getElementById('underwater-tint');
const elCrosshair = document.getElementById('crosshair');
const elToastArea = document.getElementById('toast-area');
const elFpsCounter = document.getElementById('fps-counter');
const elControlsMini = document.getElementById('controls-mini');
const elTutorialPill = document.getElementById('tutorial-pill');
const elTutorialTag = document.getElementById('tutorial-step-tag');
const elTutorialText = document.getElementById('tutorial-text');

// Top-right 3 counters: Almejas, Piedritas, Peces
document.getElementById('ico-clams').src = atlas.itemIcons.clam;
document.getElementById('ico-pebble').src = atlas.itemIcons.pebble;
document.getElementById('ico-fish').src = atlas.itemIcons.fish_trout;

let prevTopCounts = { clams: -1, pebble: -1, fish: -1 };
function triggerStatBump(chipId) {
  const el = document.getElementById(chipId);
  if (!el) return;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
  setTimeout(() => el.classList.remove('bump'), 260);
}

function getItemIcon(itemId) {
  const def = ITEMS[itemId];
  if (!def) return '';
  if (def.kind === 'block') return atlas.blockIcons[def.blockId] || '';
  return atlas.itemIcons[def.icon] || '';
}

function showToast(text, style = '') {
  const div = document.createElement('div');
  div.className = `px-panel toast-msg ${style}`;
  div.textContent = text;
  elToastArea.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.25s ease';
    setTimeout(() => div.remove(), 260);
  }, 3000);
}

// ── Performance & Quality Presets ────────────────────────────────────────────
const QUALITY_ORDER = ['alta', 'media', 'baja'];
let currentDpr = 1;

function applyQuality(id, notify = false) {
  const preset = QUALITY_PRESETS[id] || QUALITY_PRESETS.alta;
  qualityId = preset.id;

  // Strict DPR cap: max 1.5 on desktop, max 1.0 on mobile
  const maxAllowed = isCoarsePointer ? preset.mobileDpr : preset.desktopDpr;
  currentDpr = Math.min(window.devicePixelRatio || 1, maxAllowed);
  const vp = getViewportSize();
  renderer.setPixelRatio(currentDpr);
  renderer.setSize(vp.w, vp.h);

  // Shadows
  renderer.shadowMap.enabled = preset.shadows;
  sunLight.castShadow = preset.shadows;
  renderer.shadowMap.needsUpdate = true;

  // Draw distance & fog
  camera.far = preset.cameraFar;
  camera.updateProjectionMatrix();
  scene.fog.near = preset.fogNear;
  scene.fog.far = preset.fogFar;

  // Particle density
  entities.particleScale = preset.particleMult;

  document.getElementById('btn-quality').textContent = `Calidad: ${preset.label}`;
  if (notify) {
    showToast(`Calidad gráfica: ${preset.label} (DPR ${currentDpr.toFixed(2)})`);
    saveGame(false);
  }
}

// ── Collapsible PC Controls Help (H or ?) ────────────────────────────────────
let helpAutoHideTimer = null;
function setControlsHelpVisible(visible) {
  elControlsMini.classList.toggle('collapsed', !visible);
  if (helpAutoHideTimer) {
    clearTimeout(helpAutoHideTimer);
    helpAutoHideTimer = null;
  }
}
function scheduleHelpAutoHide() {
  if (isCoarsePointer || touchMode) {
    setControlsHelpVisible(false);
    return;
  }
  setControlsHelpVisible(true);
  helpAutoHideTimer = setTimeout(() => {
    elControlsMini.classList.add('collapsed');
    helpAutoHideTimer = null;
  }, 9000);
}

// ── Short Interactive Tutorial (First Minute) ────────────────────────────────
const TUTORIAL_STEPS = [
  {
    id: 'move',
    tag: 'Paso 1/4',
    text: 'Muévete con WASD o el joystick hasta el borde del muelle.',
    markerPos: () => new THREE.Vector3(23.5, WATER_LEVEL + 1.15, 25.0),
  },
  {
    id: 'jump',
    tag: 'Paso 2/4',
    text: '¡Genial! Ahora salta con Espacio o el botón Saltar / Subir.',
    markerPos: () => new THREE.Vector3(player.pos.x, player.pos.y + 1.3, player.pos.z),
  },
  {
    id: 'dive',
    tag: 'Paso 3/4',
    text: 'Lánzate al río y bucea bajo el agua con Ctrl o el botón Bucear.',
    markerPos: () => new THREE.Vector3(27.5, WATER_LEVEL + 0.3, 28.5),
  },
  {
    id: 'clam',
    tag: 'Paso 4/4',
    text: 'Selecciona tu Almeja en la barra rápida y pulsa Poner / Usar (Clic Der o R) para abrirla.',
    markerPos: () => {
      const near = entities.getNearestClam(player.pos);
      return near && getCount('clam') === 0
        ? near.pos.clone().add(new THREE.Vector3(0, 0.5, 0))
        : new THREE.Vector3(player.pos.x, player.pos.y + 1.25, player.pos.z);
    },
  },
];
let tutorialStepIdx = 0;
let tutorialStartPos = player.pos.clone();

function updateTutorialUI() {
  if (tutorialDone || !elTitleModal.classList.contains('hidden')) {
    elTutorialPill.classList.add('hidden');
    tutorialMarker.visible = false;
    return;
  }
  const step = TUTORIAL_STEPS[tutorialStepIdx];
  if (!step) {
    finishTutorial(true);
    return;
  }
  elTutorialPill.classList.remove('hidden');
  elTutorialTag.textContent = step.tag;
  elTutorialText.textContent = step.text;
  tutorialMarker.visible = true;
}

function advanceTutorial(expectedId) {
  if (tutorialDone) return;
  const step = TUTORIAL_STEPS[tutorialStepIdx];
  if (!step || step.id !== expectedId) return;
  tutorialStepIdx++;
  sound.playPickup();
  if (tutorialStepIdx >= TUTORIAL_STEPS.length) {
    finishTutorial(true);
  } else {
    updateTutorialUI();
  }
}

function finishTutorial(celebrate = false) {
  if (tutorialDone) return;
  tutorialDone = true;
  elTutorialPill.classList.add('hidden');
  tutorialMarker.visible = false;
  if (celebrate) {
    sound.playQuestDone();
    showToast('★ ¡Tutorial completado! Ya dominas el Valle del Río.', 'gold');
  }
  saveGame(false);
}

// ── Inventory & Quests Helpers ───────────────────────────────────────────────
function getCount(itemId) {
  return inventory[itemId] || 0;
}

function getTotalFishCount() {
  return getCount('fish_trout') + getCount('fish_gold') + getCount('fish_blue');
}

function addItem(itemId, qty = 1) {
  if (!ITEMS[itemId] || qty <= 0) return;
  inventory[itemId] = (inventory[itemId] || 0) + qty;
  if (!hotbar.includes(itemId)) {
    const emptyIdx = hotbar.findIndex((id) => !id || getCount(id) === 0);
    if (emptyIdx >= 0) hotbar[emptyIdx] = itemId;
  }
  updateHUD();
}

function consumeItem(itemId, qty = 1) {
  if (getCount(itemId) < qty) return false;
  inventory[itemId] -= qty;
  if (inventory[itemId] <= 0) delete inventory[itemId];
  updateHUD();
  return true;
}

function getQuestProgress(q) {
  if (q.stat === 'masterGoal') {
    const hasGold = stats.goldenPearlsFound >= 1 || getCount('golden_pearl') >= 1;
    const built = stats.blocksPlaced >= 25;
    return hasGold && built ? 1 : 0;
  }
  return stats[q.stat] || 0;
}

function checkQuests() {
  let newlyDone = false;
  for (const q of QUESTS) {
    if (completedQuests.has(q.id)) continue;
    if (getQuestProgress(q) >= q.target) {
      completedQuests.add(q.id);
      newlyDone = true;
      sound.playQuestDone();
      if (q.reward) {
        for (const [itemId, cnt] of Object.entries(q.reward)) {
          addItem(itemId, cnt);
        }
      }
      if (q.id === 'q_master') {
        player.unlockCrown();
        entities.spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffd447, 24, 'sparkle');
      }
      showToast(`★ ¡Reto completado: ${q.title}! Recompensa: ${q.rewardText}`, 'gold');
    }
  }
  if (newlyDone) saveGame(false);
  updateQuestHUD();
}

function updateQuestHUD() {
  document.getElementById('quest-counter').textContent = `${completedQuests.size} / ${QUESTS.length}`;
  const active = QUESTS.find((q) => !completedQuests.has(q.id));
  if (!active) {
    document.getElementById('quest-title').textContent = '¡Eres la Nutria Maestra del Valle!';
    document.getElementById('quest-desc').textContent = 'Todos los retos completados. ¡Sigue construyendo libremente!';
    document.getElementById('quest-bar').style.width = '100%';
    document.getElementById('quest-progress-text').textContent = '★ 100% Completado';
    return;
  }
  const cur = Math.min(active.target, getQuestProgress(active));
  document.getElementById('quest-title').textContent = active.title;
  document.getElementById('quest-desc').textContent = active.desc;
  document.getElementById('quest-bar').style.width = `${Math.round((cur / active.target) * 100)}%`;
  if (active.stat === 'masterGoal') {
    const g = (stats.goldenPearlsFound >= 1 || getCount('golden_pearl') >= 1) ? 1 : 0;
    document.getElementById('quest-progress-text').textContent = `Perla Dorada: ${g}/1 · Bloques: ${Math.min(25, stats.blocksPlaced)}/25`;
  } else {
    document.getElementById('quest-progress-text').textContent = `${cur} / ${active.target} · Premio: ${active.rewardText}`;
  }
}

// Helper to build a hotbar slot with drag-and-drop drop-target support
function buildHotbarSlotsInto(container, isModalBar = false) {
  container.innerHTML = '';
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    const itemId = hotbar[i];
    const cnt = itemId ? getCount(itemId) : 0;
    const slot = document.createElement('div');
    slot.className = `slot${i === selectedSlot ? ' selected' : ''}`;
    slot.dataset.slotIndex = String(i);
    slot.innerHTML = `<span class="slot-key">${i + 1}</span>`;
    if (itemId && ITEMS[itemId] && cnt > 0) {
      const img = document.createElement('img');
      img.src = getItemIcon(itemId);
      img.alt = ITEMS[itemId].name;
      slot.appendChild(img);
      const badge = document.createElement('span');
      badge.className = 'slot-count';
      badge.textContent = cnt;
      slot.appendChild(badge);
      slot.title = `${ITEMS[itemId].name} (×${cnt})`;
    } else {
      slot.title = `Casilla ${i + 1} vacía`;
    }

    slot.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedSlot = i;
      updateHUD();
      if (isModalBar) renderModalHotbar();
    });

    // Drag-and-drop drop target from Mochila
    slot.addEventListener('dragover', (e) => {
      e.preventDefault();
      slot.classList.add('drag-over');
    });
    slot.addEventListener('dragleave', () => {
      slot.classList.remove('drag-over');
    });
    slot.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.classList.remove('drag-over');
      const draggedId = e.dataTransfer?.getData('text/plain');
      if (draggedId && ITEMS[draggedId] && getCount(draggedId) > 0) {
        hotbar[i] = draggedId;
        selectedSlot = i;
        sound.playPickup();
        updateHUD();
        if (!elCraftModal.classList.contains('hidden')) renderModalHotbar();
        showToast(`${ITEMS[draggedId].name} colocado en casilla ${i + 1}`);
      }
    });

    container.appendChild(slot);
  }
}

function renderModalHotbar() {
  buildHotbarSlotsInto(elModalHotbar, true);
}

function updateHUD() {
  // Update top-right 3 counters with increment animation
  const cClams = getCount('clam');
  const cPebble = getCount('pebble');
  const cFish = getTotalFishCount();
  document.getElementById('cnt-clams').textContent = cClams;
  document.getElementById('cnt-pebble').textContent = cPebble;
  document.getElementById('cnt-fish').textContent = cFish;

  if (prevTopCounts.clams >= 0 && cClams > prevTopCounts.clams) triggerStatBump('chip-clams');
  if (prevTopCounts.pebble >= 0 && cPebble > prevTopCounts.pebble) triggerStatBump('chip-pebble');
  if (prevTopCounts.fish >= 0 && cFish > prevTopCounts.fish) triggerStatBump('chip-fish');
  prevTopCounts = { clams: cClams, pebble: cPebble, fish: cFish };

  buildHotbarSlotsInto(elHotbar, false);

  // Selected item label & unified touch button text
  const selId = hotbar[selectedSlot];
  const selCnt = selId ? getCount(selId) : 0;
  const elTouchUse = document.getElementById('t-use');
  if (selId && ITEMS[selId] && selCnt > 0) {
    const def = ITEMS[selId];
    let actionHint = 'Poner / Usar (Clic Der o R)';
    let touchLabel = '<span class="t-ico">🧱</span>Poner / Usar';
    if (def.id === 'clam') {
      actionHint = 'Poner / Usar (Clic Der o R) para abrirla';
      touchLabel = '<span class="t-ico">🐚</span>Poner / Usar';
    } else if (def.kind === 'food') {
      actionHint = 'Poner / Usar (Clic Der o R) para Turbo';
      touchLabel = '<span class="t-ico">🐟</span>Poner / Usar';
    } else if (def.kind === 'material') {
      actionHint = 'Material para Mochila / Crafteo (E)';
      touchLabel = '<span class="t-ico">✨</span>Poner / Usar';
    }
    elSelectedLabel.textContent = `${def.name} (×${selCnt}) — ${actionHint}`;
    if (elTouchUse) elTouchUse.innerHTML = touchLabel;

    const col = def.kind === 'block' ? (BLOCK_INFO[def.blockId]?.color || '#c48f52') : '#99f0ff';
    player.setHeldVisual(col, true);
  } else {
    elSelectedLabel.textContent = 'Patita libre — Picar / Atrapar (Clic Izq o F)';
    if (elTouchUse) elTouchUse.innerHTML = '<span class="t-ico">🧱</span>Poner / Usar';
    player.setHeldVisual(null, false);
  }

  updateQuestHUD();
}

// ── Crafting & Journal Modals ────────────────────────────────────────────────
function isModalOpen() {
  return (
    !elTitleModal.classList.contains('hidden') ||
    !elCraftModal.classList.contains('hidden') ||
    !elJournalModal.classList.contains('hidden') ||
    !elConfirmResetModal.classList.contains('hidden')
  );
}

function getMaxCraftable(recipe) {
  if (recipe.upgrade) {
    if (upgrades[recipe.upgrade]) return 0;
    for (const [matId, needed] of Object.entries(recipe.cost)) {
      if (getCount(matId) < needed) return 0;
    }
    return 1;
  }
  let maxBatch = Infinity;
  for (const [matId, needed] of Object.entries(recipe.cost)) {
    maxBatch = Math.min(maxBatch, Math.floor(getCount(matId) / needed));
  }
  return Number.isFinite(maxBatch) ? maxBatch : 0;
}

function craftRecipeTimes(recipe, batches) {
  const maxB = getMaxCraftable(recipe);
  const actual = Math.min(batches, maxB);
  if (actual <= 0) return;

  for (const [matId, needed] of Object.entries(recipe.cost)) {
    consumeItem(matId, needed * actual);
  }
  if (recipe.result) {
    addItem(recipe.result.item, recipe.result.count * actual);
  }
  if (recipe.upgrade) {
    upgrades[recipe.upgrade] = true;
    if (recipe.upgrade === 'fins') player.hasFins = true;
    if (recipe.upgrade === 'master_stone') player.hasMasterStone = true;
  }
  stats.itemsCrafted += actual;
  sound.playCraft();
  const qtyNote = recipe.result ? ` (×${recipe.result.count * actual})` : '';
  showToast(`¡Fabricado: ${recipe.name.replace(/\s*\(×\d+\)/, '')}${qtyNote}!`, 'gold');
  checkQuests();
  saveGame(false);
  renderCraftModal();
}

function renderCraftModal() {
  const invList = document.getElementById('inv-list');
  invList.innerHTML = '';
  const owned = Object.entries(inventory).filter(([, c]) => c > 0);
  if (owned.length === 0) {
    invList.innerHTML = '<div style="font-size:12px; color:#cbb59c;">Tu mochila está vacía. ¡Recoge bloques, peces o almejas!</div>';
  }
  for (const [itemId, count] of owned) {
    const def = ITEMS[itemId];
    if (!def) continue;
    const card = document.createElement('div');
    card.className = 'inv-card';
    card.draggable = true;
    card.title = `${def.desc} (Haz clic para equipar o arrastra a una casilla de la barra)`;
    card.innerHTML = `
      <img src="${getItemIcon(itemId)}" alt="${def.name}" />
      <div class="inv-card-name">${def.name}</div>
      <div class="inv-card-cnt">×${count}</div>
    `;
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer?.setData('text/plain', itemId);
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });
    card.addEventListener('click', () => {
      hotbar[selectedSlot] = itemId;
      sound.playPickup();
      updateHUD();
      renderModalHotbar();
      showToast(`Equipado: ${def.name} en casilla ${selectedSlot + 1}`);
    });
    invList.appendChild(card);
  }

  renderModalHotbar();

  const recipeList = document.getElementById('recipe-list');
  recipeList.innerHTML = '';
  for (const r of RECIPES) {
    const alreadyOwnedUpgrade = Boolean(r.upgrade && upgrades[r.upgrade]);
    const maxB = getMaxCraftable(r);
    const canCraft = maxB > 0;

    const costParts = [];
    for (const [matId, needed] of Object.entries(r.cost)) {
      const have = getCount(matId);
      const ok = have >= needed;
      const matName = ITEMS[matId]?.name || matId;
      costParts.push(`<span class="${ok ? 'cost-ok' : 'missing'}">${matName}: ${have}/${needed}</span>`);
    }

    const row = document.createElement('div');
    row.className = `recipe-row ${alreadyOwnedUpgrade ? 'done-upgrade' : canCraft ? 'craftable' : 'locked'}`;
    row.innerHTML = `
      <div class="recipe-info">
        <div class="recipe-name">${r.name}</div>
        <div class="recipe-desc">${r.desc}</div>
        <div class="recipe-cost">${alreadyOwnedUpgrade ? '<span class="cost-ok">✔ ¡Mejora desbloqueada!</span>' : costParts.join(' · ')}</div>
      </div>
    `;

    const btnGroup = document.createElement('div');
    btnGroup.className = 'craft-btn-group';

    if (r.upgrade) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-btn ${alreadyOwnedUpgrade ? '' : canCraft ? 'green' : ''}`;
      btn.textContent = alreadyOwnedUpgrade ? 'Listo' : 'Desbloquear';
      btn.disabled = !canCraft || alreadyOwnedUpgrade;
      btn.addEventListener('click', () => craftRecipeTimes(r, 1));
      btnGroup.appendChild(btn);
    } else {
      const makeBtn = (label, times, styleClass) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `px-btn ${times > 0 && maxB >= times ? styleClass : ''}`;
        b.textContent = label;
        b.disabled = maxB < times || times <= 0;
        b.addEventListener('click', () => craftRecipeTimes(r, times));
        return b;
      };
      btnGroup.appendChild(makeBtn('×1', 1, 'green'));
      btnGroup.appendChild(makeBtn('×5', 5, 'green'));
      btnGroup.appendChild(makeBtn(maxB > 0 ? `Máx (${maxB})` : 'Máx', Math.max(1, maxB), 'gold'));
    }

    row.appendChild(btnGroup);
    recipeList.appendChild(row);
  }
}

function renderJournalModal() {
  document.getElementById('journal-stats').innerHTML =
    `Almejas abiertas: <b>${stats.clamsOpened}</b> · Peces: <b>${stats.fishCaught}</b> · ` +
    `Perlas: <b>${getCount('pearl')}</b> · Perlas Doradas: <b>${getCount('golden_pearl')}</b> · ` +
    `Bloques colocados: <b>${stats.blocksPlaced}</b> · Crafteos: <b>${stats.itemsCrafted}</b>`;

  const list = document.getElementById('journal-quests');
  list.innerHTML = '';
  for (const q of QUESTS) {
    const done = completedQuests.has(q.id);
    const cur = Math.min(q.target, getQuestProgress(q));
    const row = document.createElement('div');
    row.className = `quest-row${done ? ' done' : ''}`;
    row.innerHTML = `
      <div>
        <div style="font-weight:800; font-size:13.5px; color:${done ? '#9eff8a' : '#fff6e5'}">
          ${done ? '✔ ' : '○ '}${q.title}
        </div>
        <div style="font-size:12px; color:#d8c7b0; margin-top:2px;">${q.desc}</div>
        <div style="font-size:11.5px; color:#ffd447; margin-top:3px;">Premio: ${q.rewardText}</div>
      </div>
      <div style="font-weight:900; font-size:13px; color:#9be4ff; white-space:nowrap;">
        ${done ? '¡HECHO!' : `${cur} / ${q.target}`}
      </div>
    `;
    list.appendChild(row);
  }
}

function openModal(modalEl) {
  if (document.pointerLockElement) document.exitPointerLock();
  elCraftModal.classList.add('hidden');
  elJournalModal.classList.add('hidden');
  elConfirmResetModal.classList.add('hidden');
  modalEl.classList.remove('hidden');
  if (modalEl === elCraftModal) renderCraftModal();
  if (modalEl === elJournalModal) renderJournalModal();
}

function closeModals() {
  elCraftModal.classList.add('hidden');
  elJournalModal.classList.add('hidden');
  elConfirmResetModal.classList.add('hidden');
}

// ── Day / Sunset / Night Cycle ───────────────────────────────────────────────
const TIME_MODES = [
  {
    name: 'Día',
    sky: 0x7dd4ff,
    fog: 0x8ad9ff,
    sunColor: 0xfff5d6,
    sunIntensity: 0.98,
    hemiSky: 0xe3f6ff,
    hemiGround: 0x5c7545,
    hemiInt: 0.92,
    sunPos: [24, 42, 18],
    fireflies: false,
  },
  {
    name: 'Atardecer',
    sky: 0xffa06b,
    fog: 0xffb382,
    sunColor: 0xffc06e,
    sunIntensity: 0.92,
    hemiSky: 0xffd2a8,
    hemiGround: 0x573b42,
    hemiInt: 0.78,
    sunPos: [-30, 14, 24],
    fireflies: true,
  },
  {
    name: 'Noche',
    sky: 0x1d2b53,
    fog: 0x243463,
    sunColor: 0x9ec5ff,
    sunIntensity: 0.45,
    hemiSky: 0x4f68a8,
    hemiGround: 0x1e2638,
    hemiInt: 0.62,
    sunPos: [14, 34, -22],
    fireflies: true,
  },
];
let timeModeIdx = 0;

function applyTimeMode() {
  const m = TIME_MODES[timeModeIdx];
  scene.background.setHex(m.sky);
  scene.fog.color.setHex(m.fog);
  sunLight.color.setHex(m.sunColor);
  sunLight.intensity = m.sunIntensity;
  sunLight.position.set(...m.sunPos);
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGround);
  hemiLight.intensity = m.hemiInt;
  fireflyGroup.visible = m.fireflies;
  document.getElementById('btn-time').textContent = `${m.name} (T)`;
}

// ── Save & Versioned Migration ───────────────────────────────────────────────
function saveGame(notify = true) {
  try {
    const payload = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      edits: world.edits,
      inventory,
      hotbar,
      stats,
      completedQuests: [...completedQuests],
      greetedNpcNames: [...greetedNpcNames],
      upgrades,
      playerPos: { x: player.pos.x, y: player.pos.y, z: player.pos.z },
      settings: {
        quality: qualityId,
        musicEnabled: sound.musicEnabled,
        tutorialDone,
      },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    if (notify) showToast('¡Partida de NutriaCraft guardada!');
  } catch {
    if (notify) showToast('No se pudo guardar en el navegador.', 'warn');
  }
}

setInterval(() => {
  if (document.hidden || !elTitleModal.classList.contains('hidden')) return;
  saveGame(false);
}, 20000);

// ── Camera, Placement Validation & Controls ──────────────────────────────────
let cameraYaw = Math.PI;
let cameraPitch = 0.25;
let cameraDist = 5.4;
let firstPerson = false;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let actionCooldown = 0;
let currentHit = null;

const input = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jump: false,
  dive: false,
  sprint: false,
  joyX: 0,
  joyY: 0,
};
let touchMineHeld = false;
let touchMode = isCoarsePointer;

function syncTouchMode() {
  document.body.classList.toggle('touch-mode', touchMode);
  const btn = document.getElementById('btn-touch');
  if (btn) btn.textContent = touchMode ? 'Táctil: ON' : 'Táctil: OFF';
}

function syncCameraButton() {
  const btn = document.getElementById('btn-cam');
  if (btn) btn.textContent = firstPerson ? 'Cámara: 1ª Persona (V)' : 'Cámara: 3ª Persona (V)';
}

function syncBreakModeButton() {
  const btn = document.getElementById('btn-breakmode');
  if (btn) {
    btn.textContent = breakMode ? 'Modo: Romper (B)' : 'Modo: Normal (B)';
    btn.classList.toggle('danger', breakMode);
  }
  elCrosshair.classList.toggle('break-mode', breakMode);
}

function syncMusicButton() {
  document.getElementById('btn-music').textContent = `Música: ${sound.musicEnabled ? 'ON' : 'OFF'}`;
}

syncTouchMode();
syncCameraButton();
syncBreakModeButton();
syncMusicButton();

function toggleCameraMode() {
  firstPerson = !firstPerson;
  syncCameraButton();
  showToast(firstPerson ? 'Cámara cambiada a: 1ª Persona' : 'Cámara cambiada a: 3ª Persona');
}

function toggleBreakMode() {
  breakMode = !breakMode;
  syncBreakModeButton();
  showToast(breakMode ? 'Modo Romper activado: apunta y pulsa Picar para quitar bloques.' : 'Modo Normal activado.');
}

function updateCameraTransform() {
  const headTarget = new THREE.Vector3(player.pos.x, player.pos.y + 0.72, player.pos.z);

  if (firstPerson) {
    player.mesh.visible = false;
    camera.position.copy(headTarget);
    const lookDir = new THREE.Vector3(
      -Math.sin(cameraYaw) * Math.cos(cameraPitch),
      -Math.sin(cameraPitch),
      -Math.cos(cameraYaw) * Math.cos(cameraPitch)
    );
    camera.lookAt(headTarget.clone().add(lookDir));
    return;
  }

  const offset = new THREE.Vector3(
    Math.sin(cameraYaw) * Math.cos(cameraPitch),
    Math.sin(cameraPitch),
    Math.cos(cameraYaw) * Math.cos(cameraPitch)
  );

  // Padded multi-ray camera collision so the lens & near plane never clip inside/under blocks
  const camRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const camUp = new THREE.Vector3().crossVectors(offset, camRight).normalize();
  const pad = 0.20;
  const probeOffsets = [
    [0, 0],
    [pad, 0],
    [-pad, 0],
    [0, pad],
    [0, -pad],
    [pad * 0.7, -pad * 0.7],
    [-pad * 0.7, -pad * 0.7],
  ];

  let dist = cameraDist;
  const probeOrigin = new THREE.Vector3();
  for (const [rx, ry] of probeOffsets) {
    probeOrigin.copy(headTarget).addScaledVector(camRight, rx).addScaledVector(camUp, ry);
    const startBlock = world.getBlock(probeOrigin.x, probeOrigin.y, probeOrigin.z);
    if (BLOCK_INFO[startBlock]?.solid) continue;
    const hit = world.raycast(probeOrigin, offset, dist);
    if (hit && hit.dist < dist) {
      dist = Math.max(0, hit.dist - 0.30);
    }
  }

  // If terrain/wall pushes camera very close to otter, cleanly switch to unobstructed head view
  if (dist < 1.05) {
    player.mesh.visible = false;
    camera.position.copy(headTarget);
    camera.lookAt(headTarget.clone().sub(offset));
    return;
  }

  player.mesh.visible = true;
  camera.position.copy(headTarget).addScaledVector(offset, dist);

  // Near-plane floor/ceiling clearance guard so grass blocks never slice across the viewport
  const belowB = world.getBlock(camera.position.x, camera.position.y - 0.24, camera.position.z);
  const belowInfo = BLOCK_INFO[belowB];
  if (belowInfo && belowInfo.solid && !belowInfo.flat) {
    const safeY = Math.floor(camera.position.y - 0.24) + 1.24;
    if (camera.position.y < safeY) {
      const ceilB = world.getBlock(camera.position.x, safeY + 0.18, camera.position.z);
      if (BLOCK_INFO[ceilB]?.solid) {
        player.mesh.visible = false;
        camera.position.copy(headTarget);
        camera.lookAt(headTarget.clone().sub(offset));
        return;
      }
      camera.position.y = safeY;
    }
  }

  camera.lookAt(headTarget);
}

function computeTargetBlock() {
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const maxReach = firstPerson ? 6.5 : cameraDist + 6.2;
  const hit = world.raycast(camera.position, camDir, maxReach);
  if (!hit) return null;

  const blockCenter = new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  if (blockCenter.distanceTo(player.pos) > 6.8) return null;
  return hit;
}

// Compute placement target & check whether it collides with player AABB or camera volume
function evaluatePlacementCandidate(def) {
  if (!def || def.kind !== 'block') return null;

  let px, py, pz;
  if (def.blockId === B.LILYPAD && !currentHit) {
    const fx = Math.floor(player.pos.x + Math.sin(player.yaw) * 1.4);
    const fz = Math.floor(player.pos.z + Math.cos(player.yaw) * 1.4);
    if (world.getBlock(fx, WATER_LEVEL, fz) === B.WATER && world.getBlock(fx, WATER_LEVEL + 1, fz) === B.AIR) {
      px = fx; py = WATER_LEVEL + 1; pz = fz;
    } else {
      return null;
    }
  } else if (currentHit) {
    px = currentHit.placeX;
    py = currentHit.placeY;
    pz = currentHit.placeZ;
    if (def.blockId === B.LILYPAD && py <= WATER_LEVEL && world.getBlock(px, WATER_LEVEL, pz) === B.WATER) {
      py = WATER_LEVEL + 1;
    }
  } else {
    return null;
  }

  if (!world.inBounds(px, py, pz)) return { px, py, pz, valid: false, reason: 'No cabe aquí: fuera del valle.' };
  const existing = world.getBlock(px, py, pz);
  if (existing !== B.AIR && existing !== B.WATER) {
    return { px, py, pz, valid: false, reason: 'No cabe aquí: ya hay otro bloque.' };
  }

  if (def.blockId !== B.LILYPAD) {
    // Full AABB check against otter player body
    const r = player.radius + 0.08;
    const overlapsPlayer =
      px < player.pos.x + r &&
      px + 1 > player.pos.x - r &&
      py < player.pos.y + player.height + 0.05 &&
      py + 1 > player.pos.y - 0.02 &&
      pz < player.pos.z + r &&
      pz + 1 > player.pos.z - r;
    if (overlapsPlayer) {
      return { px, py, pz, valid: false, reason: 'No cabe aquí: estás encima de ese hueco.' };
    }

    // Camera volume guard (prevents blocking 1st-person screen or clipping camera!)
    const camPad = firstPerson ? 0.52 : 0.36;
    const overlapsCamera =
      px < camera.position.x + camPad &&
      px + 1 > camera.position.x - camPad &&
      py < camera.position.y + camPad &&
      py + 1 > camera.position.y - camPad &&
      pz < camera.position.z + camPad &&
      pz + 1 > camera.position.z - camPad;
    if (overlapsCamera) {
      return { px, py, pz, valid: false, reason: 'No cabe aquí: taparía tu cámara.' };
    }
  }

  return { px, py, pz, prevBlock: existing, valid: true, reason: '' };
}

// Primary action: Picar / Atrapar (Left-Click / F / Touch Mine)
function doPrimaryAction() {
  if (actionCooldown > 0 || isModalOpen()) return;
  sound.unlock();
  player.triggerSwing();

  // Catch fish unless strictly in Break Mode
  if (!breakMode) {
    const caught = entities.tryCatchFish(player.pos, 2.7);
    if (caught) {
      addItem(caught.id, 1);
      stats.fishCaught++;
      if (caught.id === 'fish_blue' || caught.id === 'fish_gold') stats.rareFishCaught++;
      sound.playPickup();
      showToast(`¡Atrapaste un ${caught.name}!`, 'gold');
      checkQuests();
      actionCooldown = 0.22;
      return;
    }
  }

  if (!currentHit) return;
  const { x, y, z, block } = currentHit;
  const info = BLOCK_INFO[block];
  if (!info || info.unbreakable) return;

  let replaceWith = B.AIR;
  if (y <= WATER_LEVEL) {
    const adjWater =
      world.getBlock(x + 1, y, z) === B.WATER ||
      world.getBlock(x - 1, y, z) === B.WATER ||
      world.getBlock(x, y, z + 1) === B.WATER ||
      world.getBlock(x, y, z - 1) === B.WATER ||
      world.getBlock(x, y + 1, z) === B.WATER;
    if (adjWater && block !== B.LILYPAD) replaceWith = B.WATER;
  }

  world.setBlock(x, y, z, replaceWith, true);
  entities.spawnParticles(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), info.color || '#cccccc', 9, 'burst');
  sound.playBreak();

  if (info.drop) addItem(info.drop, 1);
  stats.blocksBroken++;
  actionCooldown = player.hasMasterStone ? 0.1 : 0.19;
}

// Secondary action: Poner / Usar (Right-Click / R / Touch Use)
function doSecondaryAction() {
  if (actionCooldown > 0 || isModalOpen()) return;
  sound.unlock();
  const itemId = hotbar[selectedSlot];
  if (!itemId || getCount(itemId) <= 0) {
    showToast('Esta casilla está vacía. Elige otro objeto o abre la Mochila (E).');
    return;
  }
  const def = ITEMS[itemId];
  if (!def) return;

  // Open Clam on otter's belly!
  if (itemId === 'clam') {
    if (!consumeItem('clam', 1)) return;
    player.triggerClamCrack();
    stats.clamsOpened++;
    advanceTutorial('clam');

    const goldenChance = player.hasMasterStone ? 0.32 : 0.16;
    const roll = Math.random();
    if (roll < goldenChance) {
      addItem('golden_pearl', 1);
      stats.goldenPearlsFound++;
      sound.playClamCrack(true);
      entities.spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffd447, 18, 'sparkle');
      showToast('¡CLACK-POP! ¡Encontraste una PERLA DORADA rarísima!', 'gold');
    } else if (roll < 0.82) {
      addItem('pearl', 1);
      sound.playClamCrack(false);
      entities.spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xc7f7ff, 12, 'sparkle');
      showToast('¡Clack! ¡Sacaste una Perla Brillante de la almeja!');
    } else {
      addItem('pebble', 1);
      stats.pebblesFound++;
      sound.playClamCrack(false);
      entities.spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x63f2ff, 12, 'sparkle');
      showToast('¡Clack! ¡Había una Piedrita Brillante escondida!');
    }
    checkQuests();
    actionCooldown = 0.45;
    return;
  }

  // Eat Fish for Turbo boost & air refill!
  if (def.kind === 'food') {
    if (!consumeItem(itemId, 1)) return;
    player.speedBoostTimer = itemId === 'fish_gold' ? 14 : 9;
    if (itemId === 'fish_blue') player.breath = player.maxBreath;
    sound.playPickup();
    entities.spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xffe478, 12, 'sparkle');
    showToast(`¡Ñam! Comiste ${def.name}: ¡Turbo Nutria activado!`);
    actionCooldown = 0.35;
    return;
  }

  // Place Block with volume & camera protection + Undo tracking
  if (def.kind === 'block') {
    const candidate = evaluatePlacementCandidate(def);
    if (!candidate) return;
    if (!candidate.valid) {
      sound.playError();
      showToast(candidate.reason, 'warn');
      actionCooldown = 0.25;
      return;
    }

    const { px, py, pz, prevBlock } = candidate;
    if (!consumeItem(itemId, 1)) return;

    world.setBlock(px, py, pz, def.blockId, true);
    undoStack.push({ x: px, y: py, z: pz, prevBlock, itemId });
    if (undoStack.length > MAX_UNDO) undoStack.shift();

    player.triggerSwing();
    sound.playPlace();
    entities.spawnParticles(new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5), BLOCK_INFO[def.blockId].color, 5, 'burst');
    stats.blocksPlaced++;
    if (def.blockId === B.LILYPAD) stats.lilypadsPlaced++;
    if (def.blockId === B.LANTERN) stats.lanternsPlaced++;

    // Alert when the selected hotbar block runs out!
    if (getCount(itemId) === 0) {
      showToast(`¡Se acabaron los ${def.name} en tu barra rápida!`, 'warn');
    }

    checkQuests();
    actionCooldown = 0.16;
  }
}

// Undo last placed block (Ctrl+Z or Touch Undo)
function undoLastPlacedBlock() {
  if (isModalOpen()) return;
  if (undoStack.length === 0) {
    showToast('No hay ningún bloque reciente para deshacer.');
    return;
  }
  const last = undoStack.pop();
  world.setBlock(last.x, last.y, last.z, last.prevBlock, true);
  addItem(last.itemId, 1);
  sound.playUndo();
  entities.spawnParticles(new THREE.Vector3(last.x + 0.5, last.y + 0.5, last.z + 0.5), 0xffe478, 7, 'sparkle');
  showToast(`Deshecho: ${ITEMS[last.itemId]?.name || 'bloque'} devuelto a tu mochila.`);
}

function talkToNearestNPC() {
  let nearest = null;
  let bestD = 8.0;
  for (const npc of npcs) {
    const d = npc.pos.distanceTo(player.pos);
    if (d < bestD) {
      bestD = d;
      nearest = npc;
    }
  }
  if (nearest) {
    sound.playPickup();
    showToast(nearest.nextQuote(), 'npc');
    if (!greetedNpcNames.has(nearest.name)) {
      greetedNpcNames.add(nearest.name);
      stats.npcsGreeted = greetedNpcNames.size;
      checkQuests();
      saveGame(false);
    }
  } else {
    showToast('Acércate a Lula (muelle) o Burbujas (laguna) para hablar.');
  }
}

// ── Compass Helper ───────────────────────────────────────────────────────────
const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
function formatCompassTo(targetPos) {
  if (!targetPos) return '--';
  const dx = targetPos.x - player.pos.x;
  const dz = targetPos.z - player.pos.z;
  const dist = Math.round(Math.hypot(dx, dz));
  // Camera forward vector is (-sin(cameraYaw), -cos(cameraYaw))
  const worldAngle = Math.atan2(dx, -dz); // 0 = -Z
  const camFacing = -cameraYaw; // 0 = -Z
  let rel = worldAngle - camFacing;
  while (rel < 0) rel += Math.PI * 2;
  while (rel >= Math.PI * 2) rel -= Math.PI * 2;
  const sector = Math.round((rel / (Math.PI * 2)) * 8) % 8;
  return `${dist}m <span class="compass-arrow">${COMPASS_ARROWS[sector]}</span>`;
}

let compassAccum = 0;
function updateCompassHUD(dt) {
  compassAccum += dt;
  if (compassAccum < 0.16) return;
  compassAccum = 0;

  const nearClam = entities.getNearestClam(player.pos);
  const nearFish = entities.getNearestFish(player.pos);
  document.getElementById('cmp-clam').innerHTML = nearClam ? formatCompassTo(nearClam.pos) : '--';
  document.getElementById('cmp-fish').innerHTML = nearFish ? formatCompassTo(nearFish.pos) : '--';
  document.getElementById('cmp-dock').innerHTML = formatCompassTo(dockZonePos);
}

// ── Event Listeners ──────────────────────────────────────────────────────────
function handleViewportResize() {
  const vp = getViewportSize();
  camera.aspect = vp.w / Math.max(1, vp.h);
  camera.updateProjectionMatrix();
  applyQuality(qualityId, false);
  // Prevent iOS Safari scroll bounce offset
  if (window.scrollY !== 0) window.scrollTo(0, 0);
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 120));
window.visualViewport?.addEventListener('resize', handleViewportResize);

// Fullscreen API helper (works on Android Chrome, Desktop & iPad; graceful guidance on iPhone Safari)
function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function syncFullscreenButton() {
  const btn = document.getElementById('btn-fullscreen');
  if (!btn) return;
  btn.textContent = getFullscreenElement() ? '⛶ Salir' : '⛶ Pantalla';
}

async function tryEnterFullscreen(showIosHint = false) {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) {
    if (showIosHint && isIOS && !isStandalonePWA) {
      showToast('En iPhone Safari: pulsa Compartir → Añadir a pantalla de inicio para pantalla completa real.', 'npc');
    }
    return false;
  }
  try {
    await req.call(el);
    syncFullscreenButton();
    return true;
  } catch {
    if (showIosHint && isIOS && !isStandalonePWA) {
      showToast('En iPhone Safari: pulsa Compartir → Añadir a pantalla de inicio para pantalla completa real.', 'npc');
    }
    return false;
  }
}

async function toggleFullscreen() {
  if (getFullscreenElement()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) await exit.call(document).catch(() => {});
    syncFullscreenButton();
  } else {
    await tryEnterFullscreen(true);
  }
}

document.addEventListener('fullscreenchange', () => {
  syncFullscreenButton();
  handleViewportResize();
});
document.addEventListener('webkitfullscreenchange', () => {
  syncFullscreenButton();
  handleViewportResize();
});

// FPS Toggle (F3) & Keyboard Shortcuts
let fpsVisible = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'F3') {
    e.preventDefault();
    fpsVisible = !fpsVisible;
    elFpsCounter.classList.toggle('visible', fpsVisible);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault();
    undoLastPlacedBlock();
    return;
  }
  if (e.code === 'Escape') {
    closeModals();
    return;
  }
  if (!elTitleModal.classList.contains('hidden')) {
    if (e.code === 'Enter' || e.code === 'Space') {
      document.getElementById('btn-play').click();
    }
    return;
  }
  if (e.code === 'KeyE') {
    e.preventDefault();
    if (elCraftModal.classList.contains('hidden')) openModal(elCraftModal);
    else closeModals();
    return;
  }
  if (e.code === 'KeyJ') {
    e.preventDefault();
    if (elJournalModal.classList.contains('hidden')) openModal(elJournalModal);
    else closeModals();
    return;
  }
  if (isModalOpen()) return;

  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.forward = true; break;
    case 'KeyS': case 'ArrowDown': input.backward = true; break;
    case 'KeyA': case 'ArrowLeft': input.left = true; break;
    case 'KeyD': case 'ArrowRight': input.right = true; break;
    case 'Space':
      e.preventDefault();
      if (!input.jump) player.queueJump();
      input.jump = true;
      break;
    case 'ControlLeft': case 'ControlRight': case 'KeyC': input.dive = true; break;
    case 'ShiftLeft': case 'ShiftRight': input.sprint = true; break;
    case 'KeyF': doPrimaryAction(); break;
    case 'KeyR': doSecondaryAction(); break;
    case 'KeyG': talkToNearestNPC(); break;
    case 'KeyH':
      setControlsHelpVisible(elControlsMini.classList.contains('collapsed'));
      break;
    case 'KeyB':
      toggleBreakMode();
      break;
    case 'KeyV':
      toggleCameraMode();
      break;
    case 'KeyT':
      timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
      applyTimeMode();
      showToast(`Hora cambiada a: ${TIME_MODES[timeModeIdx].name}`);
      break;
    case 'KeyM': {
      sound.toggleMusic();
      syncMusicButton();
      saveGame(false);
      break;
    }
    default:
      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 1 && num <= HOTBAR_SIZE) {
          selectedSlot = num - 1;
          updateHUD();
        }
      }
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.forward = false; break;
    case 'KeyS': case 'ArrowDown': input.backward = false; break;
    case 'KeyA': case 'ArrowLeft': input.left = false; break;
    case 'KeyD': case 'ArrowRight': input.right = false; break;
    case 'Space': e.preventDefault(); input.jump = false; break;
    case 'ControlLeft': case 'ControlRight': case 'KeyC': input.dive = false; break;
    case 'ShiftLeft': case 'ShiftRight': input.sprint = false; break;
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  if (isModalOpen()) return;
  sound.unlock();

  if (touchMode) {
    if (e.button === 0) {
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
    return;
  }

  if (document.pointerLockElement === canvas) {
    if (e.button === 0) doPrimaryAction();
    else if (e.button === 2) doSecondaryAction();
    return;
  }

  if (e.button === 0) {
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    canvas.requestPointerLock?.();
    doPrimaryAction();
  } else if (e.button === 2) {
    doSecondaryAction();
  }
});

window.addEventListener('mouseup', () => { isDragging = false; });

window.addEventListener('mousemove', (e) => {
  if (isModalOpen()) return;
  if (document.pointerLockElement === canvas) {
    cameraYaw -= e.movementX * 0.0028;
    cameraPitch = Math.max(-1.15, Math.min(1.25, cameraPitch + e.movementY * 0.0025));
  } else if (isDragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    cameraYaw -= dx * 0.006;
    cameraPitch = Math.max(-1.15, Math.min(1.25, cameraPitch + dy * 0.005));
  }
});

window.addEventListener('wheel', (e) => {
  if (isModalOpen()) return;
  if (e.deltaY > 0) selectedSlot = (selectedSlot + 1) % HOTBAR_SIZE;
  else selectedSlot = (selectedSlot - 1 + HOTBAR_SIZE) % HOTBAR_SIZE;
  updateHUD();
}, { passive: true });

// HUD Buttons
const elSecondaryButtons = document.getElementById('secondary-buttons');
document.getElementById('btn-mobile-menu').addEventListener('click', (e) => {
  e.stopPropagation();
  elSecondaryButtons.classList.toggle('open');
});
elSecondaryButtons.addEventListener('click', () => {
  elSecondaryButtons.classList.remove('open');
});
document.getElementById('btn-fullscreen').addEventListener('click', () => {
  toggleFullscreen();
});

document.getElementById('btn-play').addEventListener('click', () => {
  elTitleModal.classList.add('hidden');
  sound.unlock();
  sound.playPickup();
  if (isCoarsePointer && !getFullscreenElement()) {
    tryEnterFullscreen(false);
  }
  handleViewportResize();
  tutorialStartPos = player.pos.clone();
  updateTutorialUI();
  scheduleHelpAutoHide();
  showToast('¡Bienvenido al Valle del Río! Usa la brújula superior para explorar.', 'npc');
});
const elSkipTut = document.getElementById('btn-skip-tut');
elSkipTut.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  finishTutorial(false);
});
elSkipTut.addEventListener('click', (e) => {
  e.stopPropagation();
  finishTutorial(false);
});
document.getElementById('btn-craft').addEventListener('click', () => openModal(elCraftModal));
document.getElementById('btn-journal').addEventListener('click', () => openModal(elJournalModal));
document.getElementById('btn-close-craft').addEventListener('click', closeModals);
document.getElementById('btn-close-journal').addEventListener('click', closeModals);
document.getElementById('btn-cam').addEventListener('click', toggleCameraMode);
document.getElementById('btn-breakmode').addEventListener('click', toggleBreakMode);
document.getElementById('btn-time').addEventListener('click', () => {
  timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
  applyTimeMode();
  showToast(`Hora cambiada a: ${TIME_MODES[timeModeIdx].name}`);
});
document.getElementById('btn-quality').addEventListener('click', () => {
  const nextIdx = (QUALITY_ORDER.indexOf(qualityId) + 1) % QUALITY_ORDER.length;
  applyQuality(QUALITY_ORDER[nextIdx], true);
});
document.getElementById('btn-music').addEventListener('click', () => {
  sound.toggleMusic();
  syncMusicButton();
  saveGame(false);
});
document.getElementById('btn-touch').addEventListener('click', () => {
  touchMode = !touchMode;
  syncTouchMode();
});
document.getElementById('btn-help').addEventListener('click', () => {
  setControlsHelpVisible(elControlsMini.classList.contains('collapsed'));
});
document.getElementById('btn-allow-portrait').addEventListener('click', () => {
  document.body.classList.add('allow-portrait');
});
document.getElementById('btn-save-now').addEventListener('click', () => saveGame(true));

// Reset Confirmation Flow
document.getElementById('btn-reset-world').addEventListener('click', () => {
  openModal(elConfirmResetModal);
});
document.getElementById('btn-cancel-reset').addEventListener('click', () => {
  openModal(elJournalModal);
});
document.getElementById('btn-confirm-reset').addEventListener('click', () => {
  localStorage.removeItem(SAVE_KEY);
  location.reload();
});

// ── Mobile / Multi-Touch Controls ────────────────────────────────────────────
const joyZone = document.getElementById('touch-joy-zone');
const joyBase = document.getElementById('touch-joy-base');
const joyKnob = document.getElementById('touch-joy-knob');
let joyPointerId = null;
let joyCenterX = 0;
let joyCenterY = 0;
const JOY_MAX_R = 38;

function updateJoystickFromPoint(clientX, clientY) {
  let dx = clientX - joyCenterX;
  let dy = clientY - joyCenterY;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX_R) {
    dx = (dx / dist) * JOY_MAX_R;
    dy = (dy / dist) * JOY_MAX_R;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  input.joyX = dx / JOY_MAX_R;
  input.joyY = -dy / JOY_MAX_R;
}

function resetJoystick() {
  joyPointerId = null;
  input.joyX = 0;
  input.joyY = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

joyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  if (joyPointerId !== null) return;
  joyPointerId = e.pointerId;
  try {
    joyZone.setPointerCapture?.(e.pointerId);
  } catch {
    // Ignore pointer capture errors on mobile WebKit
  }
  const rect = joyBase.getBoundingClientRect();
  joyCenterX = rect.left + rect.width / 2;
  joyCenterY = rect.top + rect.height / 2;
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.preventDefault();
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joyZone.addEventListener('pointerup', (e) => { if (e.pointerId === joyPointerId) resetJoystick(); });
joyZone.addEventListener('pointercancel', (e) => { if (e.pointerId === joyPointerId) resetJoystick(); });

// Canvas touch-drag camera look
let lookTouchId = null;
let lookLastX = 0;
let lookLastY = 0;

canvas.addEventListener('touchstart', (e) => {
  if (!touchMode) {
    touchMode = true;
    syncTouchMode();
  }
  if (isModalOpen()) return;
  sound.unlock();
  if (lookTouchId === null && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lookLastX = t.clientX;
    lookLastY = t.clientY;
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (isModalOpen() || lookTouchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      e.preventDefault();
      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      lookLastX = t.clientX;
      lookLastY = t.clientY;
      cameraYaw -= dx * 0.0068;
      cameraPitch = Math.max(-1.15, Math.min(1.25, cameraPitch + dy * 0.0055));
      break;
    }
  }
}, { passive: false });

const endLookTouch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) { lookTouchId = null; break; }
  }
};
canvas.addEventListener('touchend', endLookTouch, { passive: true });
canvas.addEventListener('touchcancel', endLookTouch, { passive: true });

function bindHoldTouchButton(id, onDown, onUp) {
  const el = document.getElementById(id);
  if (!el) return;
  let activePid = null;
  let isHeld = false;

  const press = (pid) => {
    sound.unlock();
    if (isHeld) return;
    isHeld = true;
    activePid = pid;
    el.classList.add('pressed');
    onDown();
  };

  const release = (pid = null) => {
    if (!isHeld) return;
    if (pid !== null && activePid !== null && pid !== activePid) return;
    isHeld = false;
    activePid = null;
    el.classList.remove('pressed');
    onUp();
  };

  // Prevent iOS Safari native touch gestures / callout / edge-swipe from cancelling button holds
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
  }, { passive: false });

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors on mobile WebKit
    }
    press(e.pointerId);
  });

  el.addEventListener('pointerup', (e) => release(e.pointerId));
  el.addEventListener('pointercancel', (e) => release(e.pointerId));
  el.addEventListener('lostpointercapture', (e) => release(e.pointerId));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

bindHoldTouchButton('t-mine', () => { touchMineHeld = true; doPrimaryAction(); }, () => { touchMineHeld = false; });
bindHoldTouchButton('t-use', () => { doSecondaryAction(); }, () => {});
bindHoldTouchButton('t-jump', () => {
  input.jump = true;
  player.queueJump();
}, () => {
  input.jump = false;
});
bindHoldTouchButton('t-dive', () => { input.dive = true; }, () => { input.dive = false; });
bindHoldTouchButton('t-talk', () => { talkToNearestNPC(); }, () => {});
bindHoldTouchButton('t-undo', () => { undoLastPlacedBlock(); }, () => {});

// ── Breath HUD Updater ───────────────────────────────────────────────────────
function renderBreathHUD() {
  const show = player.headUnderwater || player.breath < player.maxBreath - 0.1;
  elBreathBar.classList.toggle('visible', show);
  if (!show) return;
  const totalDots = 10;
  const filled = Math.ceil((player.breath / player.maxBreath) * totalDots);
  if (elBreathBar.children.length !== totalDots) {
    elBreathBar.innerHTML = '';
    for (let i = 0; i < totalDots; i++) {
      const d = document.createElement('div');
      d.className = 'bubble-dot';
      elBreathBar.appendChild(d);
    }
  }
  for (let i = 0; i < totalDots; i++) {
    elBreathBar.children[i].classList.toggle('empty', i >= filled);
  }
}

// ── Pause Render Loop When Tab Is Hidden (document.hidden) ───────────────────
let rafId = null;
let isTabPaused = document.hidden;
let lastTime = performance.now();
let elapsed = 0;
let fpsFrames = 0;
let fpsLastSample = performance.now();
let currentFps = 60;

function startLoop() {
  if (rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(animate);
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

document.addEventListener('visibilitychange', () => {
  isTabPaused = document.hidden;
  sound.setPaused(isTabPaused);
  if (isTabPaused) {
    // Release held keys cleanly when tab loses visibility
    input.forward = input.backward = input.left = input.right = input.jump = input.dive = input.sprint = false;
    touchMineHeld = false;
    resetJoystick();
    stopLoop();
  } else {
    startLoop();
  }
});

// ── Initialize & Main Loop ───────────────────────────────────────────────────
applyQuality(qualityId, false);
applyTimeMode();
updateHUD();

function animate(now) {
  if (isTabPaused) {
    rafId = null;
    return;
  }
  rafId = requestAnimationFrame(animate);

  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  // FPS sampling
  fpsFrames++;
  if (now - fpsLastSample >= 400) {
    currentFps = Math.round((fpsFrames * 1000) / (now - fpsLastSample));
    fpsFrames = 0;
    fpsLastSample = now;
    if (fpsVisible) {
      elFpsCounter.textContent =
        `FPS: ${currentFps} | Calidad: ${QUALITY_PRESETS[qualityId].label} | DPR: ${currentDpr.toFixed(2)} | ` +
        `Pos: ${player.pos.x.toFixed(1)}, ${player.pos.y.toFixed(1)}, ${player.pos.z.toFixed(1)}`;
    }
  }

  actionCooldown = Math.max(0, actionCooldown - dt);
  if (touchMineHeld && actionCooldown <= 0 && !isModalOpen()) {
    doPrimaryAction();
  }

  if (!isModalOpen()) {
    player.update(dt, input, cameraYaw, cameraPitch, {
      onJump: () => {
        sound.playJump();
        advanceTutorial('jump');
      },
      onSplash: (p) => {
        sound.playSplash();
        entities.spawnParticles(p.add(new THREE.Vector3(0, 0.4, 0)), 0x8be2ff, 12, 'burst');
      },
      onBubble: (p) => {
        sound.playBubble();
        entities.spawnParticles(p, 0xcff7ff, 2, 'bubble');
      },
      onSwim: () => {
        sound.playSwim();
      },
      onBreathFloat: () => {
        sound.playSplash();
        showToast('¡Glub glub! Subiendo a tomar aire fresco.');
      },
    });

    // Check tutorial progress triggers
    if (!tutorialDone) {
      const step = TUTORIAL_STEPS[tutorialStepIdx];
      if (step?.id === 'move' && player.pos.distanceTo(tutorialStartPos) > 1.8) {
        advanceTutorial('move');
      } else if (step?.id === 'dive' && player.headUnderwater) {
        advanceTutorial('dive');
      }
      if (tutorialMarker.visible && TUTORIAL_STEPS[tutorialStepIdx]) {
        const mPos = TUTORIAL_STEPS[tutorialStepIdx].markerPos();
        tutorialMarker.position.copy(mPos);
        tutDiamond.position.y = 0.85 + Math.sin(elapsed * 4.5) * 0.22;
        tutDiamond.rotation.y += dt * 2.5;
        tutRing.rotation.y -= dt * 1.4;
      }
    }
  }

  // Update river entities
  entities.update(dt, player.pos, input.sprint || player.speedBoostTimer > 0, {
    onCatchFish: (species) => {
      addItem(species.id, 1);
      stats.fishCaught++;
      if (species.id === 'fish_blue' || species.id === 'fish_gold') stats.rareFishCaught++;
      sound.playPickup();
      showToast(`¡Atrapaste un ${species.name}!`, 'gold');
      checkQuests();
    },
    onCollectClam: () => {
      addItem('clam', 1);
      sound.playPickup();
      showToast('¡Recogiste una Almeja! Usa Poner / Usar (Clic Der o R) para abrirla.');
    },
    onCollectPebble: () => {
      addItem('pebble', 1);
      stats.pebblesFound++;
      sound.playPickup();
      showToast('¡Piedrita Brillante encontrada! ✨', 'gold');
      checkQuests();
    },
  });

  // Update friendly NPC otters
  for (const npc of npcs) npc.update(dt, player.pos);

  // Drift clouds gently
  for (const c of cloudGroup.children) {
    c.position.x += dt * 0.45;
    if (c.position.x > WORLD_X + 6) c.position.x = -6;
  }

  // Animate fireflies during sunset/night
  if (fireflyGroup.visible) {
    for (const f of fireflies) {
      f.mesh.position.x = f.bx + Math.sin(elapsed * 0.9 + f.phase) * 1.4;
      f.mesh.position.y = f.by + Math.cos(elapsed * 1.5 + f.phase) * 0.55;
      f.mesh.position.z = f.bz + Math.cos(elapsed * 0.8 + f.phase) * 1.4;
    }
  }

  // Subtle water shimmer
  world.waterMat.opacity = 0.72 + Math.sin(elapsed * 2.2) * 0.04;

  // Update camera, target block highlight & ghost block placement preview
  updateCameraTransform();
  currentHit = computeTargetBlock();
  if (currentHit && !isModalOpen()) {
    targetBox.visible = true;
    targetBox.position.set(currentHit.x + 0.5, currentHit.y + 0.5, currentHit.z + 0.5);
    targetMat.color.setHex(breakMode ? 0xff5b3a : 0x1a140f);
    elCrosshair.classList.add('target');
  } else {
    targetBox.visible = false;
    elCrosshair.classList.remove('target');
  }

  // Ghost preview when holding a block (and not in Break Mode)
  const selId = hotbar[selectedSlot];
  const selDef = selId && getCount(selId) > 0 ? ITEMS[selId] : null;
  if (!isModalOpen() && !breakMode && selDef && selDef.kind === 'block') {
    const cand = evaluatePlacementCandidate(selDef);
    if (cand) {
      ghostGroup.visible = true;
      const isFlat = selDef.blockId === B.LILYPAD;
      ghostGroup.scale.set(1, isFlat ? 0.16 : 1, 1);
      ghostGroup.position.set(cand.px + 0.5, cand.py + (isFlat ? 0.02 : 0.5), cand.pz + 0.5);
      ghostFillMat.color.setHex(cand.valid ? 0x66ffaa : 0xff5252);
      ghostEdgeMat.color.setHex(cand.valid ? 0xc2ffdf : 0xffa6a6);
    } else {
      ghostGroup.visible = false;
    }
  } else {
    ghostGroup.visible = false;
  }

  // Compass, underwater tint, breath bubbles & turbo pill
  updateCompassHUD(dt);
  elUnderwater.classList.toggle('active', player.headUnderwater);
  elTurboPill.classList.toggle('visible', player.speedBoostTimer > 0);
  renderBreathHUD();

  renderer.render(scene, camera);
}

if (!isTabPaused) startLoop();
