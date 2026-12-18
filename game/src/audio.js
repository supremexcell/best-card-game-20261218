// audio.js — hand-rolled WebAudio synth for EMBERFALL DUELS.
// No audio files: every sound is oscillators and filtered noise.
// Card play snaps, hits thud, heals shimmer, Resonance sweeps,
// and victory/defeat get short stingers. Starts on first gesture.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(v) {
  muted = v;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain, filterFreq, delay) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const g = c.createGain();
  g.gain.setValueAtTime(gain || 0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

export function playClick() {
  tone(620, 0.06, 'triangle', 0.06);
}
export function playCardSnap() {
  noiseBurst(0.09, 0.14, 2400);
  tone(330, 0.12, 'triangle', 0.1, 520);
}
export function playHit(big) {
  noiseBurst(big ? 0.22 : 0.12, big ? 0.3 : 0.18, big ? 500 : 800);
  tone(big ? 90 : 140, big ? 0.25 : 0.14, 'sine', 0.22, 45);
}
export function playHeal() {
  tone(523, 0.18, 'sine', 0.08);
  tone(659, 0.2, 'sine', 0.08, null, 0.07);
  tone(784, 0.26, 'sine', 0.07, null, 0.14);
}
export function playResonance(el) {
  const base = { flame: 392, tide: 330, stone: 262, gale: 440 }[el] || 349;
  tone(base, 0.3, 'sawtooth', 0.05, base * 2);
  tone(base * 1.5, 0.34, 'triangle', 0.09, base * 3, 0.05);
  noiseBurst(0.25, 0.05, 3200, 0.02);
}
export function playShield() {
  tone(880, 0.14, 'triangle', 0.08, 660);
  tone(1174, 0.18, 'sine', 0.05, null, 0.05);
}
export function playDeath() {
  tone(220, 0.3, 'sawtooth', 0.09, 55);
  noiseBurst(0.2, 0.1, 600);
}
export function playVictory() {
  const notes = [523, 659, 784, 1046, 784, 1046];
  notes.forEach((n, i) => tone(n, 0.32, 'triangle', 0.11, null, i * 0.11));
  tone(1318, 0.5, 'sine', 0.08, null, 0.66);
}
export function playDefeat() {
  const notes = [392, 330, 262, 196];
  notes.forEach((n, i) => tone(n, 0.4, 'sawtooth', 0.06, n * 0.94, i * 0.16));
}
