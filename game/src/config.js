// Ember Isle — tuning and sky palette.
// All numbers come from the design doc; change them here and the whole
// game (world, combat, hunger, day cycle) follows.

// ---- viewport and world ----
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const SEED = 20261130;

// ---- movement and the axe ----
export const PLAYER_SPEED = 185; // px per second
export const PLAYER_RADIUS = 16;
export const AXE_RANGE = 78; // px, wolves
export const GATHER_RANGE = 108; // px, trees / rocks / bushes / mushrooms
export const AXE_SWING_MS = 320;
export const AXE_DAMAGE = 14;

// ---- gathering ----
export const TREE_HITS = 3;
export const TREE_WOOD = 3;
export const ROCK_HITS = 3;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 3;
export const BUSH_REGROW_MS = 45000;
export const MUSHROOM_BERRIES = 1;

// ---- world population (seeded) ----
export const TREE_COUNT = 78;
export const ROCK_COUNT = 34;
export const BUSH_COUNT = 26;
export const MUSHROOM_COUNT = 14;
export const FLOWER_COUNT = 90;
export const GRASS_COUNT = 220;
export const CLEARING_R = 190; // empty circle at the island centre
export const POND = { x: 1790, y: 620, rx: 230, ry: 150 };

// ---- day and night ----
export const DAY_MS = 150000; // one full day, 150 s
export const DAY_FRACTION = 0.58; // share of the day that is daylight

// Eight sky stops across one full day cycle (dayT 0..1, 0 = dawn).
// Each stop: sky gradient top/bottom, grass tint, and how dark the
// night overlay is (0 = bright day, 1 = pitch black).
export const SKY_STOPS = [
  { t: 0.0, skyTop: '#ffb36b', skyBot: '#ffd9a0', grass: '#7fae56', dark: 0.12 }, // dawn orange
  { t: 0.1, skyTop: '#8fc3e8', skyBot: '#cfe8f5', grass: '#86b95c', dark: 0.0 }, // morning
  { t: 0.3, skyTop: '#6fb2e8', skyBot: '#bfe3f7', grass: '#8cc464', dark: 0.0 }, // midday
  { t: 0.5, skyTop: '#f2a35e', skyBot: '#f7cf8e', grass: '#82b25a', dark: 0.08 }, // dusk
  { t: 0.58, skyTop: '#5a5a9e', skyBot: '#c98a6b', grass: '#5f7f4c', dark: 0.45 }, // nightfall
  { t: 0.66, skyTop: '#0d1330', skyBot: '#1c2450', grass: '#3d5a38', dark: 0.85 }, // deep night
  { t: 0.82, skyTop: '#0a0f28', skyBot: '#1a2148', grass: '#3a5536', dark: 0.9 }, // late night
  { t: 0.94, skyTop: '#2a2a55', skyBot: '#7a5a7a', grass: '#4a6242', dark: 0.55 }, // pre-dawn
];

// ---- hunger and health ----
export const HUNGER_DRAIN_SECONDS = 260; // hunger 100 -> 0
export const FOOD = {
  berry: { hunger: 14, health: 2 },
  cooked: { hunger: 38, health: 12 },
  raw: { hunger: 6, health: 0 },
};
export const STARVE_DPS = 2.2; // health lost per second at 0 hunger
export const CAMPFIRE_HEAL = 1.6; // per second near a campfire
export const SHELTER_HEAL = 2.2; // per second inside a shelter
export const FULL_HEAL = 0.4; // per second while hunger above 70
export const LOW_HP_PULSE = 30; // red screen edge below this health

// ---- wolves ----
export const WOLF_BASE_COUNT = 2;
export const WOLF_MAX_COUNT = 5;
export const WOLF_HP = 34;
export const WOLF_HP_PER_DAY = 4;
export const WOLF_SPEED = 132;
export const WOLF_SPEED_PER_DAY = 6;
export const WOLF_SPEED_MAX_BONUS = 30;
export const WOLF_CHASE_RANGE = 460;
export const WOLF_BITE_RANGE = 40;
export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN_MS = 1100;
export const WOLF_MEAT = 2; // raw meat dropped on a kill

// ---- buildings ----
export const RECIPES = [
  { key: '1', kind: 'campfire', name: 'Api Unggun', cost: { wood: 5, stone: 3 }, light: 240, desc: 'Memasak daging (F), pulih di dekatnya.' },
  { key: '2', kind: 'shelter', name: 'Shelter', cost: { wood: 8, stone: 2 }, safe: 170, desc: 'Serigala tak masuk radius aman.' },
  { key: '3', kind: 'torch', name: 'Obor', cost: { wood: 2, stone: 0 }, light: 170, desc: 'Dipegang pemain; cahaya radius 170.' },
];
export const COOK_RANGE = 130; // cook raw meat this close to a campfire
export const CAMPFIRE_HEAL_RANGE = 240;
export const SHELTER_HEAL_RANGE = 170;

// ---- inventory ----
export const INV_SLOTS = [
  { key: 'wood', label: 'Kayu', icon: '🪵' },
  { key: 'stone', label: 'Batu', icon: '🪨' },
  { key: 'berry', label: 'Berry', icon: '🫐' },
  { key: 'raw', label: 'Daging Mentah', icon: '🍖' },
  { key: 'cooked', label: 'Daging Masak', icon: '🍗' },
];
