// Synthesised WebAudio: no audio files, no network. A tiny sea-shanty
// arpeggio under card snaps, burns, combos and the turning table.
let context = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const SCALE = [220, 261.63, 329.63, 392, 440, 523.25, 659.25, 783.99];
const SHANTY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

export function setMuted(value) {
  muted = value;
  if (muted) stopMusic();
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (muted) return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type = 'triangle', gainValue = 0.08, when = 0) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, gainValue = 0.05, when = 0) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export function playCardSound() {
  noiseBurst(0.08, 0.06);
  tone(660, 0.09, 'triangle', 0.05, 0.02);
}

export function playDraftSound() {
  tone(523.25, 0.12, 'sine', 0.07);
  tone(783.99, 0.16, 'sine', 0.07, 0.09);
  noiseBurst(0.25, 0.03, 0.05);
}

export function playBurnSound() {
  noiseBurst(0.4, 0.07);
  tone(146.83, 0.35, 'sawtooth', 0.03);
}

export function playHitSound(big = false) {
  tone(big ? 82.4 : 110, 0.25, 'sine', 0.14);
  noiseBurst(0.15, 0.08);
}

export function playComboSound() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.07));
}

export function playTurnSound() {
  tone(196, 0.4, 'sine', 0.08);
  tone(294, 0.4, 'sine', 0.06, 0.12);
  noiseBurst(0.5, 0.025);
}

export function playCaptainSound() {
  tone(392, 0.2, 'square', 0.04);
  tone(587.33, 0.28, 'square', 0.04, 0.13);
}

export function playWinSound() {
  [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) =>
    tone(f, 0.35, 'triangle', 0.09, i * 0.13));
}

export function playLossSound() {
  [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.09, i * 0.18));
}

export function playClickSound() {
  tone(880, 0.05, 'sine', 0.04);
}

export function startMusic() {
  if (muted || musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    const note = SCALE[SHANTY[musicStep % SHANTY.length]];
    tone(note, 0.42, 'triangle', 0.022);
    if (musicStep % 4 === 0) tone(note / 2, 0.8, 'sine', 0.03);
    musicStep += 1;
  }, 430);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
