// creatures.js — the gloom wolves: they prowl at night, circle a lit fire,
// and bite a survivor caught out in the dark.

import { WORLD_W, WORLD_H, nearestStructure } from './world.js';

export function createWolfPack() {
  return [];
}

// A few wolves slip out of the treeline once night falls; more on later days.
export function spawnWolves(world, wolves, onEvent) {
  const want = Math.min(1 + Math.floor(world.day / 1), 4);
  const alive = wolves.filter((w) => !w.dead).length;
  if (alive >= want) return;
  const side = Math.floor(Math.random() * 4);
  let x, y;
  if (side === 0) { x = 120; y = 120 + Math.random() * (WORLD_H - 240); }
  else if (side === 1) { x = WORLD_W - 120; y = 120 + Math.random() * (WORLD_H - 240); }
  else if (side === 2) { x = 120 + Math.random() * (WORLD_W - 240); y = 120; }
  else { x = 120 + Math.random() * (WORLD_W - 240); y = WORLD_H - 120; }
  wolves.push({
    x, y, hp: 3, speed: 118 + Math.random() * 30 + world.day * 6,
    state: 'hunt', biteTimer: 0, phase: Math.random() * Math.PI * 2,
    circleDir: Math.random() < 0.5 ? 1 : -1, circleAngle: Math.random() * Math.PI * 2,
  });
  onEvent('wolf-spawn');
}

export function updateWolves(world, wolves, player, dt, onEvent) {
  const fire = nearestStructure(world, player.x, player.y, 'campfire', 200);
  const fireLit = fire && fire.lit;
  for (const w of wolves) {
    if (w.dead) continue;
    w.phase += dt * 6;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fireDist = fire ? Math.hypot(fire.x - w.x, fire.y - w.y) : Infinity;

    if (fireLit && fireDist < 210) {
      // A lit fire holds the pack at bay: wolves circle it, snarling.
      w.state = 'circle';
      w.circleAngle += dt * 0.9 * w.circleDir;
      const tx = fire.x + Math.cos(w.circleAngle) * 225;
      const ty = fire.y + Math.sin(w.circleAngle) * 225;
      w.x += (tx - w.x) * Math.min(1, dt * 1.4);
      w.y += (ty - w.y) * Math.min(1, dt * 1.4);
      continue;
    }

    w.state = 'hunt';
    if (dist > 46) {
      // Stalk: approach, with a slight weave so the run reads as a hunt.
      const weave = Math.sin(w.phase) * 0.35;
      const nx = dx / dist, ny = dy / dist;
      const px = -ny * weave, py = nx * weave;
      w.x += (nx + px) * w.speed * dt;
      w.y += (ny + py) * w.speed * dt;
    } else {
      // Close enough to bite, once a second.
      w.biteTimer -= dt;
      if (w.biteTimer <= 0) {
        w.biteTimer = 1.1;
        player.health = Math.max(0, player.health - 9);
        player.hurtFlash = 0.5;
        onEvent('bitten', { x: player.x, y: player.y });
      }
    }
    w.x = Math.max(30, Math.min(WORLD_W - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_H - 30, w.y));
  }
  // Clear the dead from the pack.
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].dead) wolves.splice(i, 1);
  }
}
