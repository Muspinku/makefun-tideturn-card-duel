# TIDETURN v3 — Burn one twin: its ghost taxes the enemy hand you can see, its ash ignites the turning table · 288 Cards, 36 Captains, 4,096 Harbors

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Muspinku/makefun-tideturn-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Muspinku/makefun-tideturn-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Every round you are dealt a pair of mirror twins — same rank, opposite
suits. **Keep one; the other burns forever.** The fire is not free: the
burned twin banks **ash of its suit** on the turning compass table, and
the enemy captain gains **+1 shield** from your loss. But the burned
twin does not leave quietly — its **GHOST TWIN** haunts the enemy's
face-up hand, and every enemy card of the burned twin's rank costs
**+1 energy** until the next twin burns and a new ghost takes its
place. Bank enough ash, play that suit home onto its rotating slot,
and the ash **ignites**.
That one decision — which twin lives, which twin burns — drives the
whole duel across **4,096 harbors** (64×64), drafted from **288 unique
illustrated cards** (4 suits × 12 ranks × 6 epithets), against **36
named captains** with portraits, sigils and cooldown abilities, under
**24 weathers**, claiming **72 relics**. Every number is real game
state: each harbor is a seeded encounter (captain, weather, favoured
suit, tide phase, hull, reward), each card has cost/attack/guard, one
of 12 abilities and its own procedural SVG scene (ship, leviathan,
lighthouse, kraken, whale or storm roc over suit waves, flames, roots
or wind), and clearing a harbor unlocks its neighbours on the chart.

## The ash + ghost chain (the system everything feeds)

1. **Burn** — the twin draft offers a genuine mirror pair (Tide↔Root,
   Ember↔Gale). The twin you refuse goes to the burn pile permanently,
   never reshuffled back, banks **+1 ash of its suit** on the table
   (cap 3), and feeds the foe **+1 shield**. The burn moment freezes
   over the live table: kept twin glowing, burned twin in flames, price
   and ghost labelled.
2. **Ghost** — the burned twin's **GHOST TWIN** haunts the foe's open
   hand from that same round's enemy turn: every foe card sharing the
   ghost's **rank costs +1 energy**, badged **GHOST +1** on the card
   with its true taxed cost in the gem. Only one ghost haunts at a
   time — the next burn replaces it with a new rank. Because the foe
   hand is face-up, the draft screen shows exactly how many foe cards
   the incoming ghost will tax before you commit, and the enemy
   captain prices taxed cards at their true cost, playing around the
   haunting or paying the tax into the battle log. Burn → ghost tax →
   the foe's best rank plays late, weaker, or not at all.
3. **Turn** — the compass table rotates **90° every round**. Each suit's
   ash slot (the slot bearing its affinity) rotates with it, ash pips
   visible on every slot, on the draft disc and in the ash panel. The
   slot under the **tide arrow** grants +2 attack; suit affinity +2.
4. **Ignite** — with **2 ash of one suit banked**, playing that suit
   onto its ash slot spends the ash: **+2 attack** that resolve and
   your **captain ability recharges a round sooner**. Banking two ash
   means burning that suit twice — and shielding the foe twice — first,
   so the draft, the rotation, the card economy and captain timing all
   price each other.
5. **Mirror** — a **twin mirror** combo (same rank in opposite slots,
   +6 damage) **shatters 2 of the shield your burned twins fed the
   foe** at the start of the resolve, before any slot attack lands.
   The price you paid can be clawed back, but only by geometry.

Around the chain: the foe's five cards are **face-up** with readable
rank, cost, attack and guard — ghost-taxed cards badged in lavender —
so every play is a counter you chose;
suit cycle Tide > Ember > Root > Gale > Tide (+2 attack); combos pair
+2, triple +5, rank sequence +4, twin mirror +6; burn, poison and
frost counters tick each round; both captains fire cooldown abilities
(Broadside, Frost Bell, Venom Tide…); weather bends the rules; relics
bend them permanently. Energy starts at 3 and rises as rounds pass;
hull is 34 against a harbor-scaled foe. Win to clear the harbor, take
gold, and claim 1 of 72 relics, each with its own illustration. Lose,
and the chart suggests a neighbour to grow on first.

## Controls

- Mouse: click a hand card, then a compass slot; buttons for draft,
  captain ability, end turn, chart filters and panning.
- Keys: `1`–`5` select card, arrow keys place it (W/N/S/E slots),
  draft with `←`/`→`, `Space` end turn, `C` captain, `H` help,
  `M` mute, `P` pause.
- Synthesised WebAudio (card snaps, burns, combos, a sea-shanty loop),
  burn flames and rising embers, damage floaters, combo banners, a
  rotating tide dial, screen shake, a 45-second tide clock, pause/help
  overlays, restart, and campaign persistence in localStorage.
- No network requests: static files under `game/`, zero dependencies,
  all art generated inline as SVG.

## Balance simulation (full player policies)

`node tools/simulate.mjs` plays 1,000 complete battles per policy
against the real captain AI across the whole 4,096-harbor chart. The
greedy policy reads the ash chain both ways (draft value counts banked
ash and the suit about to ignite; play value chases ignitions) and
reads the ghost off the open hand (a heavy haunting makes tempo —
keeping the cheaper twin and striking while the foe is taxed — worth
more than raw stats). The captain AI prices every card at its true
cost, ghost tax included:

- greedy policy: **531/1000 wins (53.1%)**, average **5.77 rounds**,
  0 softlocks, 0 crashes
- random-legal policy: **0/1000 wins (0.0%)**, average 5.55 rounds,
  0 softlocks, 0 crashes

Skill decides duels: reading the open hand, the tide arrow, combo
geometry, the ash chain and the ghost's tax is the difference between
winning half the chart and winning none of it, while the greedy line
still loses most high-tier harbors until relics accumulate — the
campaign curve the chart is built around.

## Run it

```sh
node serve.ts            # http://localhost:8080
node tools/simulate.mjs  # 2,000-battle balance simulation
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in + dossier
```

Screenshots are deterministic real renders of the game itself:
`?shot=cover|title|win|loss|draft&seed=7` (see `shots.json`). The cover
is the round-4 burn moment frozen over a live table after three full
rounds of real play through the engine and AI, with the new ghost
visibly taxing cards in the foe's open hand.

## Layout

- `game/src/cards.js` — the 288-card catalogue and deck building
- `game/src/captains.js` — 36 captains, 24 weathers, 72 relics
- `game/src/harbors.js` — the 4,096-harbor seeded chart
- `game/src/engine.js` — twin draft, ghost twin tax, ash chain,
  rotating table, combos
- `game/src/ai.js` — captain brain (true-cost pricing, ghost included)
  and simulation player policies
- `game/src/art.js` — procedural SVG scenes: cards, captain portraits,
  relics, the compass disc, harbor scenes
- `game/src/render.js` — illustrated 1280×720 table, draft hero, burn
  moment, chart, end screens
- `game/src/audio.js`, `input.js`, `shots.js`, `app.js` — synth sound,
  keyboard/mouse, screenshot states, campaign shell
- `main.ts` copies `game/` + `screenshots/` to the output and writes
  `dossier.json` via the kit's `buildDossier`; `serve.ts` serves locally.

MIT licensed. Built for the make.fun best-card-game bounty.
