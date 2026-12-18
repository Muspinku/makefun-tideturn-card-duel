// TIDETURN card catalogue: 4 suits x 12 ranks x 6 epithets = 288 unique cards.
// Every card in every deck, draft and hand is drawn from this catalogue.
export const SUITS = [
  { id: 'tide', name: 'Tide', glyph: '≋', color: '#27e0d4', deep: '#0b4f5c', beats: 'ember',
    motto: 'The sea always collects', art: 'wave' },
  { id: 'ember', name: 'Ember', glyph: '♨', color: '#ff9a3d', deep: '#6e2410', beats: 'root',
    motto: 'Burn first, bargain later', art: 'flame' },
  { id: 'root', name: 'Root', glyph: '♧', color: '#7ee787', deep: '#17451f', beats: 'gale',
    motto: 'Nothing moves the old wood', art: 'root' },
  { id: 'gale', name: 'Gale', glyph: '≫', color: '#c9a7ff', deep: '#37235e', beats: 'tide',
    motto: 'Gone before the bell', art: 'wind' },
];

export const SUIT_BY_ID = Object.fromEntries(SUITS.map((s) => [s.id, s]));

export const RANK_NAMES = [
  'Spark', 'Page', 'Sailor', 'Warden', 'Duelist', 'Oracle',
  'Corsair', 'Herald', 'Marshal', 'Admiral', 'Leviathan', 'Tideking',
];

export const EPITHETS = [
  { id: 'brine', name: 'of the Brine', atk: 0, guard: 1, cost: 0 },
  { id: 'ash', name: 'of Ashes', atk: 1, guard: 0, cost: 0 },
  { id: 'thorns', name: 'of Thorns', atk: 0, guard: 2, cost: 1 },
  { id: 'bells', name: 'of Bells', atk: 1, guard: 1, cost: 1 },
  { id: 'deep', name: 'of the Deep', atk: 2, guard: 0, cost: 1 },
  { id: 'dawn', name: 'of First Dawn', atk: 1, guard: 2, cost: 1 },
];

export const ABILITIES = [
  { id: 'burn', name: 'Burn', icon: '🔥', text: 'Scorch foe for 2 at resolve' },
  { id: 'poison', name: 'Poison', icon: '☠', text: 'Poison foe: 1 per round, 3 rounds' },
  { id: 'frost', name: 'Frost', icon: '❄', text: 'Frostbite: foe loses 1 energy' },
  { id: 'aegis', name: 'Aegis', icon: '⛨', text: 'Gain 3 shield when played' },
  { id: 'mend', name: 'Mend', icon: '✚', text: 'Restore 2 hull when played' },
  { id: 'draw', name: 'Chart', icon: '✎', text: 'Draw a card when played' },
  { id: 'pierce', name: 'Pierce', icon: '➶', text: 'Ignores 3 guard at resolve' },
  { id: 'surge', name: 'Surge', icon: '↯', text: '+3 attack on the tide slot' },
  { id: 'bulwark', name: 'Bulwark', icon: '▦', text: '+3 guard while on the table' },
  { id: 'leech', name: 'Leech', icon: '♥', text: 'Heal 1 for each 4 damage dealt' },
  { id: 'shatter', name: 'Shatter', icon: '✦', text: 'Breaks 4 enemy shield' },
  { id: 'echo', name: 'Echo', icon: '◎', text: 'Counts twice for suit combos' },
];

export const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));

// Deterministic catalogue build. Stats grow with rank; epithets bend the
// attack/guard/cost triangle so all 288 cards are genuinely distinct plays.
export function buildCatalogue() {
  const cards = [];
  for (let s = 0; s < SUITS.length; s += 1) {
    for (let rank = 1; rank <= 12; rank += 1) {
      for (let e = 0; e < EPITHETS.length; e += 1) {
        const suit = SUITS[s];
        const epithet = EPITHETS[e];
        const ability = ABILITIES[(rank * 5 + s * 3 + e * 7) % ABILITIES.length];
        const cost = clampCost(Math.ceil(rank / 3) + epithet.cost - (rank <= 2 ? 1 : 0));
        const attack = Math.max(1, Math.round(rank * 0.58) + epithet.atk - (cost >= 4 ? 1 : 0));
        const guard = Math.max(0, Math.round(rank * 0.5) + epithet.guard);
        cards.push({
          uid: `${suit.id}-${rank}-${epithet.id}`,
          index: cards.length,
          suit: suit.id,
          suitName: suit.name,
          glyph: suit.glyph,
          rank,
          rankName: RANK_NAMES[rank - 1],
          epithet: epithet.name,
          name: `${suit.name} ${RANK_NAMES[rank - 1]} ${epithet.name}`,
          shortName: `${RANK_NAMES[rank - 1]} ${epithet.name.replace('of ', '· ')}`,
          cost,
          attack,
          guard,
          ability: ability.id,
          abilityName: ability.name,
          abilityIcon: ability.icon,
          abilityText: ability.text,
          rarity: rank >= 11 ? 'legend' : rank >= 8 ? 'rare' : rank >= 5 ? 'uncommon' : 'common',
          power: attack * 2 + guard + cost,
        });
      }
    }
  }
  return cards;
}

function clampCost(value) {
  return Math.min(5, Math.max(1, value));
}

export const CATALOGUE = buildCatalogue();
export const CARD_BY_UID = Object.fromEntries(CATALOGUE.map((c) => [c.uid, c]));

export function catalogueStats() {
  return {
    total: CATALOGUE.length,
    suits: SUITS.length,
    ranks: RANK_NAMES.length,
    epithets: EPITHETS.length,
    abilities: ABILITIES.length,
    legends: CATALOGUE.filter((c) => c.rarity === 'legend').length,
  };
}

// A battle deck is 36 distinct catalogue cards, weighted toward the
// harbour's favoured suit so each of the 4,096 harbours plays differently.
export function buildDeck(rng, favouredSuit, size = 36) {
  const pool = [];
  for (const card of CATALOGUE) {
    pool.push(card);
    if (card.suit === favouredSuit) pool.push(card);
    if (card.rank <= 6) pool.push(card);
  }
  const picked = new Set();
  const deck = [];
  let guard = 0;
  while (deck.length < size && guard < 4000) {
    guard += 1;
    const card = pool[Math.floor(rng() * pool.length)];
    if (picked.has(card.uid)) continue;
    picked.add(card.uid);
    deck.push(card.uid);
  }
  return deck;
}

export function suitBeats(attackerSuit, defenderSuit) {
  return SUIT_BY_ID[attackerSuit].beats === defenderSuit;
}

export function cardArtSeed(card) {
  let hash = 0;
  for (const ch of card.uid) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash;
}
