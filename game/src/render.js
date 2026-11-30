// Ember Isle — all drawing: the island, its creatures, the night and
// its lights, and every screen (HUD, craft menu, title, pause, loss).

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, SKY_STOPS, RECIPES, INV_SLOTS,
  LOW_HP_PULSE, CAMPFIRE_HEAL_RANGE,
} from './config.js';
import { CENTER, onIsland } from './world.js';

// ---- colour helpers ----
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

// Sky/grass/darkness at a day fraction (0..1, cyclic across the stops).
export function skyAt(dayT) {
  let i = 0;
  for (let s = 0; s < SKY_STOPS.length; s++) {
    if (SKY_STOPS[s].t <= dayT) i = s;
  }
  const a = SKY_STOPS[i];
  const b = SKY_STOPS[(i + 1) % SKY_STOPS.length];
  let span = b.t - a.t;
  if (span <= 0) span += 1;
  let t = (dayT - a.t) / span;
  if (t < 0) t += 1;
  if (t > 1) t = 1;
  return {
    skyTop: mix(a.skyTop, b.skyTop, t),
    skyBot: mix(a.skyBot, b.skyBot, t),
    grass: mix(a.grass, b.grass, t),
    dark: a.dark + (b.dark - a.dark) * t,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- world ----
function drawGround(ctx, state, sky) {
  const cam = state.cam;
  // Water everywhere, then the island.
  ctx.fillStyle = '#2b6ea8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#3f8fc4';
  for (let i = 0; i < 24; i++) {
    const wx = ((i * 173 + state.time * 12) % (WORLD_W + 200)) - 100;
    const wy = 120 + i * 79;
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.fillRect(sx, sy, 46, 3);
  }
  // Sand rim, then grass.
  ctx.fillStyle = '#e0c98f';
  ctx.beginPath();
  ctx.ellipse(CENTER.x - cam.x, CENTER.y - cam.y, WORLD_W / 2, WORLD_H / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sky.grass;
  ctx.beginPath();
  ctx.ellipse(CENTER.x - cam.x, CENTER.y - cam.y, WORLD_W / 2 - 46, WORLD_H / 2 - 46, 0, 0, Math.PI * 2);
  ctx.fill();
  // Central clearing.
  ctx.fillStyle = 'rgba(255, 244, 200, 0.35)';
  ctx.beginPath();
  ctx.arc(CENTER.x - cam.x, CENTER.y - cam.y, 190, 0, Math.PI * 2);
  ctx.fill();
  // Pond.
  const pond = state.world.pond;
  ctx.fillStyle = '#4aa3d8';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6fc0e8';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass tufts and flowers.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.5;
  for (const g of state.world.grass) {
    const sx = g.x - cam.x;
    const sy = g.y - cam.y;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy);
    ctx.lineTo(sx - 4, sy - g.h);
    ctx.moveTo(sx + 3, sy);
    ctx.lineTo(sx + 4, sy - g.h);
    ctx.stroke();
  }
  for (const f of state.world.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < -6 || sx > VIEW_W + 6 || sy < -6 || sy > VIEW_H + 6) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, t, cam, time) {
  const sx = t.x - cam.x;
  const sy = t.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -90 || sy > VIEW_H + 60) return;
  const sway = Math.sin(time * 0.9 + t.sway) * 2;
  const s = t.size;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(sx - 4 * s, sy - 14 * s, 8 * s, 16 * s);
  if (t.type === 'pine') {
    ctx.fillStyle = '#2e6b34';
    for (let layer = 0; layer < 3; layer++) {
      const w = (34 - layer * 9) * s;
      const yTop = sy - 16 * s - layer * 18 * s;
      ctx.beginPath();
      ctx.moveTo(sx + sway * (layer + 1) * 0.4 - w / 2, yTop);
      ctx.lineTo(sx + sway * (layer + 1) * 0.4, yTop - 26 * s);
      ctx.lineTo(sx + sway * (layer + 1) * 0.4 + w / 2, yTop);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath();
    ctx.arc(sx + sway, sy - 34 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f9a44';
    ctx.beginPath();
    ctx.arc(sx + sway - 12 * s, sy - 24 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(sx + sway + 12 * s, sy - 26 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Damage mark: a white slash while the tree still stands wounded.
  if (t.hits > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - 10 * s, sy - 8 * s);
    ctx.lineTo(sx + 8 * s, sy - 26 * s);
    ctx.stroke();
  }
}

function drawRock(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
  ctx.fillStyle = '#8d8d99';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 20 * r.size, 14 * r.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9a9b5';
  ctx.beginPath();
  ctx.ellipse(sx - 5, sy - 4, 11 * r.size, 7 * r.size, 0, 0, Math.PI * 2);
  ctx.fill();
  if (r.hits > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 2);
    ctx.lineTo(sx + 6, sy - 10);
    ctx.stroke();
  }
}

function drawBush(ctx, b, cam, time) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) return;
  ctx.fillStyle = '#2f6b2f';
  ctx.beginPath();
  ctx.arc(sx, sy, 16, 0, Math.PI * 2);
  ctx.arc(sx - 11, sy + 4, 10, 0, Math.PI * 2);
  ctx.arc(sx + 11, sy + 4, 10, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    for (let i = 0; i < b.berries; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      ctx.fillStyle = '#c65df0';
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 9, sy + Math.sin(a) * 6 - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMushroom(ctx, m, cam) {
  const sx = m.x - cam.x;
  const sy = m.y - cam.y;
  if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) return;
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(sx - 2, sy - 4, 4, 8);
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath();
  ctx.arc(sx, sy - 4, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx - 3, sy - 8, 1.8, 0, Math.PI * 2);
  ctx.arc(sx + 3, sy - 6, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuilding(ctx, b, cam, time) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#8d8d99';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 2);
    ctx.lineTo(sx + 12, sy - 2);
    ctx.moveTo(sx - 12, sy - 2);
    ctx.lineTo(sx + 12, sy + 2);
    ctx.stroke();
    const flick = Math.sin(time * 9 + b.x) * 3 + Math.sin(time * 13) * 2;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy);
    ctx.quadraticCurveTo(sx - 6, sy - 22 - flick, sx, sy - 30 - flick);
    ctx.quadraticCurveTo(sx + 6, sy - 22 - flick, sx + 9, sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy);
    ctx.quadraticCurveTo(sx - 3, sy - 12 - flick * 0.5, sx, sy - 17 - flick * 0.5);
    ctx.quadraticCurveTo(sx + 3, sy - 12 - flick * 0.5, sx + 5, sy);
    ctx.closePath();
    ctx.fill();
  } else if (b.kind === 'shelter') {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.moveTo(sx - 42, sy + 12);
    ctx.lineTo(sx, sy - 44);
    ctx.lineTo(sx + 42, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3d22';
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy + 12);
    ctx.lineTo(sx, sy - 20);
    ctx.lineTo(sx + 16, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a2f1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 44);
    ctx.lineTo(sx, sy + 12);
    ctx.stroke();
    // Safe-radius ring, faint.
    ctx.strokeStyle = 'rgba(120, 220, 130, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(sx, sy, 170, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWolf(ctx, w, cam, time, dark) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  const bob = Math.sin(time * 7 + w.phase) * 1.5;
  const flash = w.flash > 0;
  ctx.fillStyle = flash ? '#ffffff' : '#6f6f7d';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, tail.
  ctx.beginPath();
  ctx.arc(sx + 20, sy - 4 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + 14, sy - 12 + bob);
  ctx.lineTo(sx + 17, sy - 21 + bob);
  ctx.lineTo(sx + 21, sy - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = flash ? '#ffffff' : '#6f6f7d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy + bob);
  ctx.quadraticCurveTo(sx - 32, sy - 6 + bob, sx - 28, sy - 14 + bob);
  ctx.stroke();
  // Glowing eyes.
  ctx.fillStyle = dark > 0.4 ? '#ffe14d' : '#ff5a3c';
  ctx.beginPath();
  ctx.arc(sx + 23, sy - 7 + bob, 2.2, 0, Math.PI * 2);
  ctx.arc(sx + 16, sy - 7 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health bar when hurt.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 18, sy - 30 + bob, 36, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(sx - 18, sy - 30 + bob, 36 * (w.hp / w.maxHp), 5);
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const cam = state.cam;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(state.time * 2) * 0.8;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body and head.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.arc(sx, sy + 2 + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(sx, sy - 12 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(sx, sy - 15 + bob * 0.4, 9, Math.PI, 0);
  ctx.fill();
  // Axe: held out, sweeping while swinging.
  const swingT = p.swing > 0 ? 1 - p.swing / 320 : 0;
  const ang = p.swing > 0 ? p.swingAngle - 1.1 + swingT * 2.2 : p.facing * 0.5;
  const hx = sx + Math.cos(ang) * 20;
  const hy = sy + Math.sin(ang) * 20;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c9c9d6';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(ang) * 6, hy + Math.sin(ang) * 6, 7, 0, Math.PI * 2);
  ctx.fill();
  // Torch flame in the other hand.
  if (p.torch) {
    const tx = sx - p.facing * 16;
    const ty = sy - 2;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty);
    ctx.quadraticCurveTo(tx - 3, ty - 14, tx, ty - 18);
    ctx.quadraticCurveTo(tx + 3, ty - 14, tx + 5, ty);
    ctx.closePath();
    ctx.fill();
  }
  // Swing arc while the axe is moving.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 52, p.swingAngle - 1.1, p.swingAngle - 1.1 + swingT * 2.2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  const cam = state.cam;
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

// ---- night, rain, clouds ----
function drawNight(ctx, state, sky) {
  const dark = sky.dark;
  if (dark <= 0.02) return;
  ctx.fillStyle = `rgba(6, 10, 34, ${dark * 0.6})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Warm light pools, drawn additively.
  ctx.globalCompositeOperation = 'lighter';
  const lights = [];
  for (const b of state.buildings) {
    if (b.kind === 'campfire') lights.push({ x: b.x - state.cam.x, y: b.y - state.cam.y, r: 240, c: '255,157,46' });
  }
  if (state.player.torch) {
    lights.push({ x: state.player.x - state.cam.x, y: state.player.y - state.cam.y, r: 170, c: '255,190,90' });
  }
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(${l.c},${0.34 * dark})`);
    g.addColorStop(1, `rgba(${l.c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Stars and moon shine through the dark.
  if (dark > 0.3) {
    for (const s of state.world.stars) {
      const a = (0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.4 + s.phase))) * dark;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.95 * dark;
    const mx = VIEW_W - 150;
    const my = 90;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,200,180,0.7)';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
    ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Fireflies near the player.
    for (const f of state.fireflies) {
      const a = (0.4 + 0.6 * Math.abs(Math.sin(state.time * 2 + f.phase))) * dark;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#d8ff7a';
      ctx.beginPath();
      ctx.arc(f.x - state.cam.x, f.y - state.cam.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawRain(ctx, state) {
  if (!state.rain.on) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 97 + state.time * 320) % (VIEW_W + 40) - 20;
    const y = (i * 53 + state.time * 520) % (VIEW_H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 16);
  }
  ctx.stroke();
}

function drawClouds(ctx, state, sky) {
  if (sky.dark > 0.5) return;
  ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - sky.dark)})`;
  for (const c of state.clouds) {
    const sx = c.x - state.cam.x * 0.4;
    const sy = c.y - state.cam.y * 0.4;
    if (sx < -160 || sx > VIEW_W + 160 || sy < -60 || sy > VIEW_H + 60) continue;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 70 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + 40 * c.s, sy + 6, 46 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----
function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h - 4);
}

function drawHud(ctx, state) {
  const isNight = state.dayT >= 0.58;
  // Top-left: health, hunger, day, sun/moon arc.
  bar(ctx, 16, 16, 230, 20, state.hp / 100, '#e5484d', `❤ ${Math.round(state.hp)}`);
  bar(ctx, 16, 42, 230, 20, state.hunger / 100, '#f08c1e', `🍖 ${Math.round(state.hunger)}`);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Hari ${state.day} • ${isNight ? 'Malam' : 'Siang'}`, 16, 84);
  // Sun/moon arc.
  const cx = 130;
  const cy = 128;
  const r = 42;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.stroke();
  const frac = isNight ? (state.dayT - 0.58) / 0.42 : state.dayT / 0.58;
  const ang = Math.PI * (1 - Math.min(1, Math.max(0, frac)));
  const ox = cx + Math.cos(ang) * r;
  const oy = cy - Math.sin(ang) * r;
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isNight ? '🌙' : '☀️', ox, oy + 8);
  // Top-right: score counts.
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`🐺 ${state.stats.wolves}    🌲 ${state.stats.trees}`, VIEW_W - 16, 30);
  // Bottom-centre inventory.
  const slotW = 84;
  const slotH = 68;
  const totalW = INV_SLOTS.length * slotW + (INV_SLOTS.length - 1) * 8;
  let x = (VIEW_W - totalW) / 2;
  const y = VIEW_H - slotH - 34;
  for (const slot of INV_SLOTS) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, slotW, slotH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, slotW, slotH, 8);
    ctx.stroke();
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.icon, x + slotW / 2, y + 26);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(state.inv[slot.key]), x + slotW / 2, y + 46);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(slot.label, x + slotW / 2, y + 62);
    x += slotW + 8;
  }
  // Hints row.
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WASD gerak • Klik / Spasi kapak • E makan • F masak • C craft • P jeda • M bisu', VIEW_W / 2, VIEW_H - 12);
  // Placement preview while a building is selected.
  if (state.selected === 1 || state.selected === 2) {
    const recipe = RECIPES[state.selected - 1];
    const mx = state.input.mouse.wx;
    const my = state.input.mouse.wy;
    const ok = onIsland(mx, my) && state.inv.wood >= recipe.cost.wood && state.inv.stone >= recipe.cost.stone;
    ctx.strokeStyle = ok ? 'rgba(120,255,140,0.9)' : 'rgba(255,90,90,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx - state.cam.x, my - state.cam.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(`${recipe.name} (${recipe.cost.wood}🪵 ${recipe.cost.stone}🪨)`, mx - state.cam.x, my - state.cam.y - 34);
  }
  // Toasts: below the craft panel when it is open, else near the top.
  const toastY = state.craftOpen ? VIEW_H - 120 : 150;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    const a = Math.min(1, t.life / 0.5);
    ctx.globalAlpha = a;
    const w = ctx.measureText(t.text).width + 28;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    roundRect(ctx, (VIEW_W - w) / 2, toastY + i * 30, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.text, VIEW_W / 2, toastY + i * 30 + 17);
  });
  ctx.globalAlpha = 1;
  // Low-health red pulse on the screen edge.
  if (state.hp < LOW_HP_PULSE && state.mode === 'playing') {
    const a = 0.25 + 0.2 * Math.sin(state.time * 5);
    ctx.strokeStyle = `rgba(229, 72, 77, ${a})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, VIEW_W - 14, VIEW_H - 14);
  }
}

function drawCraftMenu(ctx, state) {
  if (!state.craftOpen) return;
  const w = 480;
  const h = 300;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 20;
  ctx.fillStyle = 'rgba(10, 14, 26, 0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨 Crafting  (C untuk tutup)', VIEW_W / 2, y + 32);
  let ry = y + 56;
  RECIPES.forEach((r, i) => {
    const sel = state.selected === i + 1;
    ctx.fillStyle = sel ? 'rgba(120, 200, 255, 0.25)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 16, ry, w - 32, 62, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${r.key}]  ${r.name}`, x + 30, ry + 24);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(`🪵 ${r.cost.wood}   🪨 ${r.cost.stone}`, x + 30, ry + 46);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(r.desc, x + 170, ry + 46);
    ry += 72;
  });
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('Tekan 1 / 2 / 3 untuk memilih, lalu klik di pulau untuk menaruhnya.', VIEW_W / 2, y + h - 16);
}

// ---- screens ----
function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(6, 10, 24, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, state) {
  overlay(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER ISLE', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Bertahanlah di pulau kecil ini — tebang, kumpulkan, bangun, lawan serigala.', VIEW_W / 2, 232);
  const lines = [
    '🌲  Tebang pohon dan tambang batu dengan kapakmu (Klik / Spasi)',
    '🔥  Bangun api unggun, shelter, dan obor — malam membawa serigala',
    '🍖  Makan berry dan daging masak agar tidak kelaparan (E makan, F memasak)',
    '🌙  Setiap hari lebih sulit. Berapa lama kamu bisa bertahan?',
  ];
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 300 + i * 34));
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(state.time * 3) > 0 ? '#ffffff' : '#ffd94d';
  ctx.fillText('Klik atau tekan Enter untuk bermain', VIEW_W / 2, 480);
}

function drawPaused(ctx, state) {
  overlay(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('⏸ Jeda', VIEW_W / 2, 320);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Tekan P untuk melanjutkan', VIEW_W / 2, 364);
}

function drawGameOver(ctx, state) {
  overlay(ctx, 0.78);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('Kamu tidak selamat…', VIEW_W / 2, 260);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Bertahan ${state.day} hari  •  ${state.stats.wolves} serigala dikalahkan  •  ${state.stats.trees} pohon ditebang`, VIEW_W / 2, 316);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(state.time * 3) > 0 ? '#ffffff' : '#ffd94d';
  ctx.fillText('Tekan R untuk mencoba lagi', VIEW_W / 2, 380);
}

// ---- main draw ----
export function draw(ctx, state) {
  const sky = skyAt(state.dayT);
  drawGround(ctx, state, sky);
  // World objects, roughly sorted by depth.
  const cam = state.cam;
  for (const b of state.world.bushes) drawBush(ctx, b, cam, state.time);
  for (const m of state.world.mushrooms) drawMushroom(ctx, m, cam);
  for (const r of state.world.rocks) drawRock(ctx, r, cam);
  for (const b of state.buildings) drawBuilding(ctx, b, cam, state.time);
  const drawables = [];
  for (const t of state.world.trees) if (!t.fallen) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, state.time) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, state.time, sky.dark) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, state);
  drawClouds(ctx, state, sky);
  drawNight(ctx, state, sky);
  drawRain(ctx, state);
  if (state.mode !== 'title') drawHud(ctx, state);
  drawCraftMenu(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx, state);
  if (state.mode === 'over') drawGameOver(ctx, state);
}
