import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import RAPIER from "@dimforge/rapier3d-compat";
import { SHARDS, SHARD_MAP, ALL_RECIPES, getRecipe } from "./recipes.js";
import {
  createStoneTextures,
  createRuneCircleTexture,
  createVoidVortexTexture,
  createSkyGradientMaterial
} from "./textures.js";
import { loadTripoAssets } from "./assets.js";
import { ForgeAudio } from "./audio.js";

const COLS = 3;
const ROWS = 5;
const TILE_W = 1.78;
const TILE_D = 2.18;
const COL_SPACING = 1.88;
const ROW_SPACING = 2.25;
const BRIDGE_Z_START = -3.7;
const BRIDGE_HALF_W = 2.9;
const SPAWN_Z = 9.4;
const BREACH_Z = -5.45;
const ANVIL_POS = new THREE.Vector3(0, 0, -9.35);

const DEFAULT_CAM_POS = new THREE.Vector3(10.8, 11.2, 11.8);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0.85, -1.6);

const ENEMY_TYPES = {
  skirmisher: {
    name: "Void Skirmisher",
    hp: 48,
    speed: 2.05,
    radius: 0.36,
    height: 1.05,
    mass: 1.0,
    reward: 14,
    breachDamage: 10,
    color: 0x3b2c66,
    glow: 0xd94fff
  },
  stalker: {
    name: "Rift Stalker",
    hp: 62,
    speed: 2.6,
    radius: 0.34,
    height: 1.25,
    mass: 0.9,
    reward: 18,
    breachDamage: 12,
    color: 0x2a2450,
    glow: 0x9b5cff
  },
  brute: {
    name: "Void Brute",
    hp: 135,
    speed: 1.25,
    radius: 0.5,
    height: 1.55,
    mass: 1.9,
    reward: 26,
    breachDamage: 18,
    color: 0x271d38,
    glow: 0xc244d9
  },
  breaker: {
    name: "Aegis Breaker",
    hp: 165,
    speed: 1.15,
    radius: 0.52,
    height: 1.68,
    mass: 2.1,
    reward: 32,
    breachDamage: 22,
    color: 0x1d1a2e,
    glow: 0xff4f9e
  },
  weaver: {
    name: "Void Weaver",
    hp: 82,
    speed: 1.75,
    radius: 0.38,
    height: 1.4,
    mass: 1.1,
    reward: 22,
    breachDamage: 15,
    color: 0x34204f,
    glow: 0x7a7dff
  },
  colossus: {
    name: "Chapter Zero Colossus",
    hp: 680,
    speed: 0.78,
    radius: 0.85,
    height: 2.95,
    mass: 4.5,
    reward: 150,
    breachDamage: 50,
    color: 0x1f1930,
    glow: 0xff5a8f,
    isBoss: true
  }
};

const WAVES = [
  {
    name: "Void Vanguard",
    spawns: [
      { type: "skirmisher", delay: 0.4, lane: 0 },
      { type: "skirmisher", delay: 1.1, lane: -1 },
      { type: "skirmisher", delay: 1.1, lane: 1 },
      { type: "skirmisher", delay: 1.4, lane: 0 },
      { type: "skirmisher", delay: 1.0, lane: -1 },
      { type: "skirmisher", delay: 1.2, lane: 1 }
    ]
  },
  {
    name: "Rift Surge",
    spawns: [
      { type: "brute", delay: 0.4, lane: 0 },
      { type: "stalker", delay: 0.8, lane: -1 },
      { type: "stalker", delay: 0.8, lane: 1 },
      { type: "stalker", delay: 1.2, lane: 0 },
      { type: "brute", delay: 1.4, lane: -1 },
      { type: "stalker", delay: 0.9, lane: 1 },
      { type: "brute", delay: 1.5, lane: 1 },
      { type: "stalker", delay: 1.0, lane: -1 },
      { type: "brute", delay: 1.5, lane: 0 }
    ]
  },
  {
    name: "Breaker Phalanx",
    spawns: [
      { type: "breaker", delay: 0.5, lane: 0 },
      { type: "weaver", delay: 0.7, lane: -1 },
      { type: "weaver", delay: 0.7, lane: 1 },
      { type: "stalker", delay: 0.9, lane: 0 },
      { type: "breaker", delay: 1.3, lane: -1 },
      { type: "breaker", delay: 1.3, lane: 1 },
      { type: "weaver", delay: 0.9, lane: 0 },
      { type: "stalker", delay: 0.8, lane: -1 },
      { type: "stalker", delay: 0.8, lane: 1 },
      { type: "breaker", delay: 1.2, lane: 0 },
      { type: "weaver", delay: 1.0, lane: -1 },
      { type: "breaker", delay: 1.4, lane: 1 }
    ]
  },
  {
    name: "Chapter Zero Colossus",
    spawns: [
      { type: "stalker", delay: 0.4, lane: -1 },
      { type: "stalker", delay: 0.4, lane: 1 },
      { type: "colossus", delay: 1.2, lane: 0 },
      { type: "weaver", delay: 2.0, lane: -1 },
      { type: "weaver", delay: 2.0, lane: 1 }
    ]
  }
];

const state = {
  wave: 0,
  waveActive: false,
  essence: 150,
  integrity: 100,
  ringOuts: 0,
  kills: 0,
  forgedCount: 0,
  selectedShards: ["kinetic", "kinetic"],
  pendingRecipe: null,
  selectedUnit: null,
  runStartedAt: null,
  runEnded: false,
  victory: false,
  lastWinningRecipe: "Titan Ram (Kinetic Iron + Kinetic Iron)",
  spawnQueue: [],
  spawnTimer: 0,
  shakeIntensity: 0,
  hitFlash: 0,
  elapsed: 0
};

const dom = {
  canvas: document.getElementById("game-canvas"),
  floatingLabels: document.getElementById("floating-labels"),
  loadingOverlay: document.getElementById("loading-overlay"),
  loadingStatus: document.getElementById("loading-status"),
  hudWave: document.getElementById("hud-wave"),
  hudEssence: document.getElementById("hud-essence"),
  hudIntegrity: document.getElementById("hud-integrity"),
  hudRingouts: document.getElementById("hud-ringouts"),
  statusBanner: document.getElementById("status-banner"),
  shardPicker: document.getElementById("shard-picker"),
  previewSlots: document.getElementById("preview-slots"),
  previewCost: document.getElementById("preview-cost"),
  previewName: document.getElementById("preview-name"),
  previewRole: document.getElementById("preview-role"),
  btnForge: document.getElementById("btn-forge"),
  btnWave: document.getElementById("btn-wave"),
  btnAssets: document.getElementById("btn-assets"),
  btnRecipes: document.getElementById("btn-recipes"),
  btnAudio: document.getElementById("btn-audio"),
  btnCamera: document.getElementById("btn-camera"),
  btnReset: document.getElementById("btn-reset"),
  assetsDrawer: document.getElementById("assets-drawer"),
  recipesDrawer: document.getElementById("recipes-drawer"),
  btnCloseAssets: document.getElementById("btn-close-assets"),
  btnCloseRecipes: document.getElementById("btn-close-recipes"),
  btnFocusAnvil: document.getElementById("btn-focus-anvil"),
  btnFocusBridge: document.getElementById("btn-focus-bridge"),
  assetsList: document.getElementById("assets-list"),
  recipesList: document.getElementById("recipes-list"),
  unitPopover: document.getElementById("unit-popover"),
  unitPopoverTitle: document.getElementById("unit-popover-title"),
  unitPopoverStats: document.getElementById("unit-popover-stats"),
  btnRefundUnit: document.getElementById("btn-refund-unit"),
  endModal: document.getElementById("end-modal"),
  endKicker: document.getElementById("end-kicker"),
  endTitle: document.getElementById("end-title"),
  endSummary: document.getElementById("end-summary"),
  endStats: document.getElementById("end-stats"),
  trophyBox: document.getElementById("trophy-box"),
  trophyCommand: document.getElementById("trophy-command"),
  trophyJson: document.getElementById("trophy-json"),
  btnPlayAgain: document.getElementById("btn-play-again"),
  btnCloseModal: document.getElementById("btn-close-modal")
};

const audio = new ForgeAudio();
let renderer;
let scene;
let camera;
let controls;
let world;
let assetsBundle;
let anvilGroup;
let anvilRuneRing;
let forgeLight;
let forgeCoreMesh;
let vortexMesh;
let vortexRing;
let pendingUnitMesh = null;
let pendingBeacon = null;
let hoverTile = null;
let hoverRangeMesh = null;
let floatingObelisks = [];
let embers;
let emberPositions;
let raycaster = new THREE.Raycaster();
let pointerNdc = new THREE.Vector2();
let rafId = null;
let lastFrameTime = 0;
let isPausedByVisibility = false;
let camLerpTargetPos = null;
let camLerpLookAt = null;

const tiles = [];
const tileMeshes = [];
const guardians = [];
const enemies = [];
const vfxList = [];
const floatingTexts = [];
const unitClickMeshes = [];

function setBanner(htmlText) {
  dom.statusBanner.innerHTML = htmlText;
}

function updateHud() {
  dom.hudWave.textContent = `${state.wave} / ${WAVES.length}`;
  dom.hudEssence.textContent = String(Math.floor(state.essence));
  dom.hudIntegrity.textContent = String(Math.max(0, Math.floor(state.integrity)));
  dom.hudRingouts.textContent = String(state.ringOuts);

  const [a, b] = state.selectedShards;
  const recipe = getRecipe(a, b);
  dom.previewSlots.textContent = `${SHARD_MAP[a].short} + ${SHARD_MAP[b].short}`;
  dom.previewCost.textContent = `${recipe.cost}E`;
  dom.previewName.textContent = recipe.name;
  dom.previewRole.textContent = recipe.role;

  const shardBtns = dom.shardPicker.querySelectorAll(".shard-btn");
  shardBtns.forEach((btn) => {
    const id = btn.dataset.shardId;
    const count = state.selectedShards.filter((s) => s === id).length;
    btn.classList.toggle("is-selected", count > 0);
    btn.dataset.count = String(count);
    const keyEl = btn.querySelector(".shard-key");
    if (keyEl) {
      keyEl.textContent = count === 2 ? "x2" : count === 1 ? "x1" : `[${SHARD_MAP[id].key}]`;
    }
  });

  if (state.pendingRecipe) {
    dom.btnForge.textContent = `Deploy ${state.pendingRecipe.name}`;
    dom.btnForge.disabled = true;
  } else {
    dom.btnForge.textContent = "Forge Guardian";
    dom.btnForge.disabled = state.runEnded || state.essence < recipe.cost;
  }

  if (state.runEnded) {
    dom.btnWave.disabled = true;
    dom.btnWave.textContent = state.victory ? "Completed" : "Defeated";
  } else if (state.waveActive) {
    dom.btnWave.disabled = true;
    dom.btnWave.textContent = `Wave ${state.wave} Active`;
  } else if (state.wave >= WAVES.length) {
    dom.btnWave.disabled = true;
    dom.btnWave.textContent = "Final Wave";
  } else {
    dom.btnWave.disabled = false;
    dom.btnWave.textContent =
      state.wave === 3 ? "Summon Colossus" : `Start Wave ${state.wave + 1}`;
  }
}

function buildStaticUi() {
  SHARDS.forEach((shard) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "shard-btn";
    btn.dataset.shardId = shard.id;
    btn.style.setProperty("--shard-color", shard.color);

    const dot = document.createElement("span");
    dot.className = "shard-dot";
    const label = document.createElement("span");
    label.textContent = shard.short;
    const key = document.createElement("span");
    key.className = "shard-key";
    key.textContent = `[${shard.key}]`;

    btn.append(dot, label, key);
    btn.addEventListener("click", () => selectShard(shard.id));
    dom.shardPicker.appendChild(btn);
  });

  ALL_RECIPES.forEach((recipe) => {
    const card = document.createElement("div");
    card.className = "recipe-card";
    const head = document.createElement("div");
    head.className = "recipe-card-head";
    const name = document.createElement("span");
    name.className = "recipe-card-name";
    name.textContent = recipe.name;
    const cost = document.createElement("span");
    cost.className = "preview-cost";
    cost.textContent = `${recipe.cost}E`;
    head.append(name, cost);

    const meta = document.createElement("div");
    meta.className = "asset-meta";
    const pair = recipe.key
      .split("+")
      .map((id) => SHARD_MAP[id].short)
      .join(" + ");
    meta.textContent = `${pair} | ${recipe.role} | KB ${recipe.knockback}`;

    const desc = document.createElement("p");
    desc.className = "recipe-card-desc";
    desc.textContent = recipe.description;
    card.append(head, meta, desc);
    dom.recipesList.appendChild(card);
  });
}

function populateAssetsDrawer() {
  dom.assetsList.replaceChildren();
  for (const rec of assetsBundle.records) {
    const card = document.createElement("div");
    card.className = "asset-card";

    const head = document.createElement("div");
    head.className = "asset-card-head";
    const name = document.createElement("span");
    name.className = "asset-name";
    name.textContent = rec.label;
    const badge = document.createElement("span");
    badge.className = `badge ${rec.loadedFromGlb ? "badge-ok" : "badge-fallback"}`;
    badge.textContent = rec.loadedFromGlb ? "Tripo GLB" : "Fallback";
    head.append(name, badge);

    const meta = document.createElement("div");
    meta.className = "asset-meta";
    meta.textContent = `File: ${rec.url}\nTris: ${rec.triangles.toLocaleString()} | Meshes: ${rec.meshes} | Size: ${rec.dimensions}\nTask: ${rec.taskId}`;

    const prompt = document.createElement("p");
    prompt.className = "asset-prompt";
    prompt.textContent = rec.prompt;

    card.append(head, meta, prompt);

    if (rec.publicUrl && rec.publicUrl.startsWith("http")) {
      const link = document.createElement("a");
      link.className = "asset-link";
      link.href = rec.publicUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open on Tripo Studio";
      card.appendChild(link);
    }
    dom.assetsList.appendChild(card);
  }
}

function selectShard(shardId) {
  audio.unlock();
  state.selectedShards = [state.selectedShards[1], shardId];
  updateHud();
}

function createFloatingText(worldPos, text, color = "#ffd15c") {
  const el = document.createElement("div");
  el.className = "float-label";
  el.textContent = text;
  el.style.color = color;
  dom.floatingLabels.appendChild(el);
  floatingTexts.push({
    el,
    pos: worldPos.clone(),
    vy: 1.4,
    life: 0,
    maxLife: 1.1
  });
}

function spawnRingBurst(pos, colorHex, maxRadius = 2.6, duration = 0.45) {
  const geo = new THREE.RingGeometry(0.18, 0.34, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos.x, pos.y + 0.08, pos.z);
  scene.add(mesh);
  vfxList.push({
    kind: "ring",
    mesh,
    life: 0,
    duration,
    maxScale: maxRadius / 0.3
  });
}

function spawnSparks(pos, colorHex, count = 14) {
  const positions = new Float32Array(count * 3);
  const velocities = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = pos.x;
    positions[i * 3 + 1] = pos.y + 0.2;
    positions[i * 3 + 2] = pos.z;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.6 + Math.random() * 3.8;
    velocities.push(
      new THREE.Vector3(Math.cos(angle) * speed, 2.2 + Math.random() * 3.8, Math.sin(angle) * speed)
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.16,
    transparent: true,
    opacity: 1,
    depthWrite: false
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  vfxList.push({
    kind: "sparks",
    mesh: points,
    velocities,
    life: 0,
    duration: 0.55
  });
}

function spawnBeam(from, to, colorHex, duration = 0.2) {
  const curve = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(curve.length(), 0.05);
  const geo = new THREE.CylinderGeometry(0.055, 0.055, len, 6);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(from).addScaledVector(curve, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.clone().normalize());
  scene.add(mesh);
  vfxList.push({
    kind: "beam",
    mesh,
    life: 0,
    duration
  });
}

function buildWorldGeometry() {
  const { map: stoneMap, bumpMap: stoneBump } = createStoneTextures();
  const runeTex = createRuneCircleTexture();
  const vortexTex = createVoidVortexTexture();

  // Sky dome & atmospheric haze
  const sky = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), createSkyGradientMaterial());
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0x141d30, 0.014);

  // Lighting: warm forge key + cool twilight sky fill + focused rim accents
  const hemi = new THREE.HemisphereLight(0x88b1e6, 0x2e231c, 0.95);
  scene.add(hemi);

  const keySun = new THREE.DirectionalLight(0xffe1bd, 2.15);
  keySun.position.set(13, 21, 9);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(2048, 2048);
  keySun.shadow.camera.near = 2;
  keySun.shadow.camera.far = 52;
  keySun.shadow.camera.left = -16;
  keySun.shadow.camera.right = 16;
  keySun.shadow.camera.top = 18;
  keySun.shadow.camera.bottom = -18;
  keySun.shadow.bias = -0.0005;
  scene.add(keySun);

  const coolRim = new THREE.DirectionalLight(0x52a8ff, 0.72);
  coolRim.position.set(-14, 9, -15);
  scene.add(coolRim);

  forgeLight = new THREE.PointLight(0xff9c38, 4.4, 16, 1.5);
  forgeLight.position.set(0, 2.8, -9.0);
  scene.add(forgeLight);

  const runeLight = new THREE.PointLight(0x3ce6d8, 2.6, 12, 1.7);
  runeLight.position.set(0, 1.2, -10.4);
  scene.add(runeLight);

  const riftLight = new THREE.PointLight(0x9a4fff, 4.2, 14, 1.5);
  riftLight.position.set(0, 2.6, 10.4);
  scene.add(riftLight);

  // Materials
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.08
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x252d3c,
    roughness: 0.94,
    metalness: 0.06
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb0753f,
    roughness: 0.36,
    metalness: 0.78
  });

  // Central Sky-Forge Citadel Platform
  const platformGroup = new THREE.Group();
  platformGroup.position.set(0, 0, -10.0);

  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.45, 0.75, 10), stoneMat);
  topSlab.position.y = -0.375;
  topSlab.receiveShadow = true;
  platformGroup.add(topSlab);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(5.28, 0.14, 8, 24), bronzeMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = -0.02;
  platformGroup.add(trimRing);

  const rockRoot = new THREE.Mesh(new THREE.ConeGeometry(4.9, 6.2, 9), darkRockMat);
  rockRoot.rotation.x = Math.PI;
  rockRoot.position.y = -3.8;
  platformGroup.add(rockRoot);

  // Recessed glowing rune circle under the anvil
  const runePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.2),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    })
  );
  runePlane.rotation.x = -Math.PI / 2;
  runePlane.position.set(0, 0.02, 0.65);
  platformGroup.add(runePlane);
  anvilRuneRing = runePlane;

  // Flanking bronze forge braziers
  for (const bx of [-3.3, 3.3]) {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.05, 6), darkRockMat);
    pedestal.position.set(bx, 0.525, 2.2);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    platformGroup.add(pedestal);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.34, 0.34, 8), bronzeMat);
    bowl.position.set(bx, 1.12, 2.2);
    bowl.castShadow = true;
    platformGroup.add(bowl);

    const ember = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28),
      new THREE.MeshStandardMaterial({
        color: 0xffb84d,
        emissive: 0xff6e18,
        emissiveIntensity: 2.0,
        roughness: 0.25
      })
    );
    ember.position.set(bx, 1.44, 2.2);
    platformGroup.add(ember);
  }

  // Forge Core crystal altar behind anvil
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.95, 0.72, 8), stoneMat);
  altar.position.set(0, 0.36, -3.2);
  altar.castShadow = true;
  altar.receiveShadow = true;
  platformGroup.add(altar);

  forgeCoreMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 0),
    new THREE.MeshStandardMaterial({
      color: 0x62f5ea,
      emissive: 0x26c7ba,
      emissiveIntensity: 1.65,
      roughness: 0.16,
      metalness: 0.35
    })
  );
  forgeCoreMesh.position.set(0, 1.9, -3.2);
  forgeCoreMesh.castShadow = true;
  platformGroup.add(forgeCoreMesh);

  scene.add(platformGroup);

  // Hero Sky-Forge Anvil (real Tripo GLB or fallback)
  anvilGroup = new THREE.Group();
  anvilGroup.position.copy(ANVIL_POS);
  const anvilModel = assetsBundle.models.sky_forge_anvil.clone(true);
  anvilGroup.add(anvilModel);
  anvilGroup.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData.isAnvil = true;
    }
  });
  scene.add(anvilGroup);

  // Bridge substructure & side deck apron (open ledges along sides!)
  const bridgeCore = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.75, 11.9), darkRockMat);
  bridgeCore.position.set(0, -0.44, 0.8);
  bridgeCore.receiveShadow = true;
  bridgeCore.castShadow = true;
  scene.add(bridgeCore);

  const keel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 10.6), darkRockMat);
  keel.position.set(0, -1.7, 0.8);
  scene.add(keel);

  // Spawn apron behind bridge
  const spawnApron = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.72, 4.1), stoneMat);
  spawnApron.position.set(0, -0.37, 8.6);
  spawnApron.receiveShadow = true;
  scene.add(spawnApron);

  // Deployable 3x5 bridge tile grid
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tx = (c - 1) * COL_SPACING;
      const tz = BRIDGE_Z_START + r * ROW_SPACING;
      const tileMat = stoneMat.clone();
      tileMat.color = new THREE.Color((r + c) % 2 === 0 ? 0xd9e1ec : 0xc0cad8);
      const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_W, 0.16, TILE_D), tileMat);
      tileMesh.position.set(tx, -0.06, tz);
      tileMesh.receiveShadow = true;
      scene.add(tileMesh);

      const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_W, 0.02, TILE_D));
      const borderMat = new THREE.LineBasicMaterial({
        color: 0x3ce6d8,
        transparent: true,
        opacity: 0.22
      });
      const border = new THREE.LineSegments(borderGeo, borderMat);
      border.position.set(tx, 0.03, tz);
      scene.add(border);

      const tileObj = {
        id: `${r}_${c}`,
        row: r,
        col: c,
        x: tx,
        z: tz,
        mesh: tileMesh,
        border,
        guardian: null
      };
      tileMesh.userData.tile = tileObj;
      tiles.push(tileObj);
      tileMeshes.push(tileMesh);
    }
  }

  // Intermittent broken parapet pillars (leaving wide open side gaps for ring-outs!)
  for (const [px, pz, h] of [
    [-2.78, -4.65, 1.05],
    [2.78, -4.65, 0.92],
    [-2.78, 6.25, 0.85],
    [2.78, 6.25, 1.1]
  ]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, h, 0.46), stoneMat);
    pillar.position.set(px, h / 2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), bronzeMat);
    cap.position.set(px, h + 0.04, pz);
    scene.add(cap);
  }

  // Void Rift Spawn Gate at z = +10.2
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 10.2);

  for (const gx of [-1.95, 1.95]) {
    const spire = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.9), darkRockMat);
    spire.position.set(gx, 2.2, 0);
    spire.rotation.z = gx < 0 ? -0.07 : 0.07;
    spire.castShadow = true;
    gateGroup.add(spire);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.82, 1.05), darkRockMat);
  lintel.position.set(0, 4.35, 0);
  lintel.castShadow = true;
  gateGroup.add(lintel);

  vortexRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.12, 10, 32),
    new THREE.MeshStandardMaterial({
      color: 0xa66eff,
      emissive: 0x7b33ff,
      emissiveIntensity: 1.5,
      roughness: 0.25
    })
  );
  vortexRing.position.set(0, 2.15, 0);
  gateGroup.add(vortexRing);

  vortexMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.6),
    new THREE.MeshBasicMaterial({
      map: vortexTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  vortexMesh.position.set(0, 2.15, 0.02);
  gateGroup.add(vortexMesh);
  scene.add(gateGroup);

  // Drifting background ruin obelisks for depth & parallax
  const obeliskCoords = [
    [-9.5, -1.6, -4.5, 1.0],
    [10.2, 0.6, -6.5, 1.25],
    [-8.6, -2.5, 5.2, 0.9],
    [8.8, -1.9, 6.4, 1.1],
    [-11.5, 1.2, -12.0, 1.35],
    [11.4, -2.6, -1.2, 0.95]
  ];
  obeliskCoords.forEach(([ox, oy, oz, sc], idx) => {
    const grp = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.OctahedronGeometry(1.1 * sc, 0), darkRockMat);
    rock.scale.set(0.75, 2.35, 0.75);
    grp.add(rock);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.62 * sc, 0.05, 6, 12),
      new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0x3ce6d8 : 0xff9c38 })
    );
    band.rotation.x = Math.PI / 2;
    grp.add(band);
    grp.position.set(ox, oy, oz);
    grp.userData = { baseY: oy, phase: idx * 1.15 };
    scene.add(grp);
    floatingObelisks.push(grp);
  });

  // Hover range preview ring
  const rangeGeo = new THREE.RingGeometry(0.95, 1.0, 48);
  rangeGeo.rotateX(-Math.PI / 2);
  hoverRangeMesh = new THREE.Mesh(
    rangeGeo,
    new THREE.MeshBasicMaterial({
      color: 0x3ce6d8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  hoverRangeMesh.visible = false;
  hoverRangeMesh.position.y = 0.05;
  scene.add(hoverRangeMesh);

  // Subtle ambient rising forge embers
  const emberCount = 80;
  emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 20;
    emberPositions[i * 3 + 1] = -3 + Math.random() * 11;
    emberPositions[i * 3 + 2] = -14 + Math.random() * 26;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPositions, 3));
  embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xffb366,
      size: 0.12,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    })
  );
  scene.add(embers);
}

function buildPhysicsWorld() {
  world = new RAPIER.World({ x: 0.0, y: -22.0, z: 0.0 });

  // Main narrow bridge deck (open on both left/right edges!)
  const bridgeBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.35, 0.8));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(BRIDGE_HALF_W, 0.35, 5.9).setFriction(0.32),
    bridgeBody
  );

  // Spawn apron behind bridge
  const apronBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.35, 8.6));
  world.createCollider(RAPIER.ColliderDesc.cuboid(2.7, 0.35, 2.0).setFriction(0.32), apronBody);

  // Central Sky-Forge platform
  const forgeBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.35, -10.0));
  world.createCollider(RAPIER.ColliderDesc.cylinder(0.35, 5.2).setFriction(0.45), forgeBody);
}

function buildGuardianMesh(recipe) {
  const root = new THREE.Group();
  const baseClone = assetsBundle.models.kinetic_iron_guardian.clone(true);

  const tintColor = new THREE.Color(recipe.tint);
  const accentColor = new THREE.Color(recipe.accent);
  baseClone.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    child.material = child.material.clone();
    if ("color" in child.material) {
      child.material.color.lerp(tintColor, 0.24);
    }
    if ("emissive" in child.material) {
      child.material.emissive.lerp(accentColor, 0.14);
      child.material.emissiveIntensity = Math.max(child.material.emissiveIntensity || 0, 0.18);
    }
    child.castShadow = true;
    child.receiveShadow = true;
  });
  root.add(baseClone);

  const accentMat = new THREE.MeshStandardMaterial({
    color: recipe.accent,
    emissive: recipe.accent,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.6
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: recipe.tint,
    roughness: 0.36,
    metalness: 0.72
  });

  // Base elemental rune ring
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 28), accentMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.06;
  root.add(baseRing);

  // Distinct crest/weapon attachment so all 10 recipes read cleanly
  const acc = recipe.accessory;
  if (acc.includes("ram")) {
    const plow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.28), frameMat);
    plow.position.set(0, 0.75, 0.56);
    plow.castShadow = true;
    root.add(plow);
  }
  if (acc.includes("coils")) {
    for (const sx of [-0.68, 0.68]) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16), accentMat);
      coil.position.set(sx, 1.32, 0);
      coil.rotation.y = Math.PI / 2;
      root.add(coil);
    }
  }
  if (acc.includes("prism")) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), accentMat);
    crystal.scale.set(0.78, 1.45, 0.78);
    crystal.position.set(0, 2.02, 0);
    root.add(crystal);
  }
  if (acc.includes("shield")) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.85, 0.16), frameMat);
    wall.position.set(0, 0.62, 0.54);
    root.add(wall);
  }
  if (acc === "hammer") {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.36), frameMat);
    head.position.set(0.68, 1.5, 0.3);
    root.add(head);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), accentMat);
    orb.position.set(-0.66, 1.45, 0.1);
    root.add(orb);
  }
  if (acc === "halo") {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.05, 8, 24), accentMat);
    halo.position.set(0, 1.72, -0.15);
    root.add(halo);
  }

  return root;
}

function buildEnemyMesh(spec) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: 0.52,
    metalness: 0.42
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: spec.glow,
    emissive: spec.glow,
    emissiveIntensity: 1.75,
    roughness: 0.25
  });

  if (spec.isBoss) {
    const legs = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.9, 0.82), bodyMat);
    legs.position.y = 0.45;
    legs.castShadow = true;
    group.add(legs);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 1.1), bodyMat);
    torso.position.y = 1.58;
    torso.castShadow = true;
    group.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), glowMat);
    core.position.set(0, 1.62, -0.58);
    group.add(core);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.1, 8, 8), glowMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 2.78;
    crown.userData.isCrown = true;
    group.add(crown);

    for (const sx of [-1.25, 1.25]) {
      const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), bodyMat);
      pauldron.position.set(sx, 2.0, 0);
      pauldron.castShadow = true;
      group.add(pauldron);
    }
  } else {
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.radius * 0.72, spec.height * 0.48, 4, 8),
      bodyMat
    );
    torso.position.y = spec.height * 0.52;
    torso.castShadow = true;
    group.add(torso);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(spec.radius * 0.9, 0.14, 0.14), glowMat);
    eye.position.set(0, spec.height * 0.78, -spec.radius * 0.62);
    group.add(eye);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(spec.radius * 0.42, 0.45, 4), glowMat);
    crest.position.set(0, spec.height + 0.16, 0);
    group.add(crest);
  }

  // Diegetic floating HP bar above enemy
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.isBoss ? 2.2 : 0.95, spec.isBoss ? 0.2 : 0.12),
    new THREE.MeshBasicMaterial({ color: 0x101521, side: THREE.DoubleSide })
  );
  hpBg.position.y = spec.height + (spec.isBoss ? 0.65 : 0.45);
  group.add(hpBg);

  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.isBoss ? 2.12 : 0.89, spec.isBoss ? 0.13 : 0.08),
    new THREE.MeshBasicMaterial({ color: spec.isBoss ? 0xff628f : 0xf06565, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0, 0.01);
  hpBg.add(hpFill);

  return { group, hpBg, hpFill };
}

function forgePendingGuardian() {
  audio.unlock();
  if (state.runEnded) return;
  if (state.pendingRecipe) {
    setBanner(`Deploy <strong>${state.pendingRecipe.name}</strong> on a glowing bridge tile first.`);
    return;
  }
  const recipe = getRecipe(state.selectedShards[0], state.selectedShards[1]);
  if (state.essence < recipe.cost) {
    setBanner(`Need <strong>${recipe.cost} Essence</strong> to forge ${recipe.name}.`);
    return;
  }

  state.essence -= recipe.cost;
  state.forgedCount += 1;
  state.pendingRecipe = recipe;
  state.lastWinningRecipe = `${recipe.name} (${SHARD_MAP[state.selectedShards[0]].name} + ${SHARD_MAP[state.selectedShards[1]].name})`;

  if (pendingUnitMesh) {
    scene.remove(pendingUnitMesh);
  }
  pendingUnitMesh = buildGuardianMesh(recipe);
  pendingUnitMesh.position.set(0, 0.55, -7.2);
  scene.add(pendingUnitMesh);

  pendingBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.05, 32),
    new THREE.MeshBasicMaterial({ color: recipe.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  pendingBeacon.rotation.x = -Math.PI / 2;
  pendingBeacon.position.set(0, 0.06, -7.2);
  scene.add(pendingBeacon);

  spawnRingBurst(new THREE.Vector3(0, 0.6, -9.2), 0xffa642, 3.4, 0.52);
  spawnSparks(new THREE.Vector3(0, 1.2, -9.2), recipe.accent, 22);
  createFloatingText(new THREE.Vector3(0, 2.3, -9.2), `Forged ${recipe.name}!`, "#ffd15c");
  audio.forgeClang();
  state.hitFlash = 1.0;

  setBanner(`Click any glowing bridge tile to deploy <strong>${recipe.name}</strong>.`);
  updateHud();
}

function deployPendingOnTile(tile) {
  if (!state.pendingRecipe || tile.guardian || state.runEnded) return;
  const recipe = state.pendingRecipe;
  const mesh = buildGuardianMesh(recipe);
  mesh.position.set(tile.x, 0.02, tile.z);
  mesh.userData.isGuardianRoot = true;
  scene.add(mesh);

  const unit = {
    id: `g_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    recipe,
    tile,
    mesh,
    cooldown: 0.25,
    pulse: 0
  };
  mesh.traverse((child) => {
    if (child.isMesh) {
      child.userData.guardian = unit;
      unitClickMeshes.push(child);
    }
  });

  tile.guardian = unit;
  guardians.push(unit);

  if (pendingUnitMesh) {
    scene.remove(pendingUnitMesh);
    pendingUnitMesh = null;
  }
  if (pendingBeacon) {
    scene.remove(pendingBeacon);
    pendingBeacon = null;
  }
  state.pendingRecipe = null;
  hoverRangeMesh.visible = false;

  spawnRingBurst(new THREE.Vector3(tile.x, 0.04, tile.z), recipe.accent, 2.2, 0.4);
  spawnSparks(new THREE.Vector3(tile.x, 0.6, tile.z), recipe.accent, 12);
  audio.deploy();

  if (!state.waveActive && state.wave === 0) {
    setBanner(`<strong>${recipe.name}</strong> ready! Forge more or press <strong>Start Wave 1</strong>.`);
  } else {
    setBanner(`Deployed <strong>${recipe.name}</strong> on row ${tile.row + 1}.`);
  }
  updateHud();
}

function cancelPendingGuardian() {
  if (!state.pendingRecipe) return;
  state.essence += state.pendingRecipe.cost;
  state.pendingRecipe = null;
  if (pendingUnitMesh) {
    scene.remove(pendingUnitMesh);
    pendingUnitMesh = null;
  }
  if (pendingBeacon) {
    scene.remove(pendingBeacon);
    pendingBeacon = null;
  }
  hoverRangeMesh.visible = false;
  setBanner("Forge blueprint cancelled and Essence refunded.");
  updateHud();
}

function showUnitPopover(unit, clientX, clientY) {
  state.selectedUnit = unit;
  dom.unitPopoverTitle.textContent = unit.recipe.name;
  dom.unitPopoverStats.textContent = `${unit.recipe.role} | DMG ${unit.recipe.damage} | KB ${unit.recipe.knockback}`;
  const x = Math.min(window.innerWidth - 195, Math.max(12, clientX + 12));
  const y = Math.min(window.innerHeight - 110, Math.max(66, clientY - 20));
  dom.unitPopover.style.left = `${x}px`;
  dom.unitPopover.style.top = `${y}px`;
  dom.unitPopover.hidden = false;
}

function hideUnitPopover() {
  state.selectedUnit = null;
  dom.unitPopover.hidden = true;
}

function salvageSelectedUnit() {
  const unit = state.selectedUnit;
  if (!unit) return;
  const refund = Math.round(unit.recipe.cost * 0.6);
  state.essence += refund;
  unit.tile.guardian = null;
  scene.remove(unit.mesh);
  for (let i = unitClickMeshes.length - 1; i >= 0; i--) {
    if (unitClickMeshes[i].userData.guardian === unit) {
      unitClickMeshes.splice(i, 1);
    }
  }
  const idx = guardians.indexOf(unit);
  if (idx >= 0) guardians.splice(idx, 1);
  createFloatingText(new THREE.Vector3(unit.tile.x, 1.4, unit.tile.z), `+${refund}E`, "#ffbe73");
  hideUnitPopover();
  updateHud();
}

function startNextWave() {
  audio.unlock();
  if (state.runEnded || state.waveActive || state.wave >= WAVES.length) return;
  if (state.runStartedAt === null) {
    state.runStartedAt = performance.now();
  }
  state.wave += 1;
  state.waveActive = true;
  const waveDef = WAVES[state.wave - 1];
  state.spawnQueue = waveDef.spawns.map((s) => ({ ...s }));
  state.spawnTimer = 0.15;
  setBanner(`Wave ${state.wave}: <strong>${waveDef.name}</strong> emerging from the Void Rift!`);
  updateHud();
}

function spawnEnemy(typeKey, lane = 0) {
  const spec = ENEMY_TYPES[typeKey] ?? ENEMY_TYPES.skirmisher;
  const x = lane * COL_SPACING + (Math.random() - 0.5) * 0.25;
  const y = spec.height * 0.55 + 0.08;
  const z = SPAWN_Z;

  const rbDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(x, y, z)
    .setLinearDamping(0.45)
    .setAngularDamping(0.6)
    .lockRotations();
  const body = world.createRigidBody(rbDesc);
  const colDesc = RAPIER.ColliderDesc.ball(spec.radius)
    .setDensity(spec.mass)
    .setFriction(0.28)
    .setRestitution(0.18);
  world.createCollider(colDesc, body);

  const { group, hpBg, hpFill } = buildEnemyMesh(spec);
  group.position.set(x, y, z);
  scene.add(group);

  enemies.push({
    typeKey,
    spec,
    body,
    mesh: group,
    hpBg,
    hpFill,
    hp: spec.hp,
    maxHp: spec.hp,
    slowTimer: 0,
    slowFactor: 0,
    knockbackTimer: 0,
    falling: false,
    bossSlamTimer: spec.isBoss ? 4.5 : 0,
    summonedAdds: false
  });
}

function removeEnemy(index) {
  const e = enemies[index];
  if (!e) return;
  scene.remove(e.mesh);
  world.removeRigidBody(e.body);
  enemies.splice(index, 1);
}

function damageEnemy(enemy, dmg, impulseVec = null, slowAmount = 0) {
  enemy.hp -= dmg;
  if (slowAmount > enemy.slowFactor) {
    enemy.slowFactor = slowAmount;
    enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
  }
  if (impulseVec) {
    const scale = 1 / Math.sqrt(enemy.spec.mass);
    const cur = enemy.body.linvel();
    enemy.body.setLinvel(
      {
        x: cur.x + impulseVec.x * scale,
        y: Math.max(cur.y, impulseVec.y * scale),
        z: cur.z + impulseVec.z * scale
      },
      true
    );
    enemy.knockbackTimer = Math.max(enemy.knockbackTimer, 0.42);
  }

  const ratio = Math.max(0.001, enemy.hp / enemy.maxHp);
  enemy.hpFill.scale.x = ratio;
  enemy.hpFill.position.x = (-(1 - ratio) * (enemy.spec.isBoss ? 2.12 : 0.89)) / 2;

  if (enemy.spec.isBoss && !enemy.summonedAdds && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
    enemy.summonedAdds = true;
    createFloatingText(enemy.mesh.position, "Colossus Summons!", "#ff75a8");
    spawnEnemy("skirmisher", -1);
    spawnEnemy("skirmisher", 1);
    spawnEnemy("skirmisher", 0);
  }
}

function stepGuardians(dt) {
  for (const g of guardians) {
    g.cooldown -= dt;
    if (g.pulse > 0) {
      g.pulse = Math.max(0, g.pulse - dt * 4);
      const s = 1 + g.pulse * 0.14;
      g.mesh.scale.set(s, 1 - g.pulse * 0.08, s);
    }
    if (g.cooldown > 0 || enemies.length === 0) continue;

    const r = g.recipe;
    const gPos = new THREE.Vector3(g.tile.x, 0.9, g.tile.z);
    const inRange = [];
    for (const e of enemies) {
      if (e.falling || e.hp <= 0) continue;
      const p = e.body.translation();
      const dx = p.x - gPos.x;
      const dz = p.z - gPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= r.range) {
        inRange.push({ e, dist, dx, dz });
      }
    }
    if (inRange.length === 0) continue;
    inRange.sort((a, b) => a.e.body.translation().z - b.e.body.translation().z);

    g.cooldown = r.cooldown;
    g.pulse = 1.0;

    // Face primary target softly
    const primary = inRange[0];
    g.mesh.rotation.y = Math.atan2(primary.dx, primary.dz);

    const maxTargets = Math.max(1, r.chains || 1);
    const targets = inRange.slice(0, maxTargets);

    if (r.ability === "knockback" || r.ability === "flare" || r.ability === "bulwark") {
      spawnRingBurst(new THREE.Vector3(g.tile.x, 0.08, g.tile.z), r.accent, r.range * 0.85, 0.34);
      audio.knockback();
      for (const t of targets) {
        const p = t.e.body.translation();
        const lateralBias = p.x >= 0 ? 1 : -1;
        const push = new THREE.Vector3(
          lateralBias * r.knockback * 0.52 + t.dx * 1.4,
          3.4,
          r.knockback * 0.45
        );
        damageEnemy(t.e, r.damage, push, r.slow);
        spawnSparks(new THREE.Vector3(p.x, p.y, p.z), r.accent, 6);
      }
    } else if (r.ability === "vortex") {
      spawnRingBurst(new THREE.Vector3(g.tile.x, 0.1, g.tile.z), r.accent, r.range * 0.9, 0.42);
      audio.knockback();
      for (const t of targets) {
        const p = t.e.body.translation();
        const edgeSide = p.x >= 0 ? 1 : -1;
        const push = new THREE.Vector3(edgeSide * r.knockback * 0.72, 3.8, r.knockback * 0.25);
        damageEnemy(t.e, r.damage, push, r.slow);
        spawnBeam(gPos, new THREE.Vector3(p.x, p.y, p.z), r.accent, 0.22);
      }
    } else if (r.ability === "frost" || r.ability === "snare" || r.ability === "aurora") {
      spawnRingBurst(new THREE.Vector3(g.tile.x, 0.09, g.tile.z), r.accent, r.range, 0.45);
      audio.laser();
      for (const t of targets) {
        const p = t.e.body.translation();
        const norm = Math.max(0.2, Math.hypot(t.dx, t.dz));
        const push = new THREE.Vector3((t.dx / norm) * r.knockback * 0.45, 2.0, r.knockback * 0.35);
        damageEnemy(t.e, r.damage, push, r.slow);
      }
    } else {
      audio.laser();
      let prevPoint = gPos;
      for (const t of targets) {
        const p = t.e.body.translation();
        const hitPos = new THREE.Vector3(p.x, p.y + 0.3, p.z);
        spawnBeam(prevPoint, hitPos, r.accent, 0.2);
        const push = new THREE.Vector3(t.dx * 0.4, 1.5, r.knockback * 0.4);
        damageEnemy(t.e, r.damage, push, r.slow);
        spawnSparks(hitPos, r.tint, 5);
        prevPoint = hitPos;
      }
    }
  }
}

function finishRun(victory) {
  state.runEnded = true;
  state.victory = victory;
  state.waveActive = false;
  const elapsedSec = state.runStartedAt ? ((performance.now() - state.runStartedAt) / 1000).toFixed(1) : "0.0";

  dom.endKicker.textContent = victory ? "Chapter Zero Complete" : "Forge Breached";
  dom.endTitle.textContent = victory ? "Sky-Forge Preserved" : "Void Overwhelmed the Anvil";
  dom.endSummary.textContent = victory
    ? `You held the bridge against all Void Raider waves and shattered the Chapter Zero Colossus with ${state.integrity} integrity remaining.`
    : `Void Raiders cracked the Sky-Forge during Wave ${state.wave}. Try combining Arc Magnet snares with Kinetic Iron rams near the open bridge edges.`;

  dom.endStats.replaceChildren();
  const statPairs = [
    ["Time", `${elapsedSec}s`],
    ["Ring-Outs", String(state.ringOuts)],
    ["Forged", String(state.forgedCount)]
  ];
  for (const [label, value] of statPairs) {
    const box = document.createElement("div");
    box.className = "end-stat";
    const s = document.createElement("span");
    s.textContent = label;
    const v = document.createElement("strong");
    v.textContent = value;
    box.append(s, v);
    dom.endStats.appendChild(box);
  }

  if (victory) {
    audio.victory();
    const trophyLabel = state.lastWinningRecipe.replace(/"/g, "");
    dom.trophyCommand.textContent = `node scripts/generate_assets.ts --trophy "${trophyLabel}"`;
    dom.trophyJson.textContent = JSON.stringify(
      {
        endpoint: "POST https://openapi.tripo3d.ai/v3/generation/text-to-model",
        winning_recipe: state.lastWinningRecipe,
        ring_outs: state.ringOuts,
        integrity_remaining: state.integrity,
        output_file: "models/trophy_chapter_zero.glb"
      },
      null,
      2
    );
    dom.trophyBox.hidden = false;
  } else {
    dom.trophyBox.hidden = true;
  }

  dom.endModal.hidden = false;
  updateHud();
}

function resetRun() {
  hideUnitPopover();
  cancelPendingGuardian();
  for (let i = enemies.length - 1; i >= 0; i--) {
    removeEnemy(i);
  }
  for (const g of guardians) {
    scene.remove(g.mesh);
    g.tile.guardian = null;
  }
  guardians.length = 0;
  unitClickMeshes.length = 0;

  state.wave = 0;
  state.waveActive = false;
  state.essence = 150;
  state.integrity = 100;
  state.ringOuts = 0;
  state.kills = 0;
  state.forgedCount = 0;
  state.selectedShards = ["kinetic", "kinetic"];
  state.runStartedAt = null;
  state.runEnded = false;
  state.victory = false;
  state.spawnQueue = [];
  state.spawnTimer = 0;

  dom.endModal.hidden = true;
  setBanner("Select 2 shards and click <strong>Forge Guardian</strong>, then deploy onto a bridge tile.");
  updateHud();
}

function updateSimulation(dt) {
  state.elapsed += dt;

  // Ambient motion
  if (anvilRuneRing) {
    anvilRuneRing.rotation.z += dt * 0.25;
  }
  if (forgeCoreMesh) {
    forgeCoreMesh.rotation.y += dt * 0.9;
    forgeCoreMesh.position.y = 1.88 + Math.sin(state.elapsed * 2.1) * 0.14;
  }
  if (vortexMesh) {
    vortexMesh.rotation.z -= dt * 1.1;
  }
  if (vortexRing) {
    vortexRing.rotation.z += dt * 0.45;
  }
  if (forgeLight) {
    const flashBoost = state.hitFlash * 8.0;
    forgeLight.intensity = 4.2 + Math.sin(state.elapsed * 4.5) * 0.45 + flashBoost;
    state.hitFlash = Math.max(0, state.hitFlash - dt * 3.8);
  }
  for (const ob of floatingObelisks) {
    ob.position.y = ob.userData.baseY + Math.sin(state.elapsed * 0.85 + ob.userData.phase) * 0.35;
    ob.rotation.y += dt * 0.12;
  }
  if (embers) {
    for (let i = 0; i < emberPositions.length; i += 3) {
      emberPositions[i + 1] += dt * (0.45 + (i % 5) * 0.08);
      if (emberPositions[i + 1] > 8.5) {
        emberPositions[i + 1] = -3.0;
      }
    }
    embers.geometry.attributes.position.needsUpdate = true;
  }

  // Highlight pending forged unit & empty deployable tiles
  if (pendingUnitMesh) {
    pendingUnitMesh.position.y = 0.52 + Math.sin(state.elapsed * 3.2) * 0.12;
    pendingUnitMesh.rotation.y += dt * 0.9;
  }
  for (const tile of tiles) {
    const canDeploy = Boolean(state.pendingRecipe && !tile.guardian);
    const isHover = hoverTile === tile;
    if (canDeploy) {
      tile.border.material.color.setHex(isHover ? 0xffbe5c : 0x3ce6d8);
      tile.border.material.opacity = isHover ? 0.95 : 0.48 + Math.sin(state.elapsed * 5) * 0.2;
      tile.mesh.material.emissive.setHex(isHover ? 0x33220a : 0x0b2224);
    } else {
      tile.border.material.color.setHex(0x3ce6d8);
      tile.border.material.opacity = 0.2;
      tile.mesh.material.emissive.setHex(0x000000);
    }
  }

  // Spawner
  if (state.waveActive && !state.runEnded && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const next = state.spawnQueue.shift();
      spawnEnemy(next.type, next.lane);
      state.spawnTimer = state.spawnQueue[0]?.delay ?? 0;
    }
  }

  // Step Rapier3D physics
  world.timestep = Math.min(dt, 1 / 30);
  world.step();

  // Enemy updates
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const p = e.body.translation();

    // Unlock tumbling the moment an enemy crosses off the bridge edge!
    if (!e.falling && (Math.abs(p.x) > BRIDGE_HALF_W + 0.12 || p.y < -0.2)) {
      e.falling = true;
      e.body.setEnabledRotations(true, true, true, true);
      e.body.setAngvel({ x: (Math.random() - 0.5) * 5, y: 2, z: (Math.random() - 0.5) * 5 }, true);
    }

    if (e.falling) {
      if (p.y < -4.2) {
        const bonus = Math.round(e.spec.reward * 1.5);
        state.essence += bonus;
        state.ringOuts += 1;
        state.kills += 1;
        createFloatingText(new THREE.Vector3(p.x, 0.2, p.z), `RING-OUT +${bonus}E`, "#7ef7e8");
        spawnSparks(new THREE.Vector3(p.x, -0.5, p.z), 0x3ce6d8, 12);
        audio.ringOut();
        removeEnemy(i);
        updateHud();
        continue;
      }
    } else if (e.hp <= 0) {
      state.essence += e.spec.reward;
      state.kills += 1;
      spawnSparks(new THREE.Vector3(p.x, p.y, p.z), e.spec.glow, 16);
      createFloatingText(new THREE.Vector3(p.x, p.y + 0.9, p.z), `+${e.spec.reward}E`, "#ffd15c");
      removeEnemy(i);
      updateHud();
      continue;
    } else if (p.z < BREACH_Z) {
      state.integrity -= e.spec.breachDamage;
      state.shakeIntensity = Math.max(state.shakeIntensity, 0.36);
      audio.hitForge();
      spawnRingBurst(new THREE.Vector3(p.x, 0.1, BREACH_Z), 0xf06565, 2.8, 0.4);
      createFloatingText(
        new THREE.Vector3(p.x, 1.3, BREACH_Z),
        `-${e.spec.breachDamage} Integrity`,
        "#ff8080"
      );
      removeEnemy(i);
      updateHud();
      if (state.integrity <= 0 && !state.runEnded) {
        finishRun(false);
        return;
      }
      continue;
    } else {
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 0;
      }
      if (e.knockbackTimer > 0) {
        e.knockbackTimer -= dt;
      } else {
        const curVel = e.body.linvel();
        const moveSpeed = e.spec.speed * (1 - e.slowFactor);
        const centerPull = THREE.MathUtils.clamp(-p.x * 0.45, -0.9, 0.9);
        e.body.setLinvel(
          {
            x: THREE.MathUtils.lerp(curVel.x, centerPull, Math.min(1, dt * 4)),
            y: curVel.y,
            z: THREE.MathUtils.lerp(curVel.z, -moveSpeed, Math.min(1, dt * 5))
          },
          true
        );
      }

      if (e.spec.isBoss) {
        e.bossSlamTimer -= dt;
        if (e.bossSlamTimer <= 0) {
          e.bossSlamTimer = 5.2;
          state.shakeIntensity = Math.max(state.shakeIntensity, 0.32);
          spawnRingBurst(new THREE.Vector3(p.x, 0.08, p.z), 0xff5a8f, 4.4, 0.52);
          audio.bossSlam();
        }
        e.mesh.traverse((child) => {
          if (child.userData.isCrown) {
            child.rotation.z += dt * 1.4;
          }
        });
      }
    }

    const rot = e.body.rotation();
    e.mesh.position.set(p.x, p.y - e.spec.radius, p.z);
    if (e.falling) {
      e.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    } else {
      e.mesh.rotation.set(0, 0, 0);
    }
    e.hpBg.lookAt(camera.position);
  }

  // Guardian combat tick
  if (!state.runEnded) {
    stepGuardians(dt);
  }

  // Wave completion check
  if (state.waveActive && !state.runEnded && state.spawnQueue.length === 0 && enemies.length === 0) {
    state.waveActive = false;
    if (state.wave >= WAVES.length) {
      finishRun(true);
    } else {
      const waveBonus = 45 + state.wave * 10;
      state.essence += waveBonus;
      createFloatingText(new THREE.Vector3(0, 2.5, 0), `Wave Clear +${waveBonus}E!`, "#79f6ea");
      setBanner(
        `Wave ${state.wave} cleared (+${waveBonus}E). Forge more guardians, then start Wave ${state.wave + 1}!`
      );
      updateHud();
    }
  }

  // VFX update
  for (let i = vfxList.length - 1; i >= 0; i--) {
    const fx = vfxList[i];
    fx.life += dt;
    const t = Math.min(1, fx.life / fx.duration);
    if (fx.kind === "ring") {
      const sc = 0.5 + t * fx.maxScale;
      fx.mesh.scale.set(sc, sc, sc);
      fx.mesh.material.opacity = (1 - t) * 0.85;
    } else if (fx.kind === "beam") {
      fx.mesh.material.opacity = (1 - t) * 0.92;
    } else if (fx.kind === "sparks") {
      const attr = fx.mesh.geometry.attributes.position;
      for (let j = 0; j < fx.velocities.length; j++) {
        fx.velocities[j].y -= 10.5 * dt;
        attr.setXYZ(
          j,
          attr.getX(j) + fx.velocities[j].x * dt,
          attr.getY(j) + fx.velocities[j].y * dt,
          attr.getZ(j) + fx.velocities[j].z * dt
        );
      }
      attr.needsUpdate = true;
      fx.mesh.material.opacity = 1 - t;
    }
    if (t >= 1) {
      scene.remove(fx.mesh);
      fx.mesh.geometry?.dispose?.();
      fx.mesh.material?.dispose?.();
      vfxList.splice(i, 1);
    }
  }

  // Floating 2D text labels projected from 3D
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.life += dt;
    ft.pos.y += ft.vy * dt;
    const proj = ft.pos.clone().project(camera);
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    ft.el.style.left = `${sx}px`;
    ft.el.style.top = `${sy}px`;
    ft.el.style.opacity = String(Math.max(0, 1 - ft.life / ft.maxLife));
    if (ft.life >= ft.maxLife) {
      ft.el.remove();
      floatingTexts.splice(i, 1);
    }
  }

  // Smooth camera presets
  if (camLerpTargetPos && camLerpLookAt) {
    camera.position.lerp(camLerpTargetPos, Math.min(1, dt * 6));
    controls.target.lerp(camLerpLookAt, Math.min(1, dt * 6));
    if (camera.position.distanceTo(camLerpTargetPos) < 0.08) {
      camLerpTargetPos = null;
      camLerpLookAt = null;
    }
  }

  // Micro-shake on boss slam / breach
  if (state.shakeIntensity > 0.005) {
    camera.position.x += (Math.random() - 0.5) * state.shakeIntensity;
    camera.position.y += (Math.random() - 0.5) * state.shakeIntensity;
    state.shakeIntensity *= Math.pow(0.06, dt);
  } else {
    state.shakeIntensity = 0;
  }

  controls.update();
}

function animate(now) {
  if (isPausedByVisibility) {
    rafId = null;
    return;
  }
  rafId = requestAnimationFrame(animate);
  const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016;
  lastFrameTime = now;
  updateSimulation(dt);
  renderer.render(scene, camera);
}

function focusCamera(pos, target) {
  camLerpTargetPos = pos.clone();
  camLerpLookAt = target.clone();
}

function updatePointer(event) {
  const rect = dom.canvas.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function bindEvents() {
  dom.btnForge.addEventListener("click", forgePendingGuardian);
  dom.btnWave.addEventListener("click", startNextWave);
  dom.btnReset.addEventListener("click", resetRun);
  dom.btnPlayAgain.addEventListener("click", resetRun);
  dom.btnCloseModal.addEventListener("click", () => {
    dom.endModal.hidden = true;
  });
  dom.btnRefundUnit.addEventListener("click", salvageSelectedUnit);

  dom.btnAudio.addEventListener("click", () => {
    const on = audio.toggle();
    dom.btnAudio.textContent = on ? "SFX On" : "SFX Off";
    dom.btnAudio.setAttribute("aria-pressed", String(!on));
  });

  dom.btnCamera.addEventListener("click", () => {
    focusCamera(DEFAULT_CAM_POS, DEFAULT_CAM_TARGET);
  });

  dom.btnFocusAnvil.addEventListener("click", () => {
    focusCamera(new THREE.Vector3(4.6, 3.8, -5.0), new THREE.Vector3(0, 1.1, -9.4));
  });

  dom.btnFocusBridge.addEventListener("click", () => {
    focusCamera(new THREE.Vector3(9.0, 8.6, 8.0), new THREE.Vector3(0, 0.4, 0.8));
  });

  dom.btnAssets.addEventListener("click", () => {
    const next = dom.assetsDrawer.hidden;
    dom.assetsDrawer.hidden = !next;
    if (next) dom.recipesDrawer.hidden = true;
  });
  dom.btnCloseAssets.addEventListener("click", () => {
    dom.assetsDrawer.hidden = true;
  });

  dom.btnRecipes.addEventListener("click", () => {
    const next = dom.recipesDrawer.hidden;
    dom.recipesDrawer.hidden = !next;
    if (next) dom.assetsDrawer.hidden = true;
  });
  dom.btnCloseRecipes.addEventListener("click", () => {
    dom.recipesDrawer.hidden = true;
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "1") selectShard("kinetic");
    else if (event.key === "2") selectShard("arc");
    else if (event.key === "3") selectShard("solar");
    else if (event.key === "4") selectShard("frost");
    else if (event.key === "Escape") {
      cancelPendingGuardian();
      hideUnitPopover();
    } else if (event.key === " " && !state.waveActive && !state.runEnded) {
      event.preventDefault();
      startNextWave();
    }
  });

  dom.canvas.addEventListener("pointermove", (event) => {
    updatePointer(event);
    if (!state.pendingRecipe) {
      hoverTile = null;
      hoverRangeMesh.visible = false;
      return;
    }
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(tileMeshes, false);
    const hitTile = hits[0]?.object?.userData?.tile ?? null;
    if (hitTile && !hitTile.guardian) {
      hoverTile = hitTile;
      hoverRangeMesh.position.set(hitTile.x, 0.06, hitTile.z);
      const r = state.pendingRecipe.range;
      hoverRangeMesh.scale.set(r, r, r);
      hoverRangeMesh.material.color.setHex(state.pendingRecipe.accent);
      hoverRangeMesh.visible = true;
      dom.canvas.style.cursor = "pointer";
    } else {
      hoverTile = null;
      hoverRangeMesh.visible = false;
      dom.canvas.style.cursor = "grab";
    }
  });

  let downPos = { x: 0, y: 0 };
  dom.canvas.addEventListener("pointerdown", (event) => {
    downPos = { x: event.clientX, y: event.clientY };
    camLerpTargetPos = null;
    camLerpLookAt = null;
  });

  dom.canvas.addEventListener("pointerup", (event) => {
    if (event.button === 2) {
      cancelPendingGuardian();
      return;
    }
    const moved = Math.hypot(event.clientX - downPos.x, event.clientY - downPos.y);
    if (moved > 6) return;

    audio.unlock();
    updatePointer(event);
    raycaster.setFromCamera(pointerNdc, camera);

    if (state.pendingRecipe) {
      const tileHits = raycaster.intersectObjects(tileMeshes, false);
      const hitTile = tileHits[0]?.object?.userData?.tile;
      if (hitTile && !hitTile.guardian) {
        deployPendingOnTile(hitTile);
        return;
      }
    }

    const anvilHits = raycaster.intersectObject(anvilGroup, true);
    if (anvilHits.length > 0 && !state.pendingRecipe) {
      forgePendingGuardian();
      return;
    }

    const unitHits = raycaster.intersectObjects(unitClickMeshes, false);
    if (unitHits.length > 0) {
      const g = unitHits[0].object.userData.guardian;
      if (g) {
        showUnitPopover(g, event.clientX, event.clientY);
        return;
      }
    }

    hideUnitPopover();
  });

  dom.canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    cancelPendingGuardian();
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      isPausedByVisibility = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      isPausedByVisibility = false;
      lastFrameTime = 0;
      if (rafId === null) {
        rafId = requestAnimationFrame(animate);
      }
    }
  });
}

async function init() {
  buildStaticUi();
  updateHud();

  renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 180);
  camera.position.copy(DEFAULT_CAM_POS);

  controls = new OrbitControls(camera, dom.canvas);
  controls.target.copy(DEFAULT_CAM_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 5.5;
  controls.maxDistance = 30;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.update();

  dom.loadingStatus.textContent = "Initializing Rapier3D physics engine...";
  await RAPIER.init();
  buildPhysicsWorld();

  dom.loadingStatus.textContent = "Loading Tripo 3D GLB assets...";
  assetsBundle = await loadTripoAssets((msg) => {
    dom.loadingStatus.textContent = msg;
  });
  populateAssetsDrawer();
  buildWorldGeometry();
  bindEvents();

  window.__RELIC_FOUNDRY__ = {
    getSnapshot: () => ({
      wave: state.wave,
      waveActive: state.waveActive,
      essence: state.essence,
      integrity: state.integrity,
      ringOuts: state.ringOuts,
      guardiansCount: guardians.length,
      enemiesCount: enemies.length,
      loadedModels: assetsBundle.records,
      provenanceLoaded: assetsBundle.provenanceLoaded
    }),
    forgeAndDeploy: (row, col, shardA = "kinetic", shardB = "kinetic") => {
      const tile = tiles.find((t) => t.row === row && t.col === col);
      if (!tile || tile.guardian) return false;
      state.selectedShards = [shardA, shardB];
      forgePendingGuardian();
      if (state.pendingRecipe) {
        deployPendingOnTile(tile);
        return true;
      }
      return false;
    },
    startWave: startNextWave,
    focusAnvil: () => focusCamera(new THREE.Vector3(4.6, 3.8, -5.0), new THREE.Vector3(0, 1.1, -9.4)),
    resetCamera: () => focusCamera(DEFAULT_CAM_POS, DEFAULT_CAM_TARGET)
  };

  dom.loadingOverlay.classList.add("is-hidden");
  lastFrameTime = 0;
  rafId = requestAnimationFrame(animate);
}

init().catch((err) => {
  dom.loadingStatus.textContent = `Startup error: ${err instanceof Error ? err.message : String(err)}`;
  console.error("Relic Foundry initialization failed:", err);
});
