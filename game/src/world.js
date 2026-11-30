// world.js — Ember Isle itself: seeded terrain, resource nodes, the day/night
// clock, weather, and the things the player builds (campfire, shelter).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const DAY_SECONDS = 120;   // one full day
export const NIGHT_START = 0.62;  // fraction of the day when night falls

// Node kinds: what can be gathered, and what each hit yields.
export const NODE_KINDS = {
  tree:  { hp: 3, yield: 'wood',  amount: 2, respawn: 90 },
  rock:  { hp: 3, yield: 'stone', amount: 2, respawn: 120 },
  bush:  { hp: 1, yield: 'berry', amount: 3, respawn: 60 },
  fiber: { hp: 1, yield: 'fiber', amount: 2, respawn: 45 },
};

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const nodes = [];
  const margin = 140;

  function scatter(kind, count) {
    for (let i = 0; i < count; i++) {
      const x = margin + rand() * (WORLD_W - margin * 2);
      const y = margin + rand() * (WORLD_H - margin * 2);
      // Keep the landing beach clear so the player starts in open sand.
      if (Math.hypot(x - WORLD_W / 2, y - WORLD_H + 260) < 220) { i--; continue; }
      nodes.push({ id: nodes.length, kind, x, y, hp: NODE_KINDS[kind].hp, maxHp: NODE_KINDS[kind].hp, respawn: 0, sway: rand() * Math.PI * 2 });
    }
  }
  scatter('tree', 46);
  scatter('rock', 26);
  scatter('bush', 22);
  scatter('fiber', 30);

  // Decorative pebbles and flowers that never deplete.
  const decor = [];
  for (let i = 0; i < 160; i++) {
    decor.push({
      x: margin + rand() * (WORLD_W - margin * 2),
      y: margin + rand() * (WORLD_H - margin * 2),
      kind: rand() < 0.5 ? 'flower' : 'pebble',
      hue: rand(),
    });
  }

  return {
    seed,
    nodes,
    decor,
    structures: [],          // { type: 'campfire' | 'shelter', x, y, fuel }
    day: 1,
    time: 0.12,              // fraction of the current day (0 = dawn)
    storm: 0,                // 0 = clear, >0 = storm strength 0..1
    stormTimer: 45 + rand() * 60,
    rain: [],                // raindrop particles {x, y, speed}
    elapsed: 0,
  };
}

// Advance the clock, weather and node regrowth by dt seconds.
export function updateWorld(world, dt) {
  world.elapsed += dt;
  world.time += dt / DAY_SECONDS;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
  }
  // Storms roll in and out on their own timer.
  world.stormTimer -= dt;
  if (world.stormTimer <= 0) {
    world.storm = world.storm > 0 ? 0 : 0.55 + Math.random() * 0.45;
    world.stormTimer = world.storm > 0 ? 25 + Math.random() * 25 : 50 + Math.random() * 70;
  }
  // A storm drowns an unfed fire faster and chills the air.
  for (const s of world.structures) {
    if (s.type === 'campfire') {
      s.fuel -= dt * (world.storm > 0 ? 1.6 : 1.0);
      if (s.fuel <= 0) { s.fuel = 0; s.lit = false; }
    }
  }
  // Nodes grow back after their respawn delay.
  for (const n of world.nodes) {
    if (n.hp <= 0) {
      n.respawn -= dt;
      if (n.respawn <= 0) { n.hp = n.maxHp; }
    }
  }
  // Rain particles drift with the wind.
  if (world.storm > 0) {
    for (let i = 0; i < 3; i++) {
      world.rain.push({ x: Math.random() * WORLD_W, y: -10, speed: 520 + Math.random() * 260 });
    }
  }
  for (const drop of world.rain) { drop.y += drop.speed * dt; drop.x -= drop.speed * 0.35 * dt; }
  world.rain = world.rain.filter((d) => d.y < WORLD_H + 10);
  if (world.rain.length > 400) world.rain.length = 400;
}

export function isNight(world) {
  return world.time >= NIGHT_START;
}

// 0 = noon brightness, 1 = deepest night.
export function darkness(world) {
  if (!isNight(world)) {
    // Dawn and dusk are golden, midday is bright.
    const t = world.time / NIGHT_START;
    return 0.08 + 0.12 * Math.abs(t - 0.5) * 2;
  }
  const t = (world.time - NIGHT_START) / (1 - NIGHT_START);
  return 0.55 + 0.35 * Math.sin(Math.min(t, 1) * Math.PI);
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export function nearestStructure(world, x, y, type, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (type && s.type !== type) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// A campfire's warm light radius, in world pixels.
export function fireLightRadius(structure) {
  return structure && structure.lit ? 190 : 0;
}

export function addStructure(world, type, x, y) {
  const s = { type, x, y, fuel: type === 'campfire' ? 100 : 0, lit: type === 'campfire' };
  world.structures.push(s);
  return s;
}
