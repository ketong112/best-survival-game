// Ember Isle — entities: the player, wolves, particles and floating
// numbers. Wolves chase the player, bite, circle a shelter's safe
// radius, and are banished at dawn.

import {
  WOLF_HP, WOLF_HP_PER_DAY, WOLF_SPEED, WOLF_SPEED_PER_DAY,
  WOLF_SPEED_MAX_BONUS, WOLF_CHASE_RANGE, WOLF_BITE_RANGE,
  WOLF_BITE_DAMAGE, WOLF_BITE_COOLDOWN_MS, WOLF_MEAT,
} from './config.js';
import { CENTER } from './world.js';

export function makePlayer() {
  return {
    x: CENTER.x, y: CENTER.y, r: 16,
    facing: 1, // 1 = right, -1 = left
    swing: 0, // 0 = idle, otherwise ms remaining of the swing
    swingAngle: 0,
    torch: false,
    walkPhase: 0,
    moving: false,
  };
}

export function makeWolf(x, y, day) {
  const hp = WOLF_HP + WOLF_HP_PER_DAY * Math.max(0, day - 1);
  const speed = WOLF_SPEED + Math.min(WOLF_SPEED_MAX_BONUS, WOLF_SPEED_PER_DAY * Math.max(0, day - 1));
  return {
    x, y, r: 15, hp, maxHp: hp, speed,
    biteAt: 0, flash: 0, phase: Math.random() * Math.PI * 2,
    orbitDir: Math.random() < 0.5 ? 1 : -1,
  };
}

// ---- particles ----
export function spawnParticles(list, x, y, color, n = 10, speed = 120) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    list.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      color, size: 2 + Math.random() * 3,
    });
  }
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
}

// ---- floating numbers ("+3 kayu", "-12") ----
// A pinned floater is staged by a screenshot preset: it never rises
// and never expires, so the shot keeps its damage number.
export function spawnFloater(list, x, y, text, color = '#ffffff') {
  list.push({ x, y, text, color, life: 1.1, maxLife: 1.1, pinned: false });
}

export function updateFloaters(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i];
    if (f.pinned) continue;
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) list.splice(i, 1);
  }
}

// ---- wolf behaviour ----
// dt seconds; nowMs is the game clock in ms. Returns events the main
// loop turns into toasts/sounds: [{ type: 'bite' }].
export function updateWolves(state, dt, nowMs) {
  const events = [];
  const { player, wolves, buildings } = state;
  for (let i = wolves.length - 1; i >= 0; i--) {
    const w = wolves[i];
    if (w.flash > 0) w.flash -= dt * 4;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;

    // A shelter's safe radius holds wolves at its edge: they circle
    // instead of closing in.
    let held = false;
    for (const b of buildings) {
      if (b.kind !== 'shelter') continue;
      const sd = Math.hypot(w.x - b.x, w.y - b.y);
      if (sd < 175) {
        held = true;
        const push = 175 - sd;
        const nx = (w.x - b.x) / (sd || 1);
        const ny = (w.y - b.y) / (sd || 1);
        w.x += nx * push;
        w.y += ny * push;
        // Strafe around the edge.
        w.x += -ny * w.orbitDir * w.speed * 0.45 * dt;
        w.y += nx * w.orbitDir * w.speed * 0.45 * dt;
        break;
      }
    }

    if (!held && dist < WOLF_CHASE_RANGE) {
      w.x += (dx / dist) * w.speed * dt;
      w.y += (dy / dist) * w.speed * dt;
    } else if (!held) {
      // Lurk: slow wander when the player is far away.
      w.phase += dt;
      w.x += Math.cos(w.phase * 0.7) * 22 * dt;
      w.y += Math.sin(w.phase * 0.9) * 22 * dt;
    }

    const d2 = Math.hypot(player.x - w.x, player.y - w.y);
    if (d2 < WOLF_BITE_RANGE && nowMs - w.biteAt > WOLF_BITE_COOLDOWN_MS) {
      w.biteAt = nowMs;
      events.push({ type: 'bite', wolf: w, damage: WOLF_BITE_DAMAGE });
    }
  }
  return events;
}

// Remove dead wolves, pay out meat, count the kill. Returns the
// wolves that died this frame.
export function collectDeadWolves(state) {
  const dead = [];
  for (let i = state.wolves.length - 1; i >= 0; i--) {
    if (state.wolves[i].hp <= 0) dead.push(state.wolves.splice(i, 1)[0]);
  }
  for (const w of dead) {
    state.inv.raw += WOLF_MEAT;
    state.stats.wolves += 1;
    spawnParticles(state.particles, w.x, w.y, '#c9c9d6', 14, 150);
    spawnFloater(state.floaters, w.x, w.y - 24, `+${WOLF_MEAT} daging mentah`, '#ffb3a0');
  }
  return dead;
}
