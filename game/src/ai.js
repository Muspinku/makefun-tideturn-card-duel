// Opponent brain and the player policies used by the balance simulation.
// The captain scores every legal card+slot pair: damage through guard,
// guard value, tide arrow, suit affinity, suit cycle and combo
// potential — priced at the card's true cost, ghost tax included, so a
// taxed card must earn its extra energy or stay in the haunted hand.
import { CARD_BY_UID, suitBeats } from './cards.js';
import {
  ASH_IGNITE, cardCost, effectiveAttack, effectiveGuard, findCombos,
  ghostTaxFor, legalPlays, playCard, slotSuit, useCaptainAbility,
} from './engine.js';

export function scorePlay(state, sideName, play) {
  const card = CARD_BY_UID[play.uid];
  const foeName = sideName === 'player' ? 'enemy' : 'player';
  const foeUid = state.table[play.slot][foeName];
  const atk = effectiveAttack(state, sideName, play.uid, play.slot);
  const foeGuard = foeUid ? effectiveGuard(state, foeName, foeUid) : 0;
  let score = Math.max(0, atk - foeGuard) * 3;
  score += effectiveGuard(state, sideName, play.uid) * 1.1;
  score += atk * 0.6;
  if (play.slot === state.tideDir) score += 4;
  if (slotSuit(play.slot, state.tideDir) === card.suit) {
    score += 3;
    // Igniting banked ash is worth chasing: +2 attack and a faster captain.
    if (sideName === 'player' && state.ash[card.suit] >= ASH_IGNITE) score += 5;
  }
  if (foeUid && suitBeats(card.suit, CARD_BY_UID[foeUid].suit)) score += 3;
  if (card.ability === 'burn' || card.ability === 'poison') score += 3;
  if (card.ability === 'frost' || card.ability === 'pierce') score += 2.5;
  if (card.ability === 'aegis' && state[sideName].shield < 4) score += 2;
  if (card.ability === 'mend' && state[sideName].hull < 18) score += 3;
  if (card.ability === 'shatter' && state[foeName].shield >= 3) score += 3;
  // True price, not printed price: weather discounts and the ghost tax
  // both count. A taxed foe card carries an extra penalty beyond its
  // energy, because paying the ghost also spends the energy a second
  // card needed — the captain would rather play around the haunting.
  score -= cardCost(state, sideName, card) * 1.4;
  if (ghostTaxFor(state, sideName, card) > 0) score -= 1.6;
  const placed = state.table
    .map((cell, slot) => (cell[sideName] ? { slot, card: CARD_BY_UID[cell[sideName]] } : null))
    .filter(Boolean);
  for (const other of placed) {
    if (other.card.suit === card.suit) score += 2.2;
    if (Math.abs(other.card.rank - card.rank) === 1) score += 1.4;
    if (Math.abs(other.slot - play.slot) === 2 && other.card.rank === card.rank) score += 7;
  }
  if (state[foeName].hull <= Math.max(0, atk - foeGuard)) score += 40;
  return score;
}

export function bestPlay(state, sideName, rng, aggression = 0.5) {
  const plays = legalPlays(state, sideName);
  if (plays.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const play of plays) {
    const noise = (rng() - 0.5) * (2.4 - aggression * 1.2);
    const score = scorePlay(state, sideName, play) + noise;
    if (score > bestScore) { bestScore = score; best = play; }
  }
  return bestScore > 1.2 ? best : null;
}

// Play a whole enemy turn; returns the list of plays for animation.
export function takeAiTurn(state, rng) {
  const moves = [];
  const captain = state.enemy.captain;
  if (state.enemy.abilityCooldown === 0 &&
      (state.round >= 2 || state.enemy.hull < 16) && rng() < 0.75) {
    const events = useCaptainAbility(state, 'enemy');
    if (events) moves.push({ type: 'captain' });
  }
  let safety = 0;
  while (!state.winner && safety < 8) {
    safety += 1;
    const play = bestPlay(state, 'enemy', rng, captain.aggression);
    if (!play) break;
    const events = playCard(state, 'enemy', play.handIndex, play.slot);
    if (!events) break;
    moves.push({ type: 'card', uid: play.uid, slot: play.slot });
  }
  return moves;
}

// --- Player policies for simulation -------------------------------------
export function greedyDraftPick(state) {
  const [a, b] = state.draftPair.map((uid) => CARD_BY_UID[uid]);
  if (!b) return 0;
  // The ghost this draft raises taxes the pair's rank whichever twin
  // burns, so its bite is read off the foe's open hand once: taxed
  // cards, weighted by strength and by whether the tax prices them out
  // of the foe's current energy entirely. A heavy haunting means the
  // foe plays a weaker round, so tempo — keeping the cheaper twin and
  // striking while the ghost holds — is worth more than raw stats.
  const foeTaxed = state.enemy.hand
    .map((uid) => CARD_BY_UID[uid])
    .filter((card) => card.rank === a.rank);
  const haunting = foeTaxed.reduce((sum, card) => sum + 1 +
    card.attack * 0.22 +
    (card.cost + 1 > state.enemy.energy ? 1.3 : 0), 0);
  const tempo = Math.min(3, haunting * 0.55);
  // Draft value reads the ash chain both ways: keeping a suit you have
  // ash banked for sets up an ignite; burning a suit one ash short of
  // igniting arms the next copy — at the price of foe shield.
  const value = (kept, burned) => kept.attack * 2 + kept.guard - kept.cost * 1.5 +
    (kept.ability === 'burn' || kept.ability === 'poison' ? 2 : 0) +
    Math.min(state.ash[kept.suit], ASH_IGNITE) * 0.9 +
    (state.ash[burned.suit] === ASH_IGNITE - 1 ? 1.1 : 0) -
    kept.cost * tempo * 0.34;
  return value(a, b) >= value(b, a) ? 0 : 1;
}

export function greedyPlayerTurn(state, rng) {
  if (state.player.abilityCooldown === 0 && state.round >= 2) {
    useCaptainAbility(state, 'player');
  }
  let safety = 0;
  while (!state.winner && safety < 8) {
    safety += 1;
    const play = bestPlay(state, 'player', rng, 0.62);
    if (!play) break;
    if (!playCard(state, 'player', play.handIndex, play.slot)) break;
  }
}

export function randomLegalTurn(state, rng) {
  let safety = 0;
  while (!state.winner && safety < 8) {
    safety += 1;
    const plays = legalPlays(state, 'player');
    if (plays.length === 0 || rng() < 0.25) break;
    const play = plays[Math.floor(rng() * plays.length)];
    if (!playCard(state, 'player', play.handIndex, play.slot)) break;
  }
}

export function comboPreview(state, sideName) {
  return findCombos(state, sideName)
    .map((c) => `${c.label} +${c.damage}`).join(' · ');
}
