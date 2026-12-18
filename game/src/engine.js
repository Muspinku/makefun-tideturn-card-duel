// TIDETURN battle engine v3: twin draft, GHOST TWIN tax on the foe's
// open hand, rotating compass table, suit cycle, combos, status
// counters, captain abilities. Pure and deterministic so the same code
// drives the browser game and the 1,000-game balance simulation.
import { CARD_BY_UID, EPITHETS, SUITS, buildDeck, suitBeats } from './cards.js';
import { PLAYER_CAPTAIN, captainByIndex, relicBonus, weatherByIndex } from './captains.js';
import { harborByIndex, mulberry32 } from './harbors.js';

export const SLOT_NAMES = ['North', 'East', 'South', 'West'];
export const SLOT_GLYPHS = ['N', 'E', 'S', 'W'];
export const START_HULL = 34;
export const HAND_SIZE = 5;
// Ash chain constants: a burned twin leaves ash of its suit on the table.
export const ASH_CAP = 3;
export const ASH_ATTACK = 2;
export const ASH_IGNITE = 2; // ash of one suit needed to ignite
export const MIRROR_SHIELD_BREAK = 2;
// GHOST TWIN: the most recently burned twin haunts the foe's face-up
// hand. Every enemy card sharing the ghost's rank costs GHOST_TAX extra
// energy until the next burn replaces the ghost. Because the foe hand
// is open, choosing which twin to burn is choosing which rank to tax.
export const GHOST_TAX = 1;

export function slotSuit(slot, tideDir) {
  return SUITS[(slot + tideDir) % 4].id;
}

function makeSide(captain, hull, deck) {
  return {
    captain, hull, maxHull: hull, shield: 0, energy: 3, maxEnergy: 3,
    hand: [], deck: [...deck], discard: [], score: 0,
    burn: 0, poison: 0, frost: 0, comboCount: 0, damageDealt: 0,
    abilityCooldown: 0, cardsPlayed: 0,
  };
}

export function createBattle(options = {}) {
  const harbor = options.harbor ?? harborByIndex(options.harborIndex ?? 410);
  const seed = options.seed ?? harbor.seed;
  const rng = mulberry32(seed);
  const relics = options.relics ?? [];
  const enemyCaptain = captainByIndex(harbor.captainIndex);
  const weather = weatherByIndex(harbor.weatherIndex);
  const playerDeck = shuffle(buildDeck(rng, 'tide'), rng);
  const enemyDeck = shuffle(buildDeck(rng, harbor.suit), rng);
  const playerHull = START_HULL + relicBonus(relics, 'hull');
  const state = {
    harbor, weather, relics, seed, rng,
    round: 1, tideDir: harbor.tidePhase, phase: 'draft',
    table: [0, 1, 2, 3].map(() => ({ player: null, enemy: null, ashFed: false })),
    // Ash left by burned twins, one counter per suit. The compass slot
    // bearing a suit's affinity rotates every round; playing that suit
    // onto its ash slot spends ASH_IGNITE (2) ash (see playCard).
    ash: { tide: 0, ember: 0, root: 0, gale: 0 },
    ashSpent: 0,
    // The active ghost twin: { uid, rank, suit } of the last burned
    // mirror, or null before the first draft. ghostsRaised counts every
    // haunting; ghostTaxPaid totals extra energy the foe actually paid.
    ghost: null, ghostsRaised: 0, ghostTaxPaid: 0,
    player: makeSide(PLAYER_CAPTAIN, playerHull, playerDeck),
    enemy: makeSide(enemyCaptain, harbor.enemyHull + enemyCaptain.hullBonus + 2, enemyDeck),
    draftPair: [], burnedCard: null, burnPile: [], log: [], logSeq: 0,
    winner: null, lastEvents: [], turnTimer: 45, comboBest: 0,
    gold: options.gold ?? 0, totalDamage: 0,
  };
  state.player.shield = relicBonus(relics, 'shield');
  drawCards(state, 'player', HAND_SIZE - 1 + relicBonus(relics, 'draw'));
  drawCards(state, 'enemy', HAND_SIZE);
  offerDraft(state);
  addLog(state, `⚓ ${harbor.code} ${harbor.name} — ${enemyCaptain.fullName} ` +
    `(${enemyCaptain.sigil}) holds the table. Weather: ${weather.name}.`);
  addLog(state, `⟳ Twin draft: keep one mirror card, the other burns — ` +
    `its ash arms the turning table, its GHOST taxes the foe's open hand, ` +
    `and ${enemyCaptain.name} gains +1 shield.`);
  return state;
}

export function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function addLog(state, text) {
  state.logSeq += 1;
  state.log.push({ n: state.logSeq, round: state.round, text });
  if (state.log.length > 90) state.log.splice(0, state.log.length - 90);
  return text;
}

export function drawCards(state, sideName, count) {
  const side = state[sideName];
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (side.deck.length === 0) {
      if (side.discard.length === 0) break;
      side.deck = shuffle(side.discard, state.rng);
      side.discard = [];
      addLog(state, `↻ ${side.captain.name} reshuffles the discard into a fresh deck.`);
    }
    const uid = side.deck.pop();
    side.hand.push(uid);
    drawn.push(uid);
  }
  return drawn;
}

// The twin is a genuine mirror from the 288-card catalogue: same rank,
// opposite suit (Tide<->Root, Ember<->Gale), same epithet when that exact
// card is not already in the player's hand, on the table, or burned. If
// the mirror sits in the player's deck or discard it is pulled out of
// there, so the catalogue card can never exist twice in the player's
// zones; if the exact epithet is unavailable, the next epithet of the
// same rank and opposite suit mirrors instead.
export function mirrorOf(state, uid) {
  const card = CARD_BY_UID[uid];
  const suitIndex = SUITS.findIndex((s) => s.id === card.suit);
  const opposite = SUITS[(suitIndex + 2) % SUITS.length];
  const ownEpithet = uid.split('-')[2];
  const epithetOrder = [ownEpithet,
    ...EPITHETS.map((e) => e.id).filter((id) => id !== ownEpithet)];
  const locked = new Set([
    ...state.player.hand,
    ...state.burnPile,
    ...state.table.map((cell) => cell.player).filter(Boolean),
  ]);
  for (const epithet of epithetOrder) {
    const mirrorUid = `${opposite.id}-${card.rank}-${epithet}`;
    if (locked.has(mirrorUid)) continue;
    for (const zone of [state.player.deck, state.player.discard]) {
      const at = zone.indexOf(mirrorUid);
      if (at >= 0) zone.splice(at, 1);
    }
    return mirrorUid;
  }
  return null;
}

export function offerDraft(state) {
  const a = peekDraw(state, 'player');
  if (!a) {
    // Deck and discard both exhausted (burned twins never come back):
    // no draft this round rather than a softlocked draft phase.
    state.draftPair = [];
    state.phase = 'play';
    return state.draftPair;
  }
  const b = mirrorOf(state, a);
  state.draftPair = [a, b].filter(Boolean);
  state.phase = 'draft';
  return state.draftPair;
}

function peekDraw(state, sideName) {
  const side = state[sideName];
  if (side.deck.length === 0 && side.discard.length > 0) {
    side.deck = shuffle(side.discard, state.rng);
    side.discard = [];
  }
  return side.deck.pop() ?? null;
}

// Extra energy the active ghost charges one card. Only the enemy pays:
// the ghost is the player's burned twin, haunting the hand the player
// can see. Rank match is the whole trigger — suit does not matter, so
// either mirror of a pair taxes the same rank and the draft choice is
// about which suit's ash to bank versus which card to keep, while the
// tax itself lands on whatever the foe is holding at that rank.
export function ghostTaxFor(state, sideName, card) {
  if (sideName !== 'enemy' || !state.ghost) return 0;
  return card.rank === state.ghost.rank ? GHOST_TAX : 0;
}

// Uids in the foe's open hand currently carrying the ghost tax.
export function ghostTaxedUids(state) {
  if (!state.ghost) return [];
  return state.enemy.hand.filter(
    (uid) => CARD_BY_UID[uid].rank === state.ghost.rank);
}

// Twin draft: keep one, the mirror burns and shields the enemy. The
// burned twin goes to the burn pile and leaves the deck for good — it
// never enters the discard, so a reshuffle can never draw it again.
// Its ghost replaces any older ghost and starts taxing at once, in the
// same round's enemy turn.
export function chooseDraft(state, pickIndex) {
  if (state.phase !== 'draft' || state.winner) return null;
  const kept = state.draftPair[pickIndex];
  const burned = state.draftPair[1 - pickIndex];
  if (!kept) return null;
  state.player.hand.push(kept);
  state.burnedCard = burned;
  if (burned) {
    const burnedCard = CARD_BY_UID[burned];
    state.enemy.shield += 1;
    state.burnPile.push(burned);
    // Ash chain step 1: the burned twin's suit leaves ash on the table.
    state.ash[burnedCard.suit] = Math.min(ASH_CAP, state.ash[burnedCard.suit] + 1);
    // Ghost chain step 1: the burned twin haunts the foe's open hand.
    // The newest ghost replaces the old one outright — only one rank is
    // ever taxed, and it is taxed from this round's enemy turn onward.
    state.ghost = { uid: burned, rank: burnedCard.rank, suit: burnedCard.suit };
    state.ghostsRaised += 1;
    const taxedNow = ghostTaxedUids(state).length;
    addLog(state, `🔥 Twin draft: kept ${CARD_BY_UID[kept].name}; mirror ` +
      `${burnedCard.name} BURNED forever → burn pile ${state.burnPile.length}, ` +
      `foe +1 shield (now ${state.enemy.shield}), and ${burnedCard.suit} ash ` +
      `rises to ${state.ash[burnedCard.suit]} on the turning table.`);
    addLog(state, `☠ GHOST TWIN: the burned rank-${burnedCard.rank} twin ` +
      `haunts ${state.enemy.captain.name}'s open hand — every foe ` +
      `rank-${burnedCard.rank} card costs +${GHOST_TAX}◆ energy` +
      `${taxedNow ? ` (${taxedNow} taxed right now)` : ' (none held yet)'}` +
      ` until the next twin burns.`);
  }
  state.draftPair = [];
  state.phase = 'play';
  return kept;
}

export function energyForRound(round, relics = []) {
  const base = Math.min(6, 3 + Math.floor((round - 1) / 2));
  return base + (round % 3 === 0 ? relicBonus(relics, 'energy') : 0);
}

export function cardCost(state, sideName, card) {
  let cost = card.cost;
  if (state.weather.name === 'Howling Crosswind' && card.suit === 'gale') cost -= 1;
  if (state.weather.name === 'Tailwind' && state[sideName].cardsPlayed === 0) cost -= 1;
  // The ghost tax rides on top of weather discounts and is never
  // discounted away: a taxed card always costs one more than it would.
  return Math.max(0, cost) + ghostTaxFor(state, sideName, card);
}

export function legalPlays(state, sideName) {
  const side = state[sideName];
  const plays = [];
  side.hand.forEach((uid, handIndex) => {
    const card = CARD_BY_UID[uid];
    if (cardCost(state, sideName, card) > side.energy) return;
    for (let slot = 0; slot < 4; slot += 1) {
      if (!state.table[slot][sideName]) plays.push({ handIndex, uid, slot });
    }
  });
  return plays;
}

export function playCard(state, sideName, handIndex, slot) {
  const side = state[sideName];
  const foe = state[sideName === 'player' ? 'enemy' : 'player'];
  const uid = side.hand[handIndex];
  if (!uid || state.table[slot][sideName] || state.winner) return null;
  const card = CARD_BY_UID[uid];
  const cost = cardCost(state, sideName, card);
  if (cost > side.energy) return null;
  side.energy -= cost;
  side.hand.splice(handIndex, 1);
  state.table[slot][sideName] = uid;
  side.cardsPlayed += 1;
  const events = [{ type: 'play', side: sideName, uid, slot }];
  // Ghost chain step 2: a taxed foe card that still gets played pays
  // the extra energy into the haunting — counted so the end screen and
  // the log can show exactly what the ghost collected.
  const taxPaid = ghostTaxFor(state, sideName, card);
  if (taxPaid > 0) {
    state.ghostTaxPaid += taxPaid;
    events.push({ type: 'ghost-tax', side: sideName, uid, amount: taxPaid });
  }
  // Ash chain step 2: the slot bearing your card's suit affinity is that
  // suit's ash slot, and it rotates with the table. Playing the suit onto
  // its own ash slot with ASH_IGNITE ash banked ignites it: the ash is
  // spent for +2 attack this resolve, and your captain
  // recharges a round sooner. Banking two ash of one suit means burning
  // that suit twice — and shielding the foe twice — first.
  if (sideName === 'player' && slotSuit(slot, state.tideDir) === card.suit &&
      state.ash[card.suit] >= ASH_IGNITE) {
    state.ash[card.suit] -= ASH_IGNITE;
    state.ashSpent += 1;
    state.table[slot].ashFed = true;
    if (side.abilityCooldown > 0) side.abilityCooldown -= 1;
    events.push({ type: 'ash', side: sideName, suit: card.suit, slot });
    addLog(state, `✦ ASH-FED: ${card.name} lands on the ${card.suit} ash slot ` +
      `→ +${ASH_ATTACK}⚔ and your captain recharges sooner ` +
      `(${card.suit} ash left ${state.ash[card.suit]}).`);
  }
  applyOnPlay(state, sideName, card, events);
  const affinity = slotSuit(slot, state.tideDir) === card.suit;
  const tideSlot = slot === state.tideDir;
  addLog(state, `${sideName === 'player' ? '◆ You' : '◇ Foe'} play ${card.name} ` +
    `[${cost}◆ ${card.attack}⚔ ${card.guard}⛨] to ${SLOT_NAMES[slot]}` +
    `${tideSlot ? ' on the TIDE ARROW' : ''}${affinity ? ' · suit affinity!' : ''}` +
    `${taxPaid > 0 ? ` · ☠ GHOST TAX +${taxPaid}◆ paid (rank-${state.ghost.rank} haunting)` : ''}.`);
  void foe;
  checkWinner(state);
  return events;
}

function applyOnPlay(state, sideName, card, events) {
  const side = state[sideName];
  const foe = state[sideName === 'player' ? 'enemy' : 'player'];
  const relics = sideName === 'player' ? state.relics : [];
  switch (card.ability) {
    case 'aegis': {
      const gain = 3 + relicBonus(relics, 'shieldgain') +
        (state.weather.name === 'Still Water' ? 1 : 0);
      side.shield += gain;
      events.push({ type: 'shield', side: sideName, amount: gain });
      break;
    }
    case 'mend': {
      const heal = 2 + relicBonus(relics, 'heal') +
        (state.weather.name === 'Pollen Drift' ? 1 : 0);
      side.hull = Math.min(side.maxHull, side.hull + heal);
      events.push({ type: 'heal', side: sideName, amount: heal });
      break;
    }
    case 'draw': {
      const extra = state.weather.name === 'Verdant Surge' ? 1 : 0;
      drawCards(state, sideName, 1 + extra);
      events.push({ type: 'draw', side: sideName, amount: 1 + extra });
      break;
    }
    case 'shatter': {
      const breakAmt = 4 + (state.weather.name === 'Forge Wind' ? 2 : 0);
      const broken = Math.min(foe.shield, breakAmt);
      foe.shield -= broken;
      events.push({ type: 'shatter', side: sideName, amount: broken });
      break;
    }
    default:
      break;
  }
}

export function effectiveAttack(state, sideName, uid, slot) {
  const card = CARD_BY_UID[uid];
  const foeUid = state.table[slot][sideName === 'player' ? 'enemy' : 'player'];
  let atk = card.attack;
  if (sideName === 'player') atk += relicBonus(state.relics, 'attack');
  if (state.weather.suit === card.suit && state.weather.strength >= 1 &&
      ['Glass Calm', 'Ember Squall', 'Gale Shear'].includes(state.weather.name)) atk += 1;
  if (state.weather.name === 'Blood Moon' && card.suit === 'ember') atk += 2;
  if (slotSuit(slot, state.tideDir) === card.suit) atk += 2;
  if (sideName === 'player' && state.table[slot].ashFed) atk += ASH_ATTACK;
  if (slot === state.tideDir) {
    atk += 2 + (sideName === 'player' ? relicBonus(state.relics, 'tide') : 0);
    if (state.weather.name === 'King Tide') atk += 2;
    if (card.ability === 'surge') atk += 3;
  }
  if (foeUid && suitBeats(card.suit, CARD_BY_UID[foeUid].suit)) atk += 2;
  return atk;
}

export function effectiveGuard(state, sideName, uid) {
  const card = CARD_BY_UID[uid];
  let guard = card.guard;
  if (sideName === 'player') guard += relicBonus(state.relics, 'guard');
  if (card.ability === 'bulwark') {
    guard += 3 + (state.weather.name === 'Deep Roots' ? 2 : 0);
  }
  if (state.weather.name === 'Root Mist' && card.suit === 'root') guard += 1;
  if (state.weather.name === 'Thorn Rain' && card.suit === 'root') guard += 2;
  return guard;
}

// Combo scan over one side's four compass slots.
export function findCombos(state, sideName) {
  const placed = [];
  state.table.forEach((cell, slot) => {
    if (cell[sideName]) placed.push({ slot, card: CARD_BY_UID[cell[sideName]] });
  });
  const combos = [];
  const suitCounts = {};
  for (const { card } of placed) {
    const weight = card.ability === 'echo'
      ? (state.weather.name === 'Star Gale' ? 3 : 2) : 1;
    suitCounts[card.suit] = (suitCounts[card.suit] ?? 0) + weight;
  }
  for (const [suit, count] of Object.entries(suitCounts)) {
    if (count >= 3) combos.push({ id: 'triple', suit, damage: 5, label: `${suit} TRIPLE` });
    else if (count === 2) combos.push({ id: 'pair', suit, damage: 2, label: `${suit} pair` });
  }
  const ranks = [...new Set(placed.map((p) => p.card.rank))].sort((a, b) => a - b);
  for (let i = 0; i + 2 < ranks.length; i += 1) {
    if (ranks[i + 1] === ranks[i] + 1 && ranks[i + 2] === ranks[i] + 2) {
      combos.push({ id: 'sequence', damage: 4, label: `sequence ${ranks[i]}-${ranks[i + 2]}` });
      break;
    }
  }
  for (const [a, b] of [[0, 2], [1, 3]]) {
    const ca = state.table[a][sideName];
    const cb = state.table[b][sideName];
    if (ca && cb && CARD_BY_UID[ca].rank === CARD_BY_UID[cb].rank) {
      const bonus = state.weather.name === 'The Turning' ? 3 : 0;
      combos.push({ id: 'twin-mirror', damage: 6 + bonus,
        label: `TWIN MIRROR rank ${CARD_BY_UID[ca].rank}` });
    }
  }
  return combos;
}

function dealDamage(state, targetName, raw, events, source) {
  const target = state[targetName];
  const absorbed = Math.min(target.shield, raw);
  target.shield -= absorbed;
  const hullDamage = raw - absorbed;
  target.hull -= hullDamage;
  const attacker = state[targetName === 'player' ? 'enemy' : 'player'];
  attacker.damageDealt += hullDamage;
  attacker.score += hullDamage * 10;
  events.push({ type: 'damage', side: targetName, amount: hullDamage,
    absorbed, source });
  return hullDamage;
}

// Resolve the whole rotating table, then tick status, then turn the tide.
// Mirror-shatter pre-pass: a twin mirror breaks the shield the burned
// twins fed the foe BEFORE any slot attack lands, measured against the
// foe's shield at the start of the resolve — otherwise slot attacks and
// pair/sequence combos erode that shield first and the shatter almost
// never fires (9 times in 1,000 greedy games before this pre-pass).
export function resolveRound(state) {
  const events = [];
  for (const sideName of ['player', 'enemy']) {
    const foeName = sideName === 'player' ? 'enemy' : 'player';
    for (const combo of findCombos(state, sideName)) {
      if (combo.id !== 'twin-mirror' || state[foeName].shield <= 0) continue;
      const broken = Math.min(MIRROR_SHIELD_BREAK, state[foeName].shield);
      state[foeName].shield -= broken;
      events.push({ type: 'shatter', side: sideName, amount: broken });
      addLog(state, `✦ TWIN MIRROR shatters ${broken} shield the burned twins fed, before the slots strike.`);
    }
  }
  for (let slot = 0; slot < 4; slot += 1) {
    for (const sideName of ['player', 'enemy']) {
      const uid = state.table[slot][sideName];
      if (!uid) continue;
      const card = CARD_BY_UID[uid];
      const foeName = sideName === 'player' ? 'enemy' : 'player';
      const foeUid = state.table[slot][foeName];
      let atk = effectiveAttack(state, sideName, uid, slot);
      let guard = (foeUid ? effectiveGuard(state, foeName, foeUid) : 1) + 2; // table rail guard
      if (card.ability === 'pierce') {
        guard = Math.max(0, guard - 3 - (state.weather.name === 'Low Water' ? 2 : 0));
      }
      const dealt = dealDamage(state, foeName, Math.max(0, atk - guard),
        events, `${card.name}@${SLOT_NAMES[slot]}`);
      if (dealt > 0) {
        addLog(state, `⚔ ${SLOT_NAMES[slot]}: ${card.name} strikes for ${atk}` +
          `${guard ? ` through ${guard} guard` : ''} → ${dealt} hull damage.`);
      }
      if (card.ability === 'leech' && dealt > 0) {
        const heal = Math.floor(dealt / 4) *
          (state.weather.name === 'Ember Calm' ? 2 : 1);
        if (heal > 0) {
          state[sideName].hull = Math.min(state[sideName].maxHull,
            state[sideName].hull + heal);
          events.push({ type: 'heal', side: sideName, amount: heal });
        }
      }
      applyResolveAbility(state, sideName, card, events);
      void atk;
    }
  }
  for (const sideName of ['player', 'enemy']) {
    const combos = findCombos(state, sideName);
    const foeName = sideName === 'player' ? 'enemy' : 'player';
    for (const combo of combos) {
      // Ash chain step 3 already ran in the mirror-shatter pre-pass
      // above; here the twin mirror's own damage lands.
      let damage = combo.damage;
      if (sideName === 'player') damage += relicBonus(state.relics, 'combo');
      if (state.weather.name === 'Golden Hour') damage += 1;
      dealDamage(state, foeName, damage, events, combo.label);
      state[sideName].comboCount += 1;
      state.comboBest = Math.max(state.comboBest, damage);
      addLog(state, `✦ COMBO ${combo.label}: ${damage} damage to ` +
        `${sideName === 'player' ? 'the enemy captain' : 'you'}.`);
      events.push({ type: 'combo', side: sideName, label: combo.label, amount: damage });
    }
  }
  tickStatus(state, events);
  clearTable(state);
  checkWinner(state);
  if (!state.winner) advanceRound(state);
  state.lastEvents = events;
  return events;
}

function applyResolveAbility(state, sideName, card, events) {
  const foe = state[sideName === 'player' ? 'enemy' : 'player'];
  if (card.ability === 'burn') {
    const amount = 2 + (sideName === 'player' ? relicBonus(state.relics, 'burn') : 0) +
      (state.weather.name === 'Blood Moon' ? 1 : 0);
    foe.burn += amount;
    events.push({ type: 'burn', side: sideName === 'player' ? 'enemy' : 'player', amount });
  }
  if (card.ability === 'poison') {
    foe.poison += state.weather.name === 'Old Forest Fog' ? 4 : 3;
    events.push({ type: 'poison', side: sideName === 'player' ? 'enemy' : 'player', amount: 3 });
  }
  if (card.ability === 'frost') {
    foe.frost += 1 + (state.weather.name === 'Ice Front' ? 1 : 0);
    events.push({ type: 'frost', side: sideName === 'player' ? 'enemy' : 'player', amount: 1 });
  }
}

function tickStatus(state, events) {
  for (const sideName of ['player', 'enemy']) {
    const side = state[sideName];
    if (state.weather.name === 'Ash Fall') side.burn += 1;
    if (side.burn > 0) {
      const tick = state.weather.name === 'Cinder Storm' ? side.burn * 2 : side.burn;
      dealDamage(state, sideName, tick, events, 'burn');
      addLog(state, `🔥 ${side.captain.name} burns for ${tick}.`);
      side.burn = Math.max(0, side.burn - 1);
    }
    if (side.poison > 0) {
      dealDamage(state, sideName, 1, events, 'poison');
      addLog(state, `☠ Poison bites ${side.captain.name} for 1 (${side.poison - 1} rounds left).`);
      side.poison -= 1;
    }
  }
}

function clearTable(state) {
  for (const cell of state.table) {
    cell.ashFed = false;
    if (cell.player) state.player.discard.push(cell.player);
    if (cell.enemy) state.enemy.discard.push(cell.enemy);
    cell.player = null;
    cell.enemy = null;
  }
}

function advanceRound(state) {
  state.round += 1;
  const turns = state.weather.name === 'Maelstrom' ? 2 : 1;
  state.tideDir = (state.tideDir + turns) % 4;
  for (const sideName of ['player', 'enemy']) {
    const side = state[sideName];
    side.maxEnergy = energyForRound(state.round,
      sideName === 'player' ? state.relics : []);
    side.energy = Math.max(1, side.maxEnergy - side.frost);
    if (side.frost > 0) {
      addLog(state, `❄ Frost: ${side.captain.name} starts with ${side.energy} energy.`);
      side.frost = 0;
    }
    side.cardsPlayed = 0;
    if (side.abilityCooldown > 0) side.abilityCooldown -= 1;
    while (side.hand.length < HAND_SIZE - 1) drawCards(state, sideName, 1);
  }
  drawCards(state, 'enemy', 1);
  addLog(state, `⟳ Round ${state.round}: the twin table turns 90°. Tide arrow ` +
    `now points ${SLOT_NAMES[state.tideDir]}; ${slotSuit(state.tideDir, state.tideDir)} ` +
    `affinity rides the arrow. Energy ${state.player.energy}.`);
  offerDraft(state);
}

export function useCaptainAbility(state, sideName) {
  const side = state[sideName];
  const foeName = sideName === 'player' ? 'enemy' : 'player';
  const foe = state[foeName];
  if (side.abilityCooldown > 0 || state.winner) return null;
  const events = [{ type: 'captain', side: sideName, ability: side.captain.ability }];
  switch (side.captain.ability) {
    case 'broadside': dealDamage(state, foeName, 4, events, 'Broadside'); break;
    case 'patch': side.hull = Math.min(side.maxHull, side.hull + 5); break;
    case 'ward': side.shield += 6; break;
    case 'kindle': dealDamage(state, foeName, 3, events, 'Kindle'); foe.burn += 2; break;
    case 'siphon': {
      const stolen = Math.min(3, foe.shield);
      foe.shield -= stolen; side.shield += stolen + 1; break;
    }
    case 'rally': drawCards(state, sideName, 2); side.energy += 1; break;
    case 'frostbell': foe.frost += 2; break;
    case 'venom': foe.poison += 3; break;
    case 'mirror': side.shield += foe.shield + 2; break;
    default: break;
  }
  const relicCut = sideName === 'player' ? relicBonus(state.relics, 'captain') : 0;
  side.abilityCooldown = Math.max(1, side.captain.cooldown - relicCut);
  addLog(state, `${side.captain.sigil} ${side.captain.name} unleashes ` +
    `${side.captain.abilityName}: ${side.captain.abilityText}.`);
  checkWinner(state);
  return events;
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.hull <= 0 && state.player.hull <= 0) {
    state.winner = state.player.hull >= state.enemy.hull ? 'player' : 'enemy';
  } else if (state.enemy.hull <= 0) state.winner = 'player';
  else if (state.player.hull <= 0) state.winner = 'enemy';
  if (state.winner) {
    state.phase = 'ended';
    addLog(state, state.winner === 'player'
      ? `🏆 ${state.harbor.name} is yours. The tide table stops turning.`
      : `☠ ${state.enemy.captain.name} keeps ${state.harbor.name}. The table turns without you.`);
  }
  return state.winner;
}

export function battleSummary(state) {
  return {
    winner: state.winner, rounds: state.round,
    playerHull: state.player.hull, enemyHull: state.enemy.hull,
    playerScore: state.player.score, enemyScore: state.enemy.score,
    combos: state.player.comboCount, bestCombo: state.comboBest,
    twinsBurned: state.burnPile.length, ashSpent: state.ashSpent,
    ghostsRaised: state.ghostsRaised, ghostTaxPaid: state.ghostTaxPaid,
    damageDealt: state.player.damageDealt,
    cardsPlayed: state.player.cardsPlayed,
  };
}
