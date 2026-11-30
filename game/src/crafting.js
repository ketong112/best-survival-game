// Ember Isle — crafting, cooking and eating.
// Recipes live in config.js; this module checks costs, pays them,
// validates building spots, and applies food effects.

import { RECIPES, FOOD, COOK_RANGE, CAMPFIRE_HEAL_RANGE, SHELTER_HEAL_RANGE } from './config.js';
import { canBuildAt } from './world.js';

export function recipeFor(kind) {
  return RECIPES.find((r) => r.kind === kind);
}

export function canAfford(inv, cost) {
  return (inv.wood >= (cost.wood || 0)) && (inv.stone >= (cost.stone || 0));
}

export function payCost(inv, cost) {
  inv.wood -= cost.wood || 0;
  inv.stone -= cost.stone || 0;
}

// Place a building. Returns { ok, reason } — reason is a short toast
// when placement fails ('Biaya tidak cukup' / 'Tidak bisa dibangun di sini').
export function placeBuilding(state, kind, x, y) {
  const recipe = recipeFor(kind);
  if (!recipe) return { ok: false, reason: 'Bangunan tidak dikenal' };
  if (kind === 'torch') {
    if (state.player.torch) return { ok: false, reason: 'Obor sudah menyala' };
    if (!canAfford(state.inv, recipe.cost)) return { ok: false, reason: 'Kayu tidak cukup untuk obor' };
    payCost(state.inv, recipe.cost);
    state.player.torch = true;
    return { ok: true, reason: 'Obor menyala di tanganmu' };
  }
  if (!canAfford(state.inv, recipe.cost)) return { ok: false, reason: 'Biaya tidak cukup' };
  if (!canBuildAt(x, y)) return { ok: false, reason: 'Tidak bisa dibangun di sini' };
  for (const b of state.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 60) return { ok: false, reason: 'Terlalu dekat dengan bangunan lain' };
  }
  payCost(state.inv, recipe.cost);
  state.buildings.push({ kind, x, y });
  return { ok: true, reason: kind === 'campfire' ? 'Api unggun dibangun!' : 'Shelter dibangun!' };
}

// Nearest campfire to a point, or null.
export function nearestCampfire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? { building: best, dist: bestD } : null;
}

// Cook one raw meat into cooked meat. Needs a campfire in range.
export function cookMeat(state) {
  const near = nearestCampfire(state, state.player.x, state.player.y);
  if (!near || near.dist > COOK_RANGE) return { ok: false, reason: 'Berdirilah dekat api unggun untuk memasak' };
  if (state.inv.raw <= 0) return { ok: false, reason: 'Tidak ada daging mentah' };
  state.inv.raw -= 1;
  state.inv.cooked += 1;
  return { ok: true, reason: 'Daging dimasak di api unggun' };
}

// Eat the best food available: cooked meat, then berry, then raw meat.
export function eatFood(state) {
  const { inv } = state;
  let kind = null;
  if (inv.cooked > 0) kind = 'cooked';
  else if (inv.berry > 0) kind = 'berry';
  else if (inv.raw > 0) kind = 'raw';
  if (!kind) return { ok: false, reason: 'Tidak ada makanan' };
  inv[kind] -= 1;
  const f = FOOD[kind];
  state.hunger = Math.min(100, state.hunger + f.hunger);
  state.hp = Math.min(100, state.hp + f.health);
  const names = { cooked: 'daging masak', berry: 'berry', raw: 'daging mentah' };
  return { ok: true, reason: `Makan ${names[kind]} (+${f.hunger} lapar)` };
}

// Healing per second from the player's surroundings (0 when starving
// and far from fire — starving still drains, see main.js).
export function healRate(state) {
  const p = state.player;
  for (const b of state.buildings) {
    if (b.kind === 'shelter' && Math.hypot(b.x - p.x, b.y - p.y) < SHELTER_HEAL_RANGE) return 2.2;
  }
  const near = nearestCampfire(state, p.x, p.y);
  if (near && near.dist < CAMPFIRE_HEAL_RANGE) return 1.6;
  if (state.hunger > 70) return 0.4;
  return 0;
}
