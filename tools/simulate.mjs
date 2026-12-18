// Full player-policy simulation: 1,000 battles, greedy + random-legal.
// Run: node tools/simulate.mjs
import { createBattle, chooseDraft, resolveRound } from '../game/src/engine.js';
import { greedyDraftPick, greedyPlayerTurn, randomLegalTurn, takeAiTurn } from '../game/src/ai.js';
import { mulberry32 } from '../game/src/harbors.js';

function runBattle(seed, policy) {
  const harborIndex = (seed * 37) % 4096;
  const state = createBattle({ harborIndex, seed: 100000 + seed });
  const rng = mulberry32(seed * 7919 + 13);
  let guard = 0;
  while (!state.winner && guard < 60) {
    guard += 1;
    chooseDraft(state, policy === 'greedy' ? greedyDraftPick(state) : Math.floor(rng() * 2));
    if (policy === 'greedy') greedyPlayerTurn(state, rng);
    else randomLegalTurn(state, rng);
    if (!state.winner) takeAiTurn(state, rng);
    if (!state.winner) resolveRound(state);
  }
  return { winner: state.winner, rounds: state.round, softlock: !state.winner };
}

for (const policy of ['greedy', 'random']) {
  const n = 1000;
  let wins = 0; let rounds = 0; let softlocks = 0; let crashes = 0;
  for (let i = 0; i < n; i += 1) {
    try {
      const r = runBattle(i + 1, policy);
      if (r.winner === 'player') wins += 1;
      if (r.softlock) softlocks += 1;
      rounds += r.rounds;
    } catch (err) { crashes += 1; console.error(err); }
  }
  console.log(`${policy}: games=${n} playerWins=${wins} winRate=${(wins / n * 100).toFixed(1)}% ` +
    `avgRounds=${(rounds / n).toFixed(2)} softlocks=${softlocks} crashes=${crashes}`);
}
