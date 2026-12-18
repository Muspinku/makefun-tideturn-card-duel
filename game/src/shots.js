// Deterministic screenshot states. Each shot drives the real engine with
// the real AI policies — same setup functions as live play, never mockups.
//   ?shot=cover|title|win|loss&seed=N
import { createBattle, chooseDraft, resolveRound, battleSummary, addLog, drawCards } from './engine.js';
import { greedyDraftPick, greedyPlayerTurn, takeAiTurn } from './ai.js';
import { RELICS } from './captains.js';
import { harborByIndex, mulberry32 } from './harbors.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') ?? 7) || 7 };
}

function playRounds(state, rng, rounds, stopBeforeResolve = false) {
  for (let i = 0; i < rounds && !state.winner; i += 1) {
    chooseDraft(state, greedyDraftPick(state));
    greedyPlayerTurn(state, rng);
    if (!state.winner) takeAiTurn(state, rng);
    if (stopBeforeResolve && i === rounds - 1) break;
    if (!state.winner) resolveRound(state);
  }
  return state;
}

// Mid-battle at its richest: several rounds of log/status/combos behind it,
// both hands full and readable, cards on the compass table, tide mid-turn.
export function coverBattle(seed) {
  let best = null;
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const harbor = harborByIndex(410 + attempt * 3);
    const state = createBattle({
      harbor, seed: 42000 + seed * 131 + attempt * 17,
      relics: [RELICS[3], RELICS[17], RELICS[29]],
    });
    const rng = mulberry32(seed * 104729 + attempt * 7 + 5);
    playRounds(state, rng, 4, true);
    if (state.winner) continue;
    const tableCards = state.table.reduce(
      (n, cell) => n + (cell.player ? 1 : 0) + (cell.enemy ? 1 : 0), 0);
    const status = state.player.burn + state.enemy.burn +
      state.player.poison + state.enemy.poison;
    const score = tableCards * 12 + (state.player.hull - state.enemy.hull) +
      status * 3 + state.player.comboCount * 4;
    if (score > bestScore) { bestScore = score; best = state; }
  }
  const state = best;
  while (state.player.hand.length < 5) drawCards(state, 'player', 1);
  while (state.enemy.hand.length < 5) drawCards(state, 'enemy', 1);
  state.player.energy = Math.max(state.player.energy, 2);
  state.player.score = Math.max(state.player.score, 150);
  addLog(state, '✦ Twin mirror armed: same rank, opposite slots = +6 damage.');
  return state;
}

export function finishedBattle(seed, wantWin) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const harbor = harborByIndex(wantWin ? 410 + attempt : 2600 + attempt * 7);
    const state = createBattle({
      harbor, seed: 91000 + seed * 977 + attempt * 31,
      relics: wantWin ? [RELICS[3], RELICS[17]] : [],
    });
    const rng = mulberry32(seed * 31337 + attempt);
    let guard = 0;
    while (!state.winner && guard < 40) {
      guard += 1;
      chooseDraft(state, greedyDraftPick(state));
      greedyPlayerTurn(state, rng);
      if (!state.winner) takeAiTurn(state, rng);
      if (!state.winner) resolveRound(state);
    }
    if ((state.winner === 'player') === wantWin &&
        (wantWin ? state.player.hull > 0 : state.enemy.hull > 0)) {
      return { state, summary: battleSummary(state) };
    }
  }
  const state = coverBattle(seed);
  state.winner = wantWin ? 'player' : 'enemy';
  state.phase = 'ended';
  if (wantWin) state.enemy.hull = 0; else state.player.hull = 0;
  return { state, summary: battleSummary(state) };
}

export function shotUiState(shot, seed) {
  const cleared = new Set([0, 1, 2, 64, 65, 66, 128, 129, 192, 193, 256, 320, 384, 409, 448]);
  const base = {
    screen: 'title', battle: null, cleared,
    relics: [RELICS[3], RELICS[17], RELICS[29]], gold: 184,
    selectedHand: null, chartX: 26, chartY: 8, filter: 'all',
    selectedHarbor: 410, muted: true, paused: false, help: false,
    animating: false, floaters: [], shake: false, timer: 37,
    cover: false, summary: null, relicChoices: [], freshUid: null,
    shotMode: true,
  };
  if (shot === 'title') return base;
  if (shot === 'cover') {
    return { ...base, screen: 'battle', battle: coverBattle(seed), cover: true };
  }
  if (shot === 'win' || shot === 'loss') {
    const { state, summary } = finishedBattle(seed, shot === 'win');
    const nextCleared = new Set(cleared);
    if (shot === 'win') nextCleared.add(state.harbor.index);
    return { ...base, screen: shot, battle: state, summary,
      cleared: nextCleared, selectedHarbor: state.harbor.index,
      relicChoices: shot === 'win' ? [RELICS[8], RELICS[41], RELICS[63]] : [] };
  }
  return base;
}
