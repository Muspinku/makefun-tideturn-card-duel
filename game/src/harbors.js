// The 64 x 64 = 4,096 harbours of the Tideturn chart. Each harbour is a
// seeded encounter: captain, weather, favoured suit, tide phase, reward.
import { captainByIndex, weatherByIndex } from './captains.js';

export const CHART_SIZE = 64;
export const HARBOR_COUNT = CHART_SIZE * CHART_SIZE;

const NAME_HEADS = ['Port', 'Cape', 'Fort', 'Saint', 'New', 'Old', 'Grand', 'Little'];
const NAME_CORES = ['Marrow', 'Vane', 'Salt', 'Reef', 'Thal', 'Brine', 'Wrack', 'Gull',
  'Lantern', 'Anchor', 'Thorn', 'Ember', 'Root', 'Gale', 'Tide', 'Pearl'];
const NAME_TAILS = ['haven', 'mouth', 'reach', 'fall', 'watch', 'gate', 'shore', 'deep',
  'spire', 'market', 'bell', 'wake', 'rock', 'sands', 'dock', 'crown'];

export function hashSeed(...parts) {
  let hash = 2166136261 >>> 0;
  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    hash ^= 0x9e3779b9;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function harborAt(x, y) {
  const cx = Math.min(CHART_SIZE - 1, Math.max(0, x));
  const cy = Math.min(CHART_SIZE - 1, Math.max(0, y));
  const index = cy * CHART_SIZE + cx;
  const rng = mulberry32(hashSeed('tideturn-harbor', index));
  const distance = Math.hypot(cx - 6, cy - 6);
  const tier = Math.min(9, Math.floor(distance / 8));
  const captain = captainByIndex(Math.floor(rng() * 36) + tier * 3);
  const weather = weatherByIndex(Math.floor(rng() * 24));
  const suit = ['tide', 'ember', 'root', 'gale'][Math.floor(rng() * 4)];
  const name = `${NAME_HEADS[Math.floor(rng() * 8)]} ` +
    `${NAME_CORES[Math.floor(rng() * 16)]}${NAME_TAILS[Math.floor(rng() * 16)]}`;
  return {
    index, x: cx, y: cy, name,
    code: `H-${String(index + 1).padStart(4, '0')}`,
    captainIndex: captain.index,
    captainName: captain.fullName,
    weatherIndex: weather.index,
    weatherName: weather.name,
    suit,
    tier,
    difficulty: 1 + tier + Math.floor(rng() * 3),
    tidePhase: Math.floor(rng() * 4),
    rewardGold: 12 + tier * 9 + Math.floor(rng() * 14),
    rewardRelic: rng() < 0.35 + tier * 0.05,
    enemyHull: 27 + tier + Math.floor(rng() * 4),
    seed: hashSeed('battle', index),
  };
}

export function harborByIndex(index) {
  const wrapped = ((index % HARBOR_COUNT) + HARBOR_COUNT) % HARBOR_COUNT;
  return harborAt(wrapped % CHART_SIZE, Math.floor(wrapped / CHART_SIZE));
}

export function neighborIndexes(index) {
  const x = index % CHART_SIZE;
  const y = Math.floor(index / CHART_SIZE);
  const out = [];
  if (x > 0) out.push(index - 1);
  if (x < CHART_SIZE - 1) out.push(index + 1);
  if (y > 0) out.push(index - CHART_SIZE);
  if (y < CHART_SIZE - 1) out.push(index + CHART_SIZE);
  return out;
}

// A harbour is chartable when cleared, adjacent to a cleared harbour,
// or inside the safe home waters around the starting port.
export function isUnlocked(index, cleared) {
  if (cleared.has(index)) return true;
  const x = index % CHART_SIZE;
  const y = Math.floor(index / CHART_SIZE);
  if (x <= 9 && y <= 9) return true;
  return neighborIndexes(index).some((n) => cleared.has(n));
}

export function chartWindow(centerX, centerY, span = 16) {
  const half = Math.floor(span / 2);
  const x0 = Math.min(CHART_SIZE - span, Math.max(0, centerX - half));
  const y0 = Math.min(CHART_SIZE - span, Math.max(0, centerY - half));
  const cells = [];
  for (let y = y0; y < y0 + span; y += 1) {
    for (let x = x0; x < x0 + span; x += 1) cells.push(harborAt(x, y));
  }
  return { x0, y0, span, cells };
}

export function filterHarbors(cells, filter, cleared) {
  if (filter === 'all') return cells;
  if (filter === 'open') return cells.filter((h) => isUnlocked(h.index, cleared) && !cleared.has(h.index));
  if (filter === 'cleared') return cells.filter((h) => cleared.has(h.index));
  if (filter === 'relic') return cells.filter((h) => h.rewardRelic);
  return cells.filter((h) => h.suit === filter);
}

export function chartProgress(cleared) {
  return {
    cleared: cleared.size,
    total: HARBOR_COUNT,
    percent: Math.round((cleared.size / HARBOR_COUNT) * 1000) / 10,
  };
}
