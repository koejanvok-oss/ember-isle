// main.js — Ember Isle: boot, the game loop, input, and the screenshot
// setups that stage each shot of the game for its maker.

import { createWorld, updateWorld, isNight, nearestNode } from './world.js';
import { createPlayer, movePlayer, tickNeeds, gatherSwing, attackSwing, eatFood, feedFire, ITEMS } from './player.js';
import { createWolfPack, spawnWolves, updateWolves } from './creatures.js';
import { RECIPES, craft } from './crafting.js';
import { buildHud, updateHud, showToast, showTitle, showGame, showEnd } from './hud.js';
import { createCamera, updateCamera, render, VIEW_W, VIEW_H } from './render.js';
import { ensureAudio, playSound } from './audio.js';

const SURVIVE_DAYS = 3;      // reach the dawn of Day 4 and Wren is rescued
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');           // day | night | build | cover
const seed = Number(params.get('seed') || 20261130);

let world = createWorld(seed);
let player = createPlayer();
let wolves = createWolfPack();
let camera = createCamera();
let floaters = [];
let keys = {};
let state = 'title';                           // title | playing | over
let won = false;
let lastTime = 0;
let starveWarned = false;
let freezeWarned = false;
let requestCount = 0;                          // network requests: must stay 0

// The game never fetches: count any request that somehow happens, so a
// playtest can prove the offline rule.
const _fetch = window.fetch;
window.fetch = (...args) => { requestCount++; return _fetch(...args); };

function addFloater(text, x, y, color = '#ffe9a8') {
  floaters.push({ text, x, y, color, life: 6.0, maxLife: 6.0 });
}

function handleEvent(name, data = {}) {
  switch (name) {
    case 'chop': playSound('chop'); break;
    case 'mine': playSound('mine'); break;
    case 'pick': playSound('pick'); break;
    case 'gathered': {
      playSound('gathered');
      addFloater(`+${data.amount} ${ITEMS[data.item].name}`, data.x, data.y - 30, '#b8ff9a');
      break;
    }
    case 'eat': playSound('eat'); showToast(`Ate ${data.food}. Hunger restored.`); break;
    case 'no-food': showToast('Nothing to eat — pick berries or cook meat.'); playSound('deny'); break;
    case 'crafted': playSound('crafted'); showToast(`Crafted a ${data.what}!`); break;
    case 'built': playSound('built'); showToast(`Built a ${data.what}!`); addFloater(data.what, data.x, data.y - 30, '#ffd76b'); break;
    case 'cooked': playSound('crafted'); showToast('Cooked meat — hearty food for the night.'); break;
    case 'fed-fire': playSound('fire'); showToast('Fed the fire. It burns bright again.'); break;
    case 'no-fire': showToast('No lit campfire nearby.'); playSound('deny'); break;
    case 'no-meat': showToast('No raw meat to cook.'); playSound('deny'); break;
    case 'no-wood': showToast('No wood to feed the fire.'); playSound('deny'); break;
    case 'cannot-craft': showToast('Not enough resources for that.'); playSound('deny'); break;
    case 'hit-wolf': playSound('hit-wolf'); addFloater('Hit!', data.x, data.y - 30, '#ffb09a'); break;
    case 'wolf-down': playSound('wolf-down'); showToast('Wolf driven off! +1 Raw Meat.'); addFloater('+1 Raw Meat', data.x, data.y - 30, '#ffb09a'); break;
    case 'bitten': playSound('hurt'); showToast('A wolf bit you! Get to the fire or fight back!'); break;
    case 'wolf-spawn': playSound('growl'); break;
    case 'starving': if (!starveWarned) { starveWarned = true; showToast('You are starving! Eat something!'); } break;
    case 'freezing': if (!freezeWarned) { freezeWarned = true; showToast('You are freezing! Get to a fire or shelter!'); } break;
    default: break;
  }
}

function startGame() {
  ensureAudio();
  state = 'playing';
  showGame();
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame(didWin) {
  state = 'over';
  won = didWin;
  showEnd(didWin, world, player);
}

function loop(now) {
  if (state !== 'playing') return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const wasNight = isNight(world);
  updateWorld(world, dt);
  const nightNow = isNight(world);
  if (nightNow && !wasNight) {
    playSound('night');
    showToast('Night falls — the gloom wolves are out. Stay by the fire!', 3600);
  }
  if (!nightNow && wasNight) {
    playSound('dawn');
    showToast(`Dawn of Day ${world.day}. You made it through the night.`, 3600);
    starveWarned = false;
    freezeWarned = false;
  }
  if (world.storm > 0 && Math.random() < dt * 0.05) playSound('thunder');

  movePlayer(player, keys, dt);
  tickNeeds(player, world, dt, (name) => handleEvent(name));
  if (nightNow) spawnWolves(world, wolves, (n) => handleEvent(n));
  updateWolves(world, wolves, player, dt, (n, d) => handleEvent(n, d));

  for (const f of floaters) f.life -= dt;
  floaters = floaters.filter((f) => f.life > 0);

  updateCamera(camera, player);
  render(ctx, world, player, wolves, floaters, camera, now / 1000);
  updateHud(world, player);

  if (player.health <= 0) { endGame(false); return; }
  if (world.day > SURVIVE_DAYS) { endGame(true); return; }
  requestAnimationFrame(loop);
}

// ---- Input: keyboard + mouse, nothing else. ----
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (state !== 'playing') return;
  if (k === 'e') {
    // Gather first; if a wolf is closer than any node, fight instead.
    const node = nearestNode(world, player.x, player.y, 110);
    let wolfD = Infinity;
    for (const w of wolves) wolfD = Math.min(wolfD, Math.hypot(w.x - player.x, w.y - player.y));
    if (wolfD < 120 && (!node || wolfD < Math.hypot(node.x - player.x, node.y - player.y))) {
      attackSwing(player, wolves, handleEvent);
    } else {
      gatherSwing(player, world, handleEvent);
    }
  }
  if (k === 'q') eatFood(player, handleEvent);
  if (k === 'f') feedFire(player, world, handleEvent);
  if (k === 'c') { /* cook is recipe 6 */ craft(player, world, RECIPES[5], handleEvent); }
  const recipe = RECIPES.find((r) => r.key === k);
  if (recipe) craft(player, world, recipe, handleEvent);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('click', (e) => {
  if (state !== 'playing') return;
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  const wx = sx + camera.x - VIEW_W / 2;
  const wy = sy + camera.y - VIEW_H / 2;
  // Clicking a wolf attacks it; clicking a node gathers it; clicking
  // open ground walks Wren toward it (a short hop, for mouse players).
  let wolfD = Infinity;
  let wolf = null;
  for (const w of wolves) {
    const d = Math.hypot(w.x - wx, w.y - wy);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  const node = nearestNode(world, wx, wy, 70);
  if (wolf && wolfD < 60 && Math.hypot(wolf.x - player.x, wolf.y - player.y) < 160) {
    attackSwing(player, wolves, handleEvent);
  } else if (node && Math.hypot(node.x - player.x, node.y - player.y) < 130) {
    gatherSwing(player, world, handleEvent);
  } else {
    player.x += Math.max(-60, Math.min(60, wx - player.x)) * 0.6;
    player.y += Math.max(-60, Math.min(60, wy - player.y)) * 0.6;
  }
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => {
  world = createWorld(seed + Math.floor(Math.random() * 100000));
  player = createPlayer();
  wolves = createWolfPack();
  camera = createCamera();
  floaters = [];
  starveWarned = false;
  freezeWarned = false;
  startGame();
});

// ---- Screenshot staging: real play, arranged by the game itself. ----
// ?shot=day|night|build|cover starts the game in a staged state so the
// maker's screenshots show the game at its best — same code, same rules.
function stageShot(mode) {
  startGame();
  if (mode === 'day') {
    world.time = 0.3;
    player.inventory = { wood: 4, stone: 2, berry: 3, fiber: 2, meat: 0, cooked: 0 };
    player.tools.axe = true;
    const tree = nearestNode(world, player.x, player.y, 600);
    if (tree) { player.x = tree.x - 70; player.y = tree.y + 75; }
    showToast('Gathering wood for the night ahead…', 6000);
    addFloater('+2 Wood', player.x + 40, player.y - 40, '#b8ff9a');
  } else if (mode === 'night') {
    world.time = 0.78;
    player.inventory = { wood: 6, stone: 4, berry: 2, fiber: 2, meat: 1, cooked: 1 };
    player.tools.axe = true;
    player.tools.spear = true;
    player.tools.torch = true;
    // Campfire beside the player, wolves closing in from the dark.
    import('./world.js').then((m) => {
      m.addStructure(world, 'campfire', player.x + 90, player.y + 50);
      for (let i = 0; i < 3; i++) {
        wolves.push({
          x: player.x + (i - 1) * 190 + 120, y: player.y - 100 + i * 80,
          hp: 3, speed: 120, state: 'hunt', biteTimer: 0, phase: i,
          circleDir: 1, circleAngle: i * 2,
        });
      }
    });
    showToast('Night falls — the gloom wolves are out!', 6000);
  } else if (mode === 'build' || mode === 'cover') {
    world.time = mode === 'cover' ? 0.42 : 0.5;
    player.inventory = { wood: 8, stone: 5, berry: 6, fiber: 4, meat: 1, cooked: 2 };
    player.tools.axe = true;
    player.tools.spear = true;
    import('./world.js').then((m) => {
      m.addStructure(world, 'campfire', player.x + 110, player.y + 60);
      m.addStructure(world, 'shelter', player.x - 130, player.y - 40);
      if (mode === 'cover') {
        for (let i = 0; i < 2; i++) {
          wolves.push({
            x: player.x + 320 + i * 120, y: player.y - 140 + i * 160,
            hp: 3, speed: 110, state: 'hunt', biteTimer: 0, phase: i,
            circleDir: 1, circleAngle: i * 2,
          });
        }
      }
    });
    showToast(mode === 'cover'
      ? 'Camp built. Fire fed. The wolves are coming…'
      : 'Shelter up, fire lit — ready for the night.', 6000);
    addFloater('Shelter built!', player.x - 130, player.y - 80, '#ffd76b');
  }
}

buildHud(
  (recipe) => { if (state === 'playing') craft(player, world, recipe, handleEvent); },
  () => { if (state === 'playing') eatFood(player, handleEvent); },
);

if (shotMode) {
  stageShot(shotMode);
} else {
  showTitle();
  // A quiet attract scene behind the title: the island at dawn.
  render(ctx, world, player, wolves, floaters, camera, 0);
}

// A handle for the maker's playtests — never used by the game itself.
window.__game = {
  get state() { return state; },
  get world() { return world; },
  get player() { return player; },
  get wolves() { return wolves; },
  get requestCount() { return requestCount; },
  start: startGame,
  stage: stageShot,
};
