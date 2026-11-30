// Ember Isle — island generation and placement rules.
// The island is an ellipse (2600 x 1900) with a sandy rim, a grassy
// middle, one oval pond, and a clearing at the centre where the
// player wakes up. Everything is placed with the seeded rng, so the
// same seed always grows the same island.

import {
  WORLD_W, WORLD_H, SEED, TREE_COUNT, ROCK_COUNT, BUSH_COUNT,
  MUSHROOM_COUNT, FLOWER_COUNT, GRASS_COUNT, CLEARING_R, POND,
} from './config.js';
import { makeRng, pick, range, rangeInt } from './random.js';

export const CENTER = { x: WORLD_W / 2, y: WORLD_H / 2 };

// Is a point inside the island ellipse?
export function onIsland(x, y) {
  const dx = (x - CENTER.x) / (WORLD_W / 2);
  const dy = (y - CENTER.y) / (WORLD_H / 2);
  return dx * dx + dy * dy <= 1;
}

// Is a point inside the pond ellipse?
export function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy <= 1;
}

// Can a building stand here: on the island, out of the pond, and not
// on top of the player's spawn clearing edge.
export function canBuildAt(x, y) {
  if (!onIsland(x, y)) return false;
  if (inPond(x, y)) return false;
  return true;
}

// Distance from a point to the pond edge, for placement checks.
function distToPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

function distToCenter(x, y) {
  return Math.hypot(x - CENTER.x, y - CENTER.y);
}

// Scatter a point on the island, away from the pond and the clearing.
function scatter(rng, margin) {
  for (let tries = 0; tries < 40; tries++) {
    const x = range(rng, margin, WORLD_W - margin);
    const y = range(rng, margin, WORLD_H - margin);
    if (!onIsland(x, y)) continue;
    if (distToPond(x, y) < 1.15) continue;
    if (distToCenter(x, y) < CLEARING_R + 40) continue;
    return { x, y };
  }
  return { x: CENTER.x + 320, y: CENTER.y - 260 };
}

// Build the whole island from the seed. Returns every placed thing.
export function generateWorld(seed = SEED) {
  const rng = makeRng(seed);

  const trees = [];
  for (let i = 0; i < TREE_COUNT; i++) {
    const p = scatter(rng, 90);
    trees.push({
      x: p.x, y: p.y,
      type: pick(rng, ['pine', 'pine', 'oak']),
      size: range(rng, 0.85, 1.25),
      hits: 0, fallen: false, sway: range(rng, 0, Math.PI * 2),
    });
  }

  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    const p = scatter(rng, 70);
    rocks.push({ x: p.x, y: p.y, size: range(rng, 0.8, 1.3), hits: 0, depleted: false });
  }

  const bushes = [];
  for (let i = 0; i < BUSH_COUNT; i++) {
    const p = scatter(rng, 70);
    bushes.push({ x: p.x, y: p.y, berries: 3, regrowAt: 0 });
  }

  const mushrooms = [];
  for (let i = 0; i < MUSHROOM_COUNT; i++) {
    const p = scatter(rng, 70);
    mushrooms.push({ x: p.x, y: p.y, taken: false });
  }

  const flowers = [];
  const flowerColors = ['#ff8fb3', '#ffd94d', '#c9a7ff', '#ffffff', '#ff9d6b'];
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const p = scatter(rng, 50);
    flowers.push({ x: p.x, y: p.y, color: pick(rng, flowerColors) });
  }

  const grass = [];
  for (let i = 0; i < GRASS_COUNT; i++) {
    const p = scatter(rng, 40);
    grass.push({ x: p.x, y: p.y, h: rangeInt(rng, 5, 10) });
  }

  // Stars for the night sky, fixed in screen space.
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: range(rng, 0, 1280), y: range(rng, 0, 500),
      r: range(rng, 0.6, 2.0), phase: range(rng, 0, Math.PI * 2),
    });
  }

  return { trees, rocks, bushes, mushrooms, flowers, grass, stars, pond: POND };
}

// Find the nearest harvestable (tree, rock, bush, mushroom) to a point.
// Returns { kind, item, dist } or null when nothing is in range.
export function nearestHarvestable(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (kind, item, d) => {
    if (d < bestD) { bestD = d; best = { kind, item, dist: d }; }
  };
  for (const t of world.trees) {
    if (t.fallen) continue;
    consider('tree', t, Math.hypot(t.x - x, t.y - y));
  }
  for (const r of world.rocks) {
    if (r.depleted) continue;
    consider('rock', r, Math.hypot(r.x - x, r.y - y));
  }
  for (const b of world.bushes) {
    if (b.berries <= 0) continue;
    consider('bush', b, Math.hypot(b.x - x, b.y - y));
  }
  for (const m of world.mushrooms) {
    if (m.taken) continue;
    consider('mushroom', m, Math.hypot(m.x - x, m.y - y));
  }
  return best;
}
