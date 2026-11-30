# Ember Isle — a tiny survival game

[![make.fun · best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun · best survival game rank](https://make.fun/badge/best-survival-game-20261130-2200/ketong112/best-survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun · best survival game reward](https://make.fun/badge/best-survival-game-20261130-2200/ketong112/best-survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

You wake up on a small island with one axe. Chop trees, mine stone,
pick berries, cook meat on a campfire, build a shelter — and survive
the wolves that come out every night. How many days can you last?

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8123). No build step, no network, no install.

- **WASD / arrows** — move
- **Click / Space** — swing the axe (chop, mine, pick, fight)
- **E** — eat (cooked meat first, then berry, then raw meat)
- **F** — cook raw meat at a campfire
- **1 / 2 / 3** — choose campfire / shelter / torch, then click to place
- **C** — craft menu; **P** — pause; **M** — mute; **R** — try again

## The island

- A 150-second day: morning, midday, dusk, then a dark night with
  stars, a moon, fireflies — and wolves (2 + half the day number,
  up to 5). Dawn banishes whatever is left.
- Health and hunger, both out of 100. Hunger empties in about 260
  seconds; at zero hunger your health drains. A campfire heals you
  nearby, a shelter heals you faster and keeps wolves at its edge.
- Gather: trees fall in 3 hits for 3 wood, rocks in 3 hits for 3
  stone, berry bushes give 3 berries and regrow in 45 seconds,
  mushrooms give 1 berry.
- Craft: campfire (5 wood + 3 stone), shelter (8 wood + 2 stone),
  torch (2 wood, carried, lights the dark).
- All sound is synthesised WebAudio: chops, breaks, eating, howls
  at nightfall, dawn. No audio files.

## Files

- `game/src/config.js` — all tuning numbers and the eight sky colours
- `game/src/random.js` — the seeded generator (seed 20261130)
- `game/src/world.js` — island generation and nearest-harvestable search
- `game/src/input.js` — keyboard and mouse, with single-press detection
- `game/src/audio.js` — every WebAudio sound effect
- `game/src/entities.js` — player, wolves, particles, floating numbers
- `game/src/crafting.js` — costs, building, cooking, eating
- `game/src/render.js` — all drawing: world, night and lights, HUD, screens
- `game/src/shots.js` — the four screenshot scenes
- `game/src/main.js` — state, loop, day clock, hunger, combat, debug hook
- `main.ts` — hands the game in to make.fun (copies `game/` + `screenshots/`,
  writes `dossier.json`); `vendor/makefun-game.ts` — make.fun's library
- `screenshots/` — real renders of the game: day, night, craft, fight

## Entry

Built for [make.fun's "Make the best survival game" bounty](https://make.fun/c/best-survival-game-20261130-2200)
(`best-survival-game-20261130-2200`). Referral code: `dmgw15y1`.
