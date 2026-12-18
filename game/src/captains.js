// The 36 captains, 24 weathers and 72 relics of the Tideturn chart.
// Each captain owns a sigil and a cooldown ability the AI really fires.
const CAPTAIN_NAMES = [
  'Mara Vane', 'Old Tiber', 'Sister Wrack', 'Fenwick Low', 'Ilsa Marrow', 'Captain Quill',
  'Bram Salt', 'Yuna Reef', 'Hollis Grey', 'Petra Voss', 'Nico Thal', 'Agnes Brine',
  'Rook Delmar', 'Sable Ines', 'Tobias Fenn', 'Lira Ost', 'Garrick Hale', 'Mina Sorrel',
  'Dario Flint', 'Opal Ren', 'Cassian Moor', 'Hester Vale', 'Jonah Pell', 'Runa Skerry',
  'Emil Dross', 'Tamsin Wold', 'Viktor Ash', 'Noor Haddad', 'Silas Crane', 'Freya Lind',
  'Omar Bex', 'Clara Thist', 'Henrik Vaal', 'Iris Kamal', 'Roland Pyke', 'The Tideking',
];

const CAPTAIN_TITLES = [
  'the Unpaid', 'of the Ninth Bell', 'the Reef-Witch', 'the Quiet', 'the Drowned',
  'the Cartographer', 'the Salt-Eater', 'of Glass Harbours', 'the Pale', 'the Iron Widow',
  'the Deep Reader', 'the Storm Ledger', 'the Crow', 'the Velvet Knife', 'the Lantern',
  'of the Low Water', 'the Anchorite', 'the Gull Prophet', 'the Furnace', 'the Pearl Thief',
  'the Moor-King', 'the Ashen', 'the Ferryman', 'the Skerry Wolf', 'the Wreck Baron',
  'the Thorn Admiral', 'the Cinder Saint', 'the Monsoon', 'the Crane', 'the Frost Jarl',
  'the Coin Diver', 'the Thistle', 'the Vaal', 'the Iris', 'the Pike', 'Himself',
];

const SIGILS = ['⚓', '☠', '♆', '⚜', '☾', '✵', '♞', '⚔', '☄', '♜', '⚱', '✧',
  '♟', '☀', '⚕', '♛', '✦', '☽', '⚖', '♝', '✚', '☗', '⚙', '♚',
  '✿', '☂', '⚑', '♠', '✈', '☘', '⚜', '♣', '✪', '☯', '⚡', '♆'];

export const CAPTAIN_ABILITIES = [
  { id: 'broadside', name: 'Broadside', text: 'Deal 4 damage through shield', cooldown: 3 },
  { id: 'patch', name: 'Patch the Hull', text: 'Restore 5 hull', cooldown: 3 },
  { id: 'ward', name: 'Raise the Ward', text: 'Gain 6 shield', cooldown: 3 },
  { id: 'kindle', name: 'Kindle', text: 'Burn the foe for 3, +2 burn', cooldown: 4 },
  { id: 'siphon', name: 'Siphon', text: 'Steal 3 shield from the foe', cooldown: 3 },
  { id: 'rally', name: 'Rally', text: 'Draw 2 cards, gain 1 energy', cooldown: 4 },
  { id: 'frostbell', name: 'Frost Bell', text: 'Foe loses 2 energy next round', cooldown: 4 },
  { id: 'venom', name: 'Venom Tide', text: 'Poison the foe for 3 rounds', cooldown: 4 },
  { id: 'mirror', name: 'Mirror Wake', text: 'Copy the foe shield, gain 2', cooldown: 4 },
];

const CAPTAIN_SUITS = ['tide', 'ember', 'root', 'gale'];

export const CAPTAINS = CAPTAIN_NAMES.map((name, i) => {
  const ability = CAPTAIN_ABILITIES[i % CAPTAIN_ABILITIES.length];
  return {
    index: i,
    name,
    title: CAPTAIN_TITLES[i],
    fullName: `${name}, ${CAPTAIN_TITLES[i]}`,
    sigil: SIGILS[i],
    suit: CAPTAIN_SUITS[i % 4],
    ability: ability.id,
    abilityName: ability.name,
    abilityText: ability.text,
    cooldown: ability.cooldown,
    aggression: 0.35 + ((i * 37) % 60) / 100,
    hullBonus: Math.floor(i / 9),
  };
});

export const PLAYER_CAPTAIN = {
  index: -1, name: 'You, the Tideturner', title: 'keeper of the twin table',
  fullName: 'You, the Tideturner', sigil: '⟳', suit: 'tide',
  ability: 'broadside', abilityName: 'Broadside',
  abilityText: 'Deal 4 damage through shield', cooldown: 3,
  aggression: 0.5, hullBonus: 0,
};

const WEATHER_ROWS = [
  ['Glass Calm', 'tide', 1, 'Tide cards +1 attack'],
  ['Ember Squall', 'ember', 1, 'Ember cards +1 attack'],
  ['Root Mist', 'root', 1, 'Root cards +1 guard'],
  ['Gale Shear', 'gale', 1, 'Gale cards +1 attack'],
  ['Blood Moon', 'ember', 2, 'Ember cards +2 attack, burn +1'],
  ['King Tide', 'tide', 2, 'Tide slot bonus doubled'],
  ['Thorn Rain', 'root', 2, 'Root cards +2 guard'],
  ['Howling Crosswind', 'gale', 2, 'Gale cards cost 1 less'],
  ['Ash Fall', 'ember', 1, 'Both captains take 1 burn a round'],
  ['Still Water', 'tide', 1, 'Shield gains +1'],
  ['Pollen Drift', 'root', 1, 'Healing +1'],
  ['Tailwind', 'gale', 1, 'First card each round costs 1 less'],
  ['Maelstrom', 'tide', 2, 'Table rotates twice as fast'],
  ['Cinder Storm', 'ember', 2, 'Burn ticks twice as hard'],
  ['Old Forest Fog', 'root', 1, 'Poison lasts 1 round longer'],
  ['Ice Front', 'gale', 1, 'Frost drains 1 extra energy'],
  ['Golden Hour', 'tide', 1, 'Combos pay +1 damage'],
  ['Forge Wind', 'ember', 1, 'Shatter breaks 2 extra shield'],
  ['Deep Roots', 'root', 2, 'Bulwark guard +2'],
  ['Star Gale', 'gale', 2, 'Echo counts triple for combos'],
  ['Low Water', 'tide', 1, 'Pierce ignores 2 extra guard'],
  ['Ember Calm', 'ember', 1, 'Leech heals double'],
  ['Verdant Surge', 'root', 1, 'Draw effects draw +1'],
  ['The Turning', 'gale', 2, 'Twin mirror combo +3 damage'],
];

export const WEATHERS = WEATHER_ROWS.map(([name, suit, strength, text], i) => ({
  index: i, name, suit, strength, text,
  icon: { tide: '≋', ember: '♨', root: '♧', gale: '≫' }[suit],
}));

const RELIC_ADJECTIVES = ['Brass', 'Salted', 'Cinder', 'Velvet', 'Iron', 'Pearl',
  'Thorn', 'Storm', 'Gilded', 'Hollow', 'Amber', 'Silent'];
const RELIC_NOUNS = ['Compass', 'Bell', 'Anchor', 'Lantern', 'Key', 'Mirror'];
export const RELIC_EFFECTS = [
  { id: 'hull', name: '+4 starting hull', value: 4 },
  { id: 'shield', name: '+3 shield each battle', value: 3 },
  { id: 'energy', name: '+1 energy every 3rd round', value: 1 },
  { id: 'combo', name: 'Combos deal +1 damage', value: 1 },
  { id: 'tide', name: 'Tide slot bonus +1', value: 1 },
  { id: 'burn', name: 'Your burn ticks +1', value: 1 },
  { id: 'guard', name: 'Your cards +1 guard', value: 1 },
  { id: 'attack', name: 'Your cards +1 attack', value: 1 },
  { id: 'heal', name: 'Healing +1', value: 1 },
  { id: 'draw', name: 'Start with +1 card', value: 1 },
  { id: 'shieldgain', name: 'Shield gains +1', value: 1 },
  { id: 'captain', name: 'Captain ability recharges 1 faster', value: 1 },
];

export const RELICS = [];
for (let a = 0; a < RELIC_ADJECTIVES.length; a += 1) {
  for (let n = 0; n < RELIC_NOUNS.length; n += 1) {
    const effect = RELIC_EFFECTS[(a * 5 + n * 7) % RELIC_EFFECTS.length];
    RELICS.push({
      index: RELICS.length,
      name: `${RELIC_ADJECTIVES[a]} ${RELIC_NOUNS[n]}`,
      icon: ['🧭', '🔔', '⚓', '🏮', '🗝', '🪞'][n],
      effect: effect.id,
      effectName: effect.name,
      value: effect.value,
    });
  }
}

export function relicBonus(relics, effectId) {
  return relics.filter((r) => r.effect === effectId)
    .reduce((sum, r) => sum + r.value, 0);
}

export function captainByIndex(index) {
  return CAPTAINS[((index % CAPTAINS.length) + CAPTAINS.length) % CAPTAINS.length];
}

export function weatherByIndex(index) {
  return WEATHERS[((index % WEATHERS.length) + WEATHERS.length) % WEATHERS.length];
}
