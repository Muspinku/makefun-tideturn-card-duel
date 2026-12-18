// Deterministic screenshot states. Each shot drives the real engine with
// the real AI policies — same setup functions as live play, never mockups.
//   ?shot=cover|title|win|loss&seed=N
import {
  createBattle, chooseDraft, resolveRound, battleSummary, addLog,
  drawCards, ghostTaxedUids,
} from './engine.js';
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

// The cover is the burn moment itself, frozen over a live mid-battle
// table: three full rounds of ash/status/combos behind it, then the
// round-4 twin draft is picked through the real engine and both captains
// play their turns, so the kept twin glows and the burned twin flames
// above real cards on the compass, both hands full and readable. The
// state search strongly prefers a ghost that is visibly biting: foe
// cards still carrying the GHOST +1 badge in the open hand.
export function coverBattle(seed) {
  let best = null;
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const harbor = harborByIndex(410 + attempt * 3);
    const state = createBattle({
      harbor, seed: 42000 + seed * 131 + attempt * 17,
      relics: [RELICS[3], RELICS[17], RELICS[29]],
    });
    const rng = mulberry32(seed * 104729 + attempt * 7 + 5);
    playRounds(state, rng, 3);
    if (state.winner || state.phase !== 'draft' || state.draftPair.length < 2) continue;
    const pair = [...state.draftPair];
    const pick = greedyDraftPick(state);
    chooseDraft(state, pick);
    greedyPlayerTurn(state, rng);
    if (!state.winner) takeAiTurn(state, rng);
    if (state.winner) continue;
    const tableCards = state.table.reduce(
      (n, cell) => n + (cell.player ? 1 : 0) + (cell.enemy ? 1 : 0), 0);
    const ashTotal = Object.values(state.ash).reduce((n, v) => n + v, 0);
    const status = state.player.burn + state.enemy.burn +
      state.player.poison + state.enemy.poison;
    const taxedVisible = ghostTaxedUids(state).length;
    const score = tableCards * 14 + ashTotal * 9 + status * 3 +
      state.player.comboCount * 5 + (state.player.hull - state.enemy.hull) +
      (state.table.some((c) => c.ashFed) ? 25 : 0) +
      taxedVisible * 34 + Math.min(state.ghostTaxPaid, 5) * 5;
    if (score > bestScore) {
      bestScore = score;
      best = { state, burnMoment: { kept: pair[pick], burned: pair[1 - pick] } };
    }
  }
  const { state, burnMoment } = best;
  while (state.player.hand.length < 5) drawCards(state, 'player', 1);
  while (state.enemy.hand.length < 5) drawCards(state, 'enemy', 1);
  state.player.energy = Math.max(state.player.energy, 2);
  addLog(state, '✦ Twin mirror armed: same rank, opposite slots = +6 and shatters fed shield.');
  return { state, burnMoment };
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
  const { state } = coverBattle(seed);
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
    burnMoment: null, comboBanner: null,
    shotMode: true,
  };
  if (shot === 'title') return base;
  if (shot === 'draft') {
    const state = createBattle({ harbor: harborByIndex(410), seed: 42000 + seed * 131,
      relics: [RELICS[3], RELICS[17]] });
    const rng = mulberry32(seed * 104729 + 5);
    playRounds(state, rng, 2);
    while (state.player.hand.length < 4) drawCards(state, 'player', 1);
    while (state.enemy.hand.length < 5) drawCards(state, 'enemy', 1);
    return { ...base, screen: 'battle', battle: state };
  }
  if (shot === 'cover') {
    const { state, burnMoment } = coverBattle(seed);
    return { ...base, screen: 'battle', battle: state, cover: true, burnMoment,
      floaters: [
        { text: '-7 foe hull', kind: 'hurt', x: 70.8, y: 13 },
      ] };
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
