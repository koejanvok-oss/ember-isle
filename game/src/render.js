// render.js — everything the eye sees: the island, its trees and stones,
// Wren, the wolves, firelight, rain, and the dark that makes night dangerous.

import { WORLD_W, WORLD_H, isNight, darkness, fireLightRadius } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

let darkLayer = null;
function getDarkLayer() {
  if (!darkLayer) {
    darkLayer = document.createElement('canvas');
    darkLayer.width = VIEW_W;
    darkLayer.height = VIEW_H;
  }
  return darkLayer;
}

export function createCamera() {
  return { x: WORLD_W / 2, y: WORLD_H / 2 };
}

export function updateCamera(camera, player) {
  const tx = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, player.x));
  const ty = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, player.y));
  camera.x += (tx - camera.x) * 0.12;
  camera.y += (ty - camera.y) * 0.12;
}

// Sky-and-sea tint for the time of day, so day and night read at a glance.
export function skyTint(world) {
  if (!isNight(world)) {
    if (world.time < 0.08) return { top: '#ffb37a', horizon: '#ffe6b0' }; // dawn
    if (world.time > 0.52) return { top: '#ff9a5c', horizon: '#ffd9a0' }; // dusk
    return { top: '#7ec8f2', horizon: '#cfeef7' };                         // day
  }
  return { top: '#0a1026', horizon: '#1c2a4a' };                           // night
}

function drawGround(ctx, world, camera) {
  const left = camera.x - VIEW_W / 2;
  const top = camera.y - VIEW_H / 2;
  // The island is a rounded landmass in the sea: sand ring, grass heart.
  // (The caller has already translated into world space.)
  // Sea beyond the island.
  ctx.fillStyle = '#3d7ea6';
  ctx.fillRect(left - 20, top - 20, VIEW_W + 40, VIEW_H + 40);
  // Sand beach ring.
  ctx.fillStyle = '#d9c07a';
  ctx.beginPath();
  ctx.roundRect(60, 60, WORLD_W - 120, WORLD_H - 120, 320);
  ctx.fill();
  // Grass heart, bright enough to read as a sunny island by day.
  ctx.fillStyle = '#69a84f';
  ctx.beginPath();
  ctx.roundRect(150, 150, WORLD_W - 300, WORLD_H - 300, 280);
  ctx.fill();
  // Lighter grass patches for texture.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 26; i++) {
    const px = 200 + ((i * 733) % (WORLD_W - 400));
    const py = 200 + ((i * 389) % (WORLD_H - 400));
    ctx.beginPath(); ctx.ellipse(px, py, 90, 55, (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 20; i++) {
    const px = 260 + ((i * 911) % (WORLD_W - 520));
    const py = 260 + ((i * 547) % (WORLD_H - 520));
    ctx.beginPath(); ctx.ellipse(px, py, 70, 44, (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
  }

  // Grass tufts and texture patches, cheap and static.
  for (const d of world.decor) {
    if (d.x < left - 40 || d.x > left + VIEW_W + 40 || d.y < top - 40 || d.y > top + VIEW_H + 40) continue;
    if (d.kind === 'flower') {
      ctx.fillStyle = d.hue < 0.5 ? '#ff8fb0' : '#ffe066';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawNode(ctx, node, time) {
  const sway = Math.sin(time * 1.4 + node.sway) * 0.03;
  ctx.save();
  ctx.translate(node.x, node.y);
  if (node.kind === 'tree') {
    const shake = node.hp < node.maxHp ? (node.maxHp - node.hp) * 1.5 : 0;
    ctx.translate(Math.sin(time * 9) * shake, 0);
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(-5, -6, 10, 26);
    ctx.rotate(sway);
    ctx.fillStyle = node.hp > 0 ? '#2f7a33' : '#7a5a34';
    ctx.beginPath(); ctx.arc(0, -22, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f9a44';
    ctx.beginPath(); ctx.arc(-10, -30, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -30, 15, 0, Math.PI * 2); ctx.fill();
    if (node.hp > 0 && node.hp < node.maxHp) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(node.maxHp - node.hp), 0, -52);
    }
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b5b5bd';
    ctx.beginPath(); ctx.ellipse(-5, -5, 12, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6f6f77';
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    if (node.hp < node.maxHp) ctx.fillText('−'.repeat(node.maxHp - node.hp), 0, -22);
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#2e6b2f';
    ctx.beginPath(); ctx.arc(-10, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -8, 15, 0, Math.PI * 2); ctx.fill();
    if (node.hp > 0) {
      ctx.fillStyle = '#5a4fcf';
      for (const [bx, by] of [[-12, -6], [4, -12], [12, -2], [-2, 2]]) {
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (node.kind === 'fiber') {
    ctx.strokeStyle = '#d9c25a';
    ctx.lineWidth = 2.5;
    for (const [ox, tilt] of [[-8, -0.3], [0, 0], [8, 0.3]]) {
      ctx.beginPath();
      ctx.moveTo(ox, 6);
      ctx.quadraticCurveTo(ox + tilt * 14, -10, ox + tilt * 22, -20);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStructure(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.type === 'campfire') {
    ctx.fillStyle = '#7a7a80';
    ctx.beginPath(); ctx.ellipse(-12, 6, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, 6, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(14, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(-14, -4); ctx.stroke();
    if (s.lit) {
      const flick = 1 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23) * 0.08;
      ctx.fillStyle = '#ff7a1e';
      ctx.beginPath();
      ctx.moveTo(0, -34 * flick);
      ctx.quadraticCurveTo(13, -12, 8, 2);
      ctx.quadraticCurveTo(0, 8, -8, 2);
      ctx.quadraticCurveTo(-13, -12, 0, -34 * flick);
      ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(0, -20 * flick);
      ctx.quadraticCurveTo(8, -6, 4, 2);
      ctx.quadraticCurveTo(0, 6, -4, 2);
      ctx.quadraticCurveTo(-8, -6, 0, -20 * flick);
      ctx.fill();
      // Smoke curls up from a fed fire.
      ctx.fillStyle = 'rgba(220,220,220,0.35)';
      const sy = -40 - ((time * 22) % 26);
      ctx.beginPath(); ctx.arc(Math.sin(time * 2) * 6, sy, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#4a4a4a';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (s.type === 'shelter') {
    ctx.fillStyle = '#8a6b3f';
    ctx.beginPath();
    ctx.moveTo(-34, 14); ctx.lineTo(0, -30); ctx.lineTo(34, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8874f';
    ctx.beginPath();
    ctx.moveTo(-24, 14); ctx.lineTo(0, -20); ctx.lineTo(24, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a14';
    ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(0, -4); ctx.lineTo(10, 14); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  ctx.save();
  ctx.translate(player.x, player.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 14, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bob = player.moving ? Math.sin(player.walkPhase) * 2.5 : Math.sin(time * 2) * 1;
  const flash = player.hurtFlash > 0;
  // Legs.
  ctx.strokeStyle = '#3a2e1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const legSwing = player.moving ? Math.sin(player.walkPhase) * 7 : 0;
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + legSwing, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(4 - legSwing, 14); ctx.stroke();
  // Body — a green island tunic.
  ctx.fillStyle = flash ? '#ff6b5e' : '#3f8a4a';
  ctx.beginPath(); ctx.roundRect(-11, -12 + bob, 22, 18, 6); ctx.fill();
  // Belt.
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-11, -1 + bob, 22, 4);
  // Head and hair.
  ctx.fillStyle = flash ? '#ff9a8a' : '#f2c89b';
  ctx.beginPath(); ctx.arc(0, -20 + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.beginPath(); ctx.arc(0, -23 + bob, 11, Math.PI, Math.PI * 2); ctx.fill();
  // Eyes look where Wren faces.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(player.facing * 4 - 3, -20 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(player.facing * 4 + 4, -20 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  // The tool in hand reads at a glance: axe, spear, or torch.
  if (player.swing > 0) ctx.rotate(player.facing * (1 - player.swing / 0.38) * -1.4);
  const armX = player.facing * 13;
  ctx.strokeStyle = '#f2c89b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(player.facing * 8, -6 + bob); ctx.lineTo(armX, 2 + bob); ctx.stroke();
  if (player.tools.spear) {
    ctx.strokeStyle = '#8a6b3f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(armX, 14 + bob); ctx.lineTo(armX + player.facing * 8, -26 + bob); ctx.stroke();
    ctx.fillStyle = '#c9c9d2';
    ctx.beginPath(); ctx.moveTo(armX + player.facing * 8, -26 + bob);
    ctx.lineTo(armX + player.facing * 14, -16 + bob); ctx.lineTo(armX + player.facing * 4, -18 + bob);
    ctx.closePath(); ctx.fill();
  } else if (player.tools.axe) {
    ctx.strokeStyle = '#8a6b3f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(armX, 12 + bob); ctx.lineTo(armX + player.facing * 4, -14 + bob); ctx.stroke();
    ctx.fillStyle = '#b5b5bd';
    ctx.beginPath(); ctx.arc(armX + player.facing * 8, -14 + bob, 7, 0, Math.PI * 2); ctx.fill();
  } else if (player.tools.torch) {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(armX, 10 + bob); ctx.lineTo(armX + player.facing * 3, -12 + bob); ctx.stroke();
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.arc(armX + player.facing * 3, -14 + bob, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, time) {
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  const dir = wolf.x < 1200 ? 1 : -1;
  const run = Math.sin(time * 12 + wolf.phase) * 3;
  // Shadow and body — a dark, shaggy gloom wolf.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 10, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b38';
  ctx.beginPath(); ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
  // Tail.
  ctx.strokeStyle = '#23232e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, -2); ctx.quadraticCurveTo(-32, -8 + run, -30, -14 + run); ctx.stroke();
  // Head, ears, snout.
  ctx.fillStyle = '#2b2b38';
  ctx.beginPath(); ctx.arc(dir * 20, -4, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(dir * 14, -12); ctx.lineTo(dir * 17, -22); ctx.lineTo(dir * 21, -12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(dir * 22, -12); ctx.lineTo(dir * 25, -22); ctx.lineTo(dir * 28, -11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d1d26';
  ctx.beginPath(); ctx.ellipse(dir * 29, -2, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Glowing red eyes — the warning you see before the bite.
  ctx.fillStyle = wolf.state === 'circle' ? '#ffb02e' : '#ff3b2e';
  ctx.beginPath(); ctx.arc(dir * 18, -7, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(dir * 24, -7, 2.6, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.strokeStyle = '#23232e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(-12 + run, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(12 - run, 12); ctx.stroke();
  // Health pips after a hit.
  if (wolf.hp < 3) {
    ctx.fillStyle = '#ff5a4a';
    for (let i = 0; i < wolf.hp; i++) ctx.fillRect(-12 + i * 9, -30, 7, 4);
  }
  ctx.restore();
}

// Floating "+2 Wood" style pickups, and a red edge arrow toward the
// nearest wolf so the camera shows the danger before it arrives.
export function drawFloaters(ctx, floaters, camera) {
  ctx.save();
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - camera.x + VIEW_W / 2, f.y - camera.y + VIEW_H / 2 - (f.maxLife - f.life) * 26);
    ctx.fillText(f.text, f.x - camera.x + VIEW_W / 2, f.y - camera.y + VIEW_H / 2 - (f.maxLife - f.life) * 26);
  }
  ctx.restore();
}

function drawDangerArrows(ctx, wolves, player, camera) {
  for (const w of wolves) {
    const sx = w.x - camera.x + VIEW_W / 2;
    const sy = w.y - camera.y + VIEW_H / 2;
    if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
    const cx = VIEW_W / 2, cy = VIEW_H / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ax = cx + Math.cos(ang) * 300;
    const ay = cy + Math.sin(ang) * 220;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#ff3b2e';
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff3b2e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐺', ax, ay - 18);
  }
}

export function render(ctx, world, player, wolves, floaters, camera, time) {
  const left = camera.x - VIEW_W / 2;
  const top = camera.y - VIEW_H / 2;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // Sky wash at the top of the frame, for mood at dawn, dusk and night.
  const tint = skyTint(world);
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, tint.top);
  sky.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sky;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 0, VIEW_W, 130);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(-left, -top);
  drawGround(ctx, world, camera);
  // Draw everything in depth order: far things first.
  const drawables = [];
  for (const n of world.nodes) if (n.hp > 0) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, time) });
  for (const s of world.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, time) });
  for (const w of wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, time) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  ctx.restore();

  // Rain, in screen space.
  if (world.storm > 0) {
    ctx.strokeStyle = `rgba(180,200,230,${0.35 * world.storm})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of world.rain) {
      const sx = drop.x - left, sy = drop.y - top;
      if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 6, sy + 16);
    }
    ctx.stroke();
    // Lightning flash, brief and rare.
    if (world.storm > 0.4 && Math.sin(time * 0.7) > 0.985) {
      ctx.fillStyle = 'rgba(255,255,240,0.25)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  // Night darkness with pools of firelight — the fire is safety you can see.
  // The dark is painted on an offscreen layer so the light pools punch
  // holes in the dark only, never in the world beneath it.
  const dark = darkness(world);
  if (dark > 0.05) {
    const layer = getDarkLayer();
    const lctx = layer.getContext('2d');
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(6,10,30,${dark})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const s of world.structures) {
      if (s.type === 'campfire' && s.lit) lights.push({ x: s.x - left, y: s.y - top, r: fireLightRadius(s) });
    }
    if (player.tools.torch) lights.push({ x: player.x - left, y: player.y - top, r: 130 });
    // A faint ring around the player so they are never lost in the dark.
    lights.push({ x: player.x - left, y: player.y - top, r: 60 });
    for (const l of lights) {
      const g = lctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); lctx.fill();
    }
    ctx.drawImage(layer, 0, 0);
  }

  drawFloaters(ctx, floaters, camera);
  drawDangerArrows(ctx, wolves, player, camera);

  // Hurt vignette.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${player.hurtFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
