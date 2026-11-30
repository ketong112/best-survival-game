// Ember Isle — the four fixed screenshot presets.
// Each one sets the same seed, parks the player in the clearing, and
// stages one moment of the game. They are only for screenshots; the
// normal game never calls them.

import { CENTER } from './world.js';
import { makeWolf } from './entities.js';

function basePreset(state) {
  // Shared staging: centre of the clearing, a stocked pack, healthy.
  state.player.x = CENTER.x;
  state.player.y = CENTER.y;
  state.inv = { wood: 14, stone: 9, berry: 6, raw: 2, cooked: 2 };
  state.hp = 86;
  state.hunger = 72;
  state.mode = 'playing';
  state.buildings = [];
  state.wolves = [];
  state.toasts = [];
  state.craftOpen = false;
  state.selected = 0;
  state.player.torch = false;
  state.player.swing = 0;
}

function nearestTree(state, px, py) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.world.trees) {
    if (t.fallen) continue;
    const d = Math.hypot(t.x - px, t.y - py);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function nearestBush(state, px, py) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.world.bushes) {
    const d = Math.hypot(b.x - px, b.y - py);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

export function applyShot(state, name) {
  basePreset(state);
  const p = state.player;

  if (name === 'day') {
    // Late morning, bright sky. One pine right of the player already
    // took two hits (one swing left, white slash showing); a berry
    // bush full on the left; a toast from the last chop.
    state.day = 1;
    state.dayT = 0.32;
    state.inv.wood = 6;
    state.inv.stone = 4;
    const tree = nearestTree(state, CENTER.x + 120, CENTER.y);
    if (tree) {
      tree.x = CENTER.x + 110;
      tree.y = CENTER.y + 6;
      tree.type = 'pine';
      tree.hits = 2;
    }
    const bush = nearestBush(state, CENTER.x - 120, CENTER.y);
    if (bush) {
      bush.x = CENTER.x - 120;
      bush.y = CENTER.y - 10;
      bush.berries = 3;
    }
    state.toasts.push({ text: '+3 kayu dari pinus tua', life: 8 });
  } else if (name === 'night') {
    // Deep night, day 2. Torch in hand, campfire right, shelter left,
    // two wolves closing in. The night toast fires from the loop.
    state.day = 2;
    state.dayT = 0.72;
    state.hp = 64;
    state.hunger = 48;
    p.torch = true;
    state.buildings.push({ kind: 'campfire', x: CENTER.x + 150, y: CENTER.y + 30 });
    state.buildings.push({ kind: 'shelter', x: CENTER.x - 180, y: CENTER.y - 20 });
    const w1 = makeWolf(CENTER.x + 260, CENTER.y - 40, 2);
    const w2 = makeWolf(CENTER.x - 300, CENTER.y + 120, 2);
    // Staged wolves hold their first bite past the screenshot window.
    w1.biteAt = 5500;
    w2.biteAt = 5500;
    state.wolves.push(w1, w2);
    state.nightAnnounced = false; // let the loop announce the night
  } else if (name === 'craft') {
    // Afternoon, day 3, craft menu open, campfire and shelter already
    // standing, a full pack. Toasts sit below the panel, not over it.
    state.day = 3;
    state.dayT = 0.45;
    state.inv = { wood: 21, stone: 12, berry: 8, raw: 2, cooked: 2 };
    state.craftOpen = true;
    state.selected = 1;
    // Parked clear of the craft panel (screen x 400..880, y 190..490)
    // so both buildings stay visible in the shot.
    state.buildings.push({ kind: 'campfire', x: CENTER.x + 320, y: CENTER.y + 140 });
    state.buildings.push({ kind: 'shelter', x: CENTER.x - 320, y: CENTER.y + 120 });
    state.toasts.push({ text: 'Api unggun dibangun!', life: 8 });
  } else if (name === 'fight') {
    // Dusk sliding into night, day 2. Axe mid-swing, a wolf beside
    // the player at 20 HP flashing white, "-14" floating, a second
    // wolf coming in from the lower left, campfire to the right.
    state.day = 2;
    state.dayT = 0.56;
    state.hp = 58;
    state.hunger = 41;
    p.swing = 200;
    p.swingAngle = 0.4;
    const w1 = makeWolf(CENTER.x + 62, CENTER.y + 8, 2);
    w1.hp = 20;
    w1.flash = 1;
    // First bite lands ~3.1 s in (play-test waits for it); later bites
    // are spaced so the player is still standing at the 6 s screenshot.
    w1.biteAt = 2000;
    const w2 = makeWolf(CENTER.x - 240, CENTER.y + 190, 2);
    w2.biteAt = 5500;
    state.wolves.push(w1, w2);
    state.buildings.push({ kind: 'campfire', x: CENTER.x + 190, y: CENTER.y - 60 });
    // Pinned: the shot keeps its "-14" where the swing landed.
    state.floaters.push({ x: CENTER.x + 62, y: CENTER.y - 30, text: '-14', color: '#ffd94d', life: 30, maxLife: 30, pinned: true });
  }
}
