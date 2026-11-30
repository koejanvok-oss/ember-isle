// hud.js — the DOM heads-up display: vitals, inventory, crafting bar,
// toasts, and the title / end screens.

import { ITEMS } from './player.js';
import { RECIPES, canAfford, costText } from './crafting.js';
import { isNight } from './world.js';

let toastTimer = null;

export function buildHud(onCraft, onEat) {
  const inv = document.getElementById('inventory');
  inv.innerHTML = '';
  for (const [id, item] of Object.entries(ITEMS)) {
    if (id === 'axe' || id === 'spear' || id === 'torch') continue;
    const slot = document.createElement('div');
    slot.className = 'inv-slot';
    slot.id = `inv-${id}`;
    slot.innerHTML = `<span class="ico">${item.icon}</span><span class="cnt">0</span><br>${item.name}`;
    if (id === 'berry' || id === 'cooked') {
      slot.classList.add('usable');
      slot.title = 'Click to eat (Q)';
      slot.addEventListener('click', onEat);
    }
    inv.appendChild(slot);
  }
  // Tool slots show what Wren carries.
  for (const id of ['axe', 'spear', 'torch']) {
    const slot = document.createElement('div');
    slot.className = 'inv-slot';
    slot.id = `inv-${id}`;
    slot.innerHTML = `<span class="ico">${ITEMS[id].icon}</span><span class="cnt">–</span><br>${ITEMS[id].name}`;
    inv.appendChild(slot);
  }

  const bar = document.getElementById('craft-bar');
  bar.innerHTML = '';
  for (const recipe of RECIPES) {
    const el = document.createElement('div');
    el.className = 'recipe cant';
    el.id = `recipe-${recipe.id}`;
    el.innerHTML = `<b><span class="key">${recipe.key}</span>${recipe.icon} ${recipe.name}</b>` +
      `<span class="cost">${costText(recipe)}</span><br>${recipe.blurb}`;
    el.addEventListener('click', () => onCraft(recipe));
    bar.appendChild(el);
  }
}

export function updateHud(world, player) {
  document.getElementById('day-label').textContent = `Day ${world.day}`;
  const clock = document.getElementById('clock-face');
  if (isNight(world)) { clock.textContent = '🌙'; }
  else if (world.time < 0.08 || world.time > 0.55) { clock.textContent = '🌅'; }
  else { clock.textContent = '☀️'; }
  document.getElementById('weather-label').textContent =
    world.storm > 0 ? '⛈ Storm' : isNight(world) ? 'Night' : 'Clear';

  const setBar = (id, numId, value) => {
    document.getElementById(id).style.width = `${Math.max(0, Math.min(100, value))}%`;
    document.getElementById(numId).textContent = Math.round(value);
  };
  setBar('health-fill', 'health-num', player.health);
  setBar('hunger-fill', 'hunger-num', player.hunger);
  setBar('warmth-fill', 'warmth-num', player.warmth);

  for (const [id, n] of Object.entries(player.inventory)) {
    const slot = document.getElementById(`inv-${id}`);
    if (slot) slot.querySelector('.cnt').textContent = n;
  }
  for (const id of ['axe', 'spear', 'torch']) {
    const slot = document.getElementById(`inv-${id}`);
    if (!slot) continue;
    slot.querySelector('.cnt').textContent = player.tools[id] ? '✓' : '–';
    slot.classList.toggle('equip', !!player.tools[id]);
  }
  for (const recipe of RECIPES) {
    const el = document.getElementById(`recipe-${recipe.id}`);
    if (el) el.classList.toggle('cant', !canAfford(player, recipe));
  }
}

export function showToast(message, ms = 2600) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
}

export function showTitle() {
  document.getElementById('title-screen').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('end-screen').classList.add('hidden');
}

export function showGame() {
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('end-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
}

export function showEnd(won, world, player) {
  document.getElementById('hud').classList.add('hidden');
  const screen = document.getElementById('end-screen');
  screen.classList.remove('hidden');
  document.getElementById('end-title').textContent = won
    ? 'You survived Ember Isle!'
    : 'The island claims another…';
  document.getElementById('end-text').textContent = won
    ? 'Three dawns, three nights, and you are still standing. A rescue skiff spots your signal fire on the morning of Day 4 — Wren sails home.'
    : 'Wren’s strength gave out on Ember Isle. The wolves will tell the tale. Try again — gather by day, keep the fire fed, and never face the night unarmed.';
  document.getElementById('end-stats').textContent =
    `Days survived: ${world.day} · Gathered: ${player.gathered} · Crafted: ${player.crafted} · Wolves driven off: ${player.wolvesDrivenOff}`;
}
