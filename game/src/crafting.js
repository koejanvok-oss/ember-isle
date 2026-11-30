// crafting.js — turning what the island gives into what keeps Wren alive:
// tools that gather faster, a fire that holds back the night, a shelter
// that keeps the rain off, and a torch for the dark between fires.

import { ITEMS } from './player.js';
import { addStructure, nearestStructure } from './world.js';

export const RECIPES = [
  { id: 'axe',     key: '1', name: 'Axe',     icon: '🪓', cost: { wood: 2, stone: 1 }, once: true,
    blurb: 'Chop & mine twice as fast' },
  { id: 'spear',   key: '2', name: 'Spear',   icon: '🔱', cost: { wood: 2, stone: 1 }, once: true,
    blurb: 'Fight the wolves back' },
  { id: 'campfire', key: '3', name: 'Campfire', icon: '🔥', cost: { wood: 3, stone: 2 }, once: false,
    blurb: 'Light, warmth, cooks meat' },
  { id: 'torch',   key: '4', name: 'Torch',   icon: '🔦', cost: { wood: 1, fiber: 1 }, once: true,
    blurb: 'Carry light at night' },
  { id: 'shelter', key: '5', name: 'Shelter', icon: '⛺', cost: { wood: 5, fiber: 3 }, once: false,
    blurb: 'Rest safe from rain & cold' },
  { id: 'cook',    key: '6', name: 'Cook Meat', icon: '🍖', cost: { meat: 1 }, once: false,
    blurb: 'At a lit fire: +45 hunger' },
];

export function canAfford(player, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((player.inventory[item] ?? 0) < n) return false;
  }
  if (recipe.once && player.tools[recipe.id]) return false;
  return true;
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([item, n]) => `${n} ${ITEMS[item].name}`)
    .join(' + ');
}

// Spend the cost and apply the recipe. Returns the built thing's id or null.
export function craft(player, world, recipe, onEvent) {
  if (!canAfford(player, recipe)) { onEvent('cannot-craft', { recipe }); return null; }
  if (recipe.id === 'cook') {
    // Cooking needs a lit fire close by — check before spending the meat.
    const fire = nearestStructure(world, player.x, player.y, 'campfire', 170);
    if (!fire || !fire.lit) { onEvent('no-fire'); return null; }
  }
  for (const [item, n] of Object.entries(recipe.cost)) {
    player.inventory[item] -= n;
  }
  player.crafted += 1;
  if (recipe.id === 'campfire' || recipe.id === 'shelter') {
    // Build it beside the survivor, toward where they face.
    const bx = player.x + player.facing * 70;
    const by = player.y + 40;
    const s = addStructure(world, recipe.id, bx, by);
    onEvent('built', { what: recipe.name, x: s.x, y: s.y });
    return recipe.id;
  }
  if (recipe.id === 'cook') {
    // Raw meat becomes a real meal at the fire.
    player.inventory.cooked += 1;
    onEvent('cooked', { x: player.x, y: player.y });
    return 'cook';
  }
  player.tools[recipe.id] = true;
  onEvent('crafted', { what: recipe.name });
  return recipe.id;
}
