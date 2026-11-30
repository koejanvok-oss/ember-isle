// player.js — Wren, the shipwrecked survivor: movement, gathering, eating,
// warmth, and the inventory they carry.

import { WORLD_W, WORLD_H, NODE_KINDS, nearestNode, nearestStructure } from './world.js';

export const ITEMS = {
  wood:  { name: 'Wood',   icon: '🪵' },
  stone: { name: 'Stone',  icon: '🪨' },
  berry: { name: 'Berries', icon: '🫐' },
  fiber: { name: 'Fiber',  icon: '🌾' },
  meat:  { name: 'Raw Meat', icon: '🥩' },
  cooked:{ name: 'Cooked Meat', icon: '🍖' },
  axe:   { name: 'Axe',    icon: '🪓' },
  spear: { name: 'Spear',  icon: '🔱' },
  torch: { name: 'Torch',  icon: '🔦' },
};

export const GATHER_RANGE = 110;
export const ATTACK_RANGE = 120;

export function createPlayer() {
  return {
    x: WORLD_W / 2,
    y: WORLD_H - 300,
    vx: 0, vy: 0,
    speed: 215,
    facing: 1,               // 1 = right, -1 = left
    walkPhase: 0,
    moving: false,
    health: 100,
    hunger: 100,
    warmth: 100,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0 },
    tools: { axe: false, spear: false, torch: false },
    swing: 0,                // swing animation timer
    swingTarget: null,
    hurtFlash: 0,
    gathered: 0,             // lifetime count, for the end screen
    crafted: 0,
    wolvesDrivenOff: 0,
  };
}

export function movePlayer(player, keys, dt) {
  let dx = 0, dy = 0;
  if (keys['arrowleft'] || keys['a']) dx -= 1;
  if (keys['arrowright'] || keys['d']) dx += 1;
  if (keys['arrowup'] || keys['w']) dy -= 1;
  if (keys['arrowdown'] || keys['s']) dy += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len; dy /= len;
    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;
    player.facing = dx !== 0 ? Math.sign(dx) : player.facing;
    player.walkPhase += dt * 11;
  }
  player.x = Math.max(40, Math.min(WORLD_W - 40, player.x));
  player.y = Math.max(40, Math.min(WORLD_H - 40, player.y));
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

// Hunger, cold and starvation tick every second of play.
export function tickNeeds(player, world, dt, onEvent) {
  const night = world.time >= 0.62;
  player.hunger = Math.max(0, player.hunger - dt * 0.55);
  const nearFire = nearestStructure(world, player.x, player.y, 'campfire', 200);
  const nearShelter = nearestStructure(world, player.x, player.y, 'shelter', 130);
  const hasLight = player.tools.torch || (nearFire && nearFire.lit);
  if (night) {
    // Cold bites at night unless the player is warm: by a fire, in a
    // shelter, or carrying a torch. Warmth is the resource the fire buys.
    if (nearFire && nearFire.lit) player.warmth = Math.min(100, player.warmth + dt * 14);
    else if (nearShelter) player.warmth = Math.min(100, player.warmth + dt * 8);
    else if (player.tools.torch) player.warmth = Math.max(30, player.warmth - dt * 1.5);
    else player.warmth = Math.max(0, player.warmth - dt * 6);
    if (world.storm > 0 && !nearShelter) player.warmth = Math.max(0, player.warmth - dt * 3);
  } else {
    player.warmth = Math.min(100, player.warmth + dt * 10);
  }
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - dt * 2.5);
    onEvent('starving');
  }
  if (player.warmth <= 0) {
    player.health = Math.max(0, player.health - dt * 3);
    onEvent('freezing');
  }
  // A lit fire and a full belly slowly mend the survivor.
  if (nearFire && nearFire.lit && player.hunger > 40 && player.health < 100) {
    player.health = Math.min(100, player.health + dt * 1.5);
  }
  return { nearFire, nearShelter, hasLight };
}

// Swing at the nearest node in reach: chop, mine or pick it.
export function gatherSwing(player, world, onEvent) {
  if (player.swing > 0) return false;
  player.swing = 0.38;
  const node = nearestNode(world, player.x, player.y, GATHER_RANGE);
  if (!node) { onEvent('swing-miss'); return false; }
  const power = player.tools.axe && (node.kind === 'tree' || node.kind === 'rock') ? 2 : 1;
  node.hp -= power;
  player.swingTarget = node;
  onEvent(node.kind === 'tree' ? 'chop' : node.kind === 'rock' ? 'mine' : 'pick');
  if (node.hp <= 0) {
    const kind = NODE_KINDS[node.kind];
    player.inventory[kind.yield] += kind.amount;
    player.gathered += kind.amount;
    node.respawn = kind.respawn;
    onEvent('gathered', { item: kind.yield, amount: kind.amount, x: node.x, y: node.y });
    return true;
  }
  return false;
}

// Strike a wolf within reach with the spear (or bare hands, weakly).
export function attackSwing(player, wolves, onEvent) {
  if (player.swing > 0) return false;
  player.swing = 0.38;
  let best = null;
  let bestD = ATTACK_RANGE;
  for (const w of wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < bestD) { best = w; bestD = d; }
  }
  if (!best) { onEvent('swing-miss'); return false; }
  const damage = player.tools.spear ? 2 : 1;
  best.hp -= damage;
  best.x += (best.x - player.x) / (bestD || 1) * 26;
  best.y += (best.y - player.y) / (bestD || 1) * 26;
  onEvent('hit-wolf', { x: best.x, y: best.y });
  if (best.hp <= 0) {
    best.dead = true;
    player.inventory.meat += 1;
    player.wolvesDrivenOff += 1;
    onEvent('wolf-down', { x: best.x, y: best.y });
  }
  return true;
}

// Eat the best food on hand: cooked meat first, then berries.
export function eatFood(player, onEvent) {
  if (player.inventory.cooked > 0) {
    player.inventory.cooked -= 1;
    player.hunger = Math.min(100, player.hunger + 45);
    player.health = Math.min(100, player.health + 8);
    onEvent('eat', { food: 'cooked meat' });
    return true;
  }
  if (player.inventory.berry > 0) {
    player.inventory.berry -= 1;
    player.hunger = Math.min(100, player.hunger + 18);
    onEvent('eat', { food: 'berries' });
    return true;
  }
  onEvent('no-food');
  return false;
}

// Cook raw meat at a lit campfire: one resource (meat) becomes a better one.
export function cookAtFire(player, world, onEvent) {
  const fire = nearestStructure(world, player.x, player.y, 'campfire', 170);
  if (!fire || !fire.lit) { onEvent('no-fire'); return false; }
  if (player.inventory.meat <= 0) { onEvent('no-meat'); return false; }
  player.inventory.meat -= 1;
  player.inventory.cooked += 1;
  onEvent('cooked', { x: fire.x, y: fire.y });
  return true;
}

// Feed a log to a nearby campfire to keep its light — and its warmth — alive.
export function feedFire(player, world, onEvent) {
  const fire = nearestStructure(world, player.x, player.y, 'campfire', 170);
  if (!fire) { onEvent('no-fire'); return false; }
  if (player.inventory.wood <= 0) { onEvent('no-wood'); return false; }
  player.inventory.wood -= 1;
  fire.fuel = Math.min(100, fire.fuel + 35);
  fire.lit = true;
  onEvent('fed-fire', { x: fire.x, y: fire.y });
  return true;
}
