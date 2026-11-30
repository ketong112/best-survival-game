// Ember Isle — state, game loop, day clock, hunger, combat and the
// debug hook the automated play-test reads.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, SEED, PLAYER_SPEED, AXE_RANGE,
  GATHER_RANGE, AXE_SWING_MS, AXE_DAMAGE, TREE_HITS, TREE_WOOD,
  ROCK_HITS, ROCK_STONE, BUSH_BERRIES, BUSH_REGROW_MS, DAY_MS,
  DAY_FRACTION, HUNGER_DRAIN_SECONDS, STARVE_DPS, WOLF_BASE_COUNT,
  WOLF_MAX_COUNT, RECIPES,
} from './config.js';
import { generateWorld, nearestHarvestable, CENTER, onIsland } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  makePlayer, makeWolf, spawnParticles, updateParticles,
  spawnFloater, updateFloaters, updateWolves, collectDeadWolves,
} from './entities.js';
import { placeBuilding, cookMeat, eatFood, healRate, recipeFor } from './crafting.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

function freshState() {
  const world = generateWorld(SEED);
  const player = makePlayer();
  return {
    mode: 'title',
    world,
    player,
    day: 1,
    dayT: 0.15, // dawn-ish morning
    time: 0,
    hp: 100,
    hunger: 100,
    inv: { wood: 0, stone: 0, berry: 0, raw: 0, cooked: 0 },
    buildings: [],
    wolves: [],
    particles: [],
    floaters: [],
    toasts: [],
    stats: { wolves: 0, trees: 0 },
    selected: 0,
    craftOpen: false,
    muted: false,
    nightAnnounced: true, // day 1 starts in daylight
    wolvesSpawnedTonight: 0,
    rain: { on: false, t: 0, next: 18 + Math.random() * 20 },
    clouds: Array.from({ length: 7 }, (_, i) => ({
      x: 200 + i * 340, y: 120 + (i % 3) * 160, s: 0.8 + (i % 3) * 0.3, spd: 6 + i,
    })),
    fireflies: Array.from({ length: 26 }, () => ({
      x: CENTER.x + (Math.random() - 0.5) * 700,
      y: CENTER.y + (Math.random() - 0.5) * 500,
      phase: Math.random() * Math.PI * 2,
    })),
    cam: { x: CENTER.x - VIEW_W / 2, y: CENTER.y - VIEW_H / 2 },
    input,
  };
}

let state = freshState();

// ---- toasts (deduplicated: the same line never stacks twice) ----
function addToast(text, life = 2.6) {
  const existing = state.toasts.find((t) => t.text === text);
  if (existing) { existing.life = life; return; }
  state.toasts.push({ text, life });
  if (state.toasts.length > 3) state.toasts.shift();
}

// ---- axe swing ----
function resolveSwing() {
  const p = state.player;
  const nowS = state.time;
  // Wolves first: nearest wolf in axe range.
  let wolf = null;
  let wolfD = AXE_RANGE;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf) {
    wolf.hp -= AXE_DAMAGE;
    wolf.flash = 1;
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y) || 1;
    wolf.x += ((wolf.x - p.x) / d) * 26;
    wolf.y += ((wolf.y - p.y) / d) * 26;
    spawnFloater(state.floaters, wolf.x, wolf.y - 26, `-${AXE_DAMAGE}`, '#ffd94d');
    spawnParticles(state.particles, wolf.x, wolf.y, '#c9c9d6', 8, 130);
    audio.chop();
    collectDeadWolves(state);
    if (wolf.hp <= 0) audio.wolfDie();
    return;
  }
  // Otherwise the nearest harvestable in gather range.
  const hit = nearestHarvestable(state.world, p.x, p.y, GATHER_RANGE);
  if (!hit) { audio.chop(); return; }
  if (hit.kind === 'tree') {
    const t = hit.item;
    t.hits += 1;
    spawnParticles(state.particles, t.x, t.y - 20, '#4f9a44', 8, 110);
    audio.chop();
    if (t.hits >= TREE_HITS) {
      const idx = state.world.trees.indexOf(t);
      if (idx >= 0) state.world.trees.splice(idx, 1);
      state.inv.wood += TREE_WOOD;
      state.stats.trees += 1;
      spawnFloater(state.floaters, t.x, t.y - 30, `+${TREE_WOOD} kayu`, '#b8ff9d');
      addToast(`+${TREE_WOOD} kayu dari ${t.type === 'pine' ? 'pinus tua' : 'ek'}`);
      spawnParticles(state.particles, t.x, t.y - 20, '#7a5230', 16, 160);
      audio.breakWood();
    }
  } else if (hit.kind === 'rock') {
    const r = hit.item;
    r.hits += 1;
    spawnParticles(state.particles, r.x, r.y - 8, '#a9a9b5', 8, 110);
    audio.breakRock();
    if (r.hits >= ROCK_HITS) {
      const idx = state.world.rocks.indexOf(r);
      if (idx >= 0) state.world.rocks.splice(idx, 1);
      state.inv.stone += ROCK_STONE;
      spawnFloater(state.floaters, r.x, r.y - 24, `+${ROCK_STONE} batu`, '#dfe6ff');
      addToast(`+${ROCK_STONE} batu`);
      spawnParticles(state.particles, r.x, r.y - 8, '#8d8d99', 14, 150);
    }
  } else if (hit.kind === 'bush') {
    const b = hit.item;
    state.inv.berry += BUSH_BERRIES;
    b.berries = 0;
    b.regrowAt = nowS + BUSH_REGROW_MS / 1000;
    spawnFloater(state.floaters, b.x, b.y - 24, `+${BUSH_BERRIES} berry`, '#e2a4ff');
    addToast(`+${BUSH_BERRIES} berry`);
    spawnParticles(state.particles, b.x, b.y - 8, '#c65df0', 8, 100);
    audio.pickup();
  } else if (hit.kind === 'mushroom') {
    const m = hit.item;
    m.taken = true;
    state.inv.berry += 1;
    spawnFloater(state.floaters, m.x, m.y - 20, '+1 berry', '#e2a4ff');
    audio.pickup();
  }
}

function startSwing() {
  const p = state.player;
  if (p.swing > 0) return;
  const m = input.mouse;
  p.swingAngle = Math.atan2(m.wy - p.y, m.wx - p.x);
  p.facing = Math.cos(p.swingAngle) >= 0 ? 1 : -1;
  p.swing = AXE_SWING_MS;
  resolveSwing();
}

// ---- day / night ----
function wolvesTonight() {
  return Math.min(WOLF_MAX_COUNT, WOLF_BASE_COUNT + Math.floor(state.day / 2));
}

function spawnNightWolves() {
  const n = wolvesTonight();
  const p = state.player;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.8;
    const d = 520 + Math.random() * 120;
    let x = p.x + Math.cos(a) * d;
    let y = p.y + Math.sin(a) * d;
    x = Math.max(90, Math.min(WORLD_W - 90, x));
    y = Math.max(90, Math.min(WORLD_H - 90, y));
    state.wolves.push(makeWolf(x, y, state.day));
  }
  state.wolvesSpawnedTonight = n;
}

function updateDayClock(dt) {
  const prev = state.dayT;
  state.dayT += dt / (DAY_MS / 1000);
  // Nightfall.
  if (prev < DAY_FRACTION && state.dayT >= DAY_FRACTION) {
    state.nightAnnounced = true;
    // Presets that stage wolves of their own keep them; a fresh night
    // spawns its pack.
    if (state.wolves.length === 0) spawnNightWolves();
    addToast('🌙 Malam tiba — serigala mengintai…', 8);
    audio.howl();
  }
  // Dawn: new day, wolves banished.
  if (state.dayT >= 1) {
    state.dayT -= 1;
    state.day += 1;
    state.wolves = [];
    state.nightAnnounced = true;
    addToast(`☀️ Fajar hari ke-${state.day} — serigala pergi`);
    audio.dawn();
  }
}

// ---- per-frame update ----
function update(dt) {
  state.time += dt;
  const p = state.player;
  const nowMs = state.time * 1000;

  // Toasts, particles, floaters always age.
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    state.toasts[i].life -= dt;
    if (state.toasts[i].life <= 0) state.toasts.splice(i, 1);
  }
  updateParticles(state.particles, dt);
  updateFloaters(state.floaters, dt);

  // Rain cycle (visual only).
  state.rain.next -= dt;
  if (state.rain.next <= 0) {
    if (!state.rain.on) { state.rain.on = true; state.rain.t = 8; }
    else { state.rain.on = false; state.rain.next = 25 + Math.random() * 30; }
  }
  if (state.rain.on) {
    state.rain.t -= dt;
    if (state.rain.t <= 0) { state.rain.on = false; state.rain.next = 25 + Math.random() * 30; }
  }
  for (const c of state.clouds) {
    c.x += c.spd * dt;
    if (c.x > WORLD_W + 200) c.x = -200;
  }
  for (const f of state.fireflies) {
    f.x += Math.sin(state.time * 0.8 + f.phase) * 12 * dt;
    f.y += Math.cos(state.time * 0.6 + f.phase) * 10 * dt;
  }
  // Berry bushes regrow.
  for (const b of state.world.bushes) {
    if (b.berries === 0 && state.time >= b.regrowAt) b.berries = BUSH_BERRIES;
  }

  if (state.mode !== 'playing') return;

  // Movement.
  const mv = input.moveVector();
  p.moving = mv.dx !== 0 || mv.dy !== 0;
  if (p.moving) {
    p.x += mv.dx * PLAYER_SPEED * dt;
    p.y += mv.dy * PLAYER_SPEED * dt;
    if (mv.dx !== 0) p.facing = mv.dx > 0 ? 1 : -1;
    p.walkPhase += dt * 10;
    // Stay on the island.
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const nx = (p.x - cx) / (WORLD_W / 2 - 30);
    const ny = (p.y - cy) / (WORLD_H / 2 - 30);
    if (nx * nx + ny * ny > 1) {
      const s = 1 / Math.sqrt(nx * nx + ny * ny);
      p.x = cx + nx * s * (WORLD_W / 2 - 30);
      p.y = cy + ny * s * (WORLD_H / 2 - 30);
    }
  }
  if (p.swing > 0) p.swing -= dt * 1000;

  // Keys.
  if (input.wasPressed('p')) {
    state.mode = 'paused';
    state.craftOpen = false;
  }
  if (input.wasPressed('m')) {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    addToast(state.muted ? '🔇 Suara mati' : '🔊 Suara hidup');
  }
  if (input.wasPressed('c')) {
    state.craftOpen = !state.craftOpen;
    if (state.craftOpen) audio.unlock();
  }
  if (input.wasPressed('e')) {
    const r = eatFood(state);
    addToast(r.reason);
    if (r.ok) audio.eat();
  }
  if (input.wasPressed('f')) {
    const r = cookMeat(state);
    addToast(r.reason);
    if (r.ok) audio.cook();
  }
  for (const recipe of RECIPES) {
    if (input.wasPressed(recipe.key)) {
      if (recipe.kind === 'torch') {
        const r = placeBuilding(state, 'torch', p.x, p.y);
        addToast(r.reason);
        if (r.ok) audio.craft();
      } else if (state.selected === Number(recipe.key)) {
        state.selected = 0;
      } else {
        state.selected = Number(recipe.key);
        state.craftOpen = true;
      }
    }
  }
  // Click: place a selected building, or swing the axe.
  if (input.wasClicked()) {
    audio.unlock();
    const m = input.mouse;
    const inMenu = state.craftOpen
      && m.x >= (VIEW_W - 480) / 2 && m.x <= (VIEW_W + 480) / 2
      && m.y >= (VIEW_H - 300) / 2 - 20 && m.y <= (VIEW_H + 300) / 2 - 20;
    if (!inMenu) {
      if (state.selected === 1 || state.selected === 2) {
        const kind = state.selected === 1 ? 'campfire' : 'shelter';
        const r = placeBuilding(state, kind, m.wx, m.wy);
        addToast(r.reason);
        if (r.ok) {
          audio.craft();
          spawnParticles(state.particles, m.wx, m.wy, '#ffd94d', 12, 120);
        }
      } else {
        startSwing();
      }
    }
  }
  if (input.wasPressed('space')) {
    audio.unlock();
    startSwing();
  }

  // Hunger, health, day clock, wolves.
  updateDayClock(dt);
  // A preset that starts mid-night announces the night once, on its
  // own, the first frame the loop runs.
  if (state.dayT >= DAY_FRACTION && !state.nightAnnounced) {
    state.nightAnnounced = true;
    addToast('🌙 Malam tiba — serigala mengintai…', 8);
    audio.howl();
  }
  state.hunger = Math.max(0, state.hunger - (dt * 100) / HUNGER_DRAIN_SECONDS);
  if (state.hunger <= 0) {
    state.hp -= STARVE_DPS * dt;
  } else {
    state.hp += healRate(state) * dt;
  }
  state.hp = Math.min(100, Math.max(0, state.hp));
  if (state.hp <= 0) {
    state.mode = 'over';
    audio.lose();
    return;
  }
  const events = updateWolves(state, dt, nowMs);
  for (const e of events) {
    if (e.type === 'bite') {
      state.hp = Math.max(0, state.hp - e.damage);
      spawnFloater(state.floaters, p.x, p.y - 30, `-${e.damage}`, '#ff6b5e');
      addToast('Serigala menggigitmu!');
      audio.hurt();
    }
  }
  collectDeadWolves(state);

  // Camera follows the player.
  state.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  state.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));
  input.setCamera(state.cam);
}

// ---- screens ----
function updateScreens() {
  if (state.mode === 'title') {
    if (input.wasPressed('enter') || input.wasClicked()) {
      audio.unlock();
      state = freshState();
      state.mode = 'playing';
      applyPlaytestIfAny();
    }
  } else if (state.mode === 'paused') {
    if (input.wasPressed('p')) state.mode = 'playing';
  } else if (state.mode === 'over') {
    if (input.wasPressed('r')) {
      state = freshState();
      state.mode = 'playing';
      applyPlaytestIfAny();
    }
  }
}

// ---- query params: ?shot=day|night|craft|fight, ?playtest=1 ----
function applyPlaytestIfAny() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (shot) {
    applyShot(state, shot);
    return;
  }
  if (q.get('playtest') === '1') {
    // A prepared tree right of the player, a stocked pack, mid health
    // and hunger so eating shows a rise.
    state.player.x = CENTER.x;
    state.player.y = CENTER.y;
    state.inv = { wood: 8, stone: 6, berry: 2, raw: 1, cooked: 2 };
    state.hp = 87;
    state.hunger = 71;
    state.dayT = 0.2;
    let best = null;
    let bestD = Infinity;
    for (const t of state.world.trees) {
      const d = Math.hypot(t.x - CENTER.x, t.y - CENTER.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    if (best) {
      best.x = CENTER.x + 95;
      best.y = CENTER.y;
      best.hits = 0;
      best.fallen = false;
    }
  }
}

// ---- debug hook for the automated play-test ----
window.EMBER_DEBUG = {
  snapshot() {
    return {
      mode: state.mode,
      day: state.day,
      dayT: Number(state.dayT.toFixed(4)),
      isNight: state.dayT >= DAY_FRACTION,
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      hp: Number(state.hp.toFixed(1)),
      hunger: Number(state.hunger.toFixed(1)),
      inv: { ...state.inv },
      wolves: state.wolves.length,
      buildings: state.buildings.map((b) => ({ kind: b.kind, x: Math.round(b.x), y: Math.round(b.y) })),
      wolvesDefeated: state.stats.wolves,
      treesFelled: state.stats.trees,
    };
  },
};

// ---- boot ----
applyPlaytestIfAny();
if (new URLSearchParams(window.location.search).has('shot')
  || new URLSearchParams(window.location.search).get('playtest') === '1') {
  state.mode = 'playing';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateScreens();
  update(dt);
  draw(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
