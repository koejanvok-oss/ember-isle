// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, just a few oscillators and a noise buffer.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol = 0.1, lowpass = 1200) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

// One named sound per game event. Short, woody, and readable.
export function playSound(name) {
  if (!ctx) return;
  switch (name) {
    case 'chop':  noiseBurst(0.09, 0.16, 900); tone(180, 0.08, 'triangle', 0.1, 90); break;
    case 'mine':  tone(620, 0.07, 'square', 0.06, 320); noiseBurst(0.05, 0.08, 2400); break;
    case 'pick':  tone(520, 0.12, 'sine', 0.1, 780); break;
    case 'gathered': tone(660, 0.1, 'sine', 0.1); setTimeout(() => tone(880, 0.14, 'sine', 0.1), 90); break;
    case 'eat':   tone(300, 0.1, 'sine', 0.1, 180); setTimeout(() => tone(240, 0.12, 'sine', 0.08, 150), 110); break;
    case 'crafted': tone(440, 0.1, 'triangle', 0.1); setTimeout(() => tone(587, 0.1, 'triangle', 0.1), 100); setTimeout(() => tone(880, 0.16, 'triangle', 0.1), 200); break;
    case 'built': noiseBurst(0.18, 0.12, 700); tone(220, 0.18, 'triangle', 0.1, 330); break;
    case 'hurt':  tone(160, 0.25, 'sawtooth', 0.14, 70); break;
    case 'hit-wolf': noiseBurst(0.12, 0.14, 1600); tone(200, 0.12, 'square', 0.08, 90); break;
    case 'wolf-down': tone(320, 0.2, 'sawtooth', 0.1, 60); setTimeout(() => tone(523, 0.15, 'sine', 0.09), 140); break;
    case 'growl': tone(75, 0.7, 'sawtooth', 0.07, 55); tone(95, 0.6, 'sawtooth', 0.05, 60); break;
    case 'night': tone(196, 0.4, 'sine', 0.09, 130); setTimeout(() => tone(147, 0.5, 'sine', 0.08, 98), 300); break;
    case 'dawn':  tone(262, 0.3, 'sine', 0.09); setTimeout(() => tone(392, 0.35, 'sine', 0.09), 220); break;
    case 'fire':  noiseBurst(0.3, 0.05, 500); break;
    case 'thunder': noiseBurst(0.9, 0.16, 300); break;
    case 'deny':  tone(140, 0.15, 'square', 0.07, 110); break;
    default: break;
  }
}

export function toggleMute() { muted = !muted; return muted; }
