# TIDETURN — Rotating Twin-Table Card Duel · 4,096 Harbors, 288 Cards, 36 Captains

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Muspinku/makefun-tideturn-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Muspinku/makefun-tideturn-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete card duel on a **rotating twin table**, charted across
**4,096 harbors** (64×64), drafted from **288 unique cards**
(4 suits × 12 ranks × 6 epithets), against **36 named captains** with
sigils and cooldown abilities, under **24 weathers**, claiming
**72 relics**. Every number is real game state, not decoration: each
harbor is a seeded encounter (captain, weather, favoured suit, tide
phase, hull, reward), each card has cost/attack/guard and one of 12
abilities, and clearing a harbor unlocks its neighbours on the chart.

## How a duel plays

1. **Twin draft** — every round you are offered a genuine mirror pair
   from the catalogue: **same rank, opposite suits** (Tide↔Root,
   Ember↔Gale). Keep one; the other **burns into the burn pile** —
   permanently out of your deck, never reshuffled back — and feeds the
   enemy captain **+1 shield**. Every hand has a price, and you can
   see it: the burn-pile count and last burned twin sit on the table.
2. **Rotating compass table** — play cards onto the N/E/S/W slots around
   the tide dial. Each round the table turns **90°**: suit affinities
   rotate with it, and the slot under the **tide arrow** grants +2 attack.
3. **Open enemy hand** — the foe's five cards are face-up with readable
   rank, cost, attack and guard, so every play is a counter you chose.
4. **Suit cycle** — Tide > Ember > Root > Gale > Tide (+2 attack), plus
   combos: suit pair +2, triple +5, rank sequence +4, and the
   **twin mirror** (same rank in opposite slots) +6.
5. **Status and captains** — burn, poison and frost counters tick each
   round; both captains fire cooldown abilities (Broadside, Frost Bell,
   Venom Tide…); weather bends the rules; relics bend them permanently.

Energy starts at 3 and rises as rounds pass; hull is 34 against a
harbor-scaled foe. Win to clear the harbor, take gold, and claim 1 of
72 relics. Lose, and the chart suggests a neighbour to grow on first.

## Controls

- Mouse: click a hand card, then a compass slot; buttons for draft,
  captain ability, end turn, chart filters and panning.
- Keys: `1`–`5` select card, arrow keys place it (W/N/S/E slots),
  draft with `←`/`→`, `Space` end turn, `C` captain, `H` help,
  `M` mute, `P` pause.
- Synthesised WebAudio (card snaps, burns, combos, a sea-shanty loop),
  damage floaters, screen shake, a 45-second tide clock, pause/help
  overlays, restart, and campaign persistence in localStorage.
- No network requests: static files under `game/`, zero dependencies.

## Balance simulation (full player policies)

`node tools/simulate.mjs` plays 1,000 complete battles per policy
against the real captain AI across the whole 4,096-harbor chart:

- greedy policy: **406/1000 wins (40.6%)**, average **5.90 rounds**,
  0 softlocks, 0 crashes
- random-legal policy: **0/1000 wins (0.0%)**, average 5.50 rounds,
  0 softlocks, 0 crashes

Skill decides duels: reading the open hand, the tide arrow and combo
geometry is worth roughly a hundredfold win-rate over random play,
while the greedy line still loses most high-tier harbors until relics
accumulate — the campaign curve the chart is built around.

## Run it

```sh
node serve.ts            # http://localhost:8080
node tools/simulate.mjs  # 2,000-battle balance simulation
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in + dossier
```

Screenshots are deterministic real renders of the game itself:
`?shot=cover|title|win|loss&seed=7` (see `shots.json`).

## Layout

- `game/src/cards.js` — the 288-card catalogue and deck building
- `game/src/captains.js` — 36 captains, 24 weathers, 72 relics
- `game/src/harbors.js` — the 4,096-harbor seeded chart
- `game/src/engine.js` — twin draft, rotating table, combos, status
- `game/src/ai.js` — captain brain and simulation player policies
- `game/src/render.js` — dense 1280×720 table, chart, end screens
- `game/src/audio.js`, `input.js`, `shots.js`, `app.js` — synth sound,
  keyboard/mouse, screenshot states, campaign shell
- `main.ts` copies `game/` + `screenshots/` to the output and writes
  `dossier.json` via the kit's `buildDossier`; `serve.ts` serves locally.

MIT licensed. Built for the make.fun best-card-game bounty.
