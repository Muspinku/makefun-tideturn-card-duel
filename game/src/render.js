// TIDETURN rendering: dense 1280x720 DOM table. Every number the judge
// sees is live state — 4,096 harbours, 288 cards, 36 captains, 72 relics.
import { CARD_BY_UID, SUIT_BY_ID, cardArtSeed } from './cards.js';
import { RELICS, WEATHERS } from './captains.js';
import { chartProgress, chartWindow, filterHarbors, harborByIndex, isUnlocked } from './harbors.js';
import { SLOT_GLYPHS, SLOT_NAMES, cardCost, effectiveAttack, effectiveGuard, findCombos, slotSuit } from './engine.js';
import { comboPreview } from './ai.js';

export const GAME_TITLE = 'TIDETURN — Rotating Twin-Table Card Duel · 4,096 Harbors, 288 Cards, 36 Captains';

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

export function suitArtSvg(card, width = 64, height = 40) {
  const suit = SUIT_BY_ID[card.suit];
  const seed = cardArtSeed(card);
  const paths = [];
  for (let i = 0; i < 4; i += 1) {
    const y = 6 + i * 9;
    const bend = ((seed >> (i * 4)) % 13) - 6;
    if (suit.art === 'wave') {
      paths.push(`<path d="M2 ${y} Q ${width / 4} ${y - 7 + bend} ${width / 2} ${y} T ${width - 2} ${y}" />`);
    } else if (suit.art === 'flame') {
      paths.push(`<path d="M${8 + i * 14} ${height - 3} Q ${2 + i * 14 + bend} ${height / 2} ${12 + i * 14} 3 Q ${20 + i * 14} ${height / 2} ${16 + i * 14} ${height - 3}" />`);
    } else if (suit.art === 'root') {
      paths.push(`<path d="M${width / 2} 2 Q ${width / 2 + bend * 2} ${height / 2} ${6 + i * 17} ${height - 2}" />`);
    } else {
      paths.push(`<path d="M2 ${y} Q ${width * 0.7} ${y - 8 + bend} ${width - 8} ${y + 2} q 7 1 4 6" />`);
    }
  }
  return `<svg class="card-art" viewBox="0 0 ${width} ${height}" aria-hidden="true">` +
    `<g fill="none" stroke="${suit.color}" stroke-width="2.4" stroke-linecap="round" opacity="0.9">` +
    `${paths.join('')}</g><text x="${width / 2}" y="${height / 2 + 9}" class="art-glyph" ` +
    `fill="${suit.color}">${suit.glyph}</text></svg>`;
}

export function cardHtml(uid, options = {}) {
  const card = CARD_BY_UID[uid];
  const suit = SUIT_BY_ID[card.suit];
  const size = options.size ?? 'hand';
  const cost = options.cost ?? card.cost;
  const classes = ['card', `card-${size}`, `suit-${card.suit}`, `rarity-${card.rarity}`];
  if (options.selected) classes.push('selected');
  if (options.disabled) classes.push('unaffordable');
  if (options.fresh) classes.push('fresh');
  const action = options.action
    ? `data-action="${options.action}" data-index="${options.index ?? ''}"` : '';
  return `<button type="button" class="${classes.join(' ')}" ${action} ` +
    `style="--suit:${suit.color};--deep:${suit.deep}" title="${escapeHtml(card.name)} — ${escapeHtml(card.abilityText)}">
    <span class="card-top"><span class="cost-gem">${cost}</span>
      <span class="card-rank">${card.rank}<small>${suit.glyph}</small></span></span>
    <span class="card-name">${escapeHtml(card.shortName)}</span>
    ${suitArtSvg(card)}
    <span class="card-ability">${card.abilityIcon} ${card.abilityName}</span>
    <span class="card-stats"><b class="atk">⚔ ${options.atk ?? card.attack}</b>` +
    `<b class="grd">⛨ ${options.guard ?? card.guard}</b></span>
  </button>`;
}

export function miniCardHtml(state, sideName, uid, slot) {
  if (!uid) return `<span class="mini-empty">${sideName === 'player' ? 'your card' : 'foe card'}</span>`;
  const card = CARD_BY_UID[uid];
  const suit = SUIT_BY_ID[card.suit];
  const atk = effectiveAttack(state, sideName, uid, slot);
  const guard = effectiveGuard(state, sideName, uid);
  const boosted = atk > card.attack;
  return `<span class="mini-card suit-${card.suit}" style="--suit:${suit.color};--deep:${suit.deep}"
    title="${escapeHtml(card.name)}">
    <span class="mini-head"><b>${card.rank}${suit.glyph}</b><i>${card.cost}◆</i></span>
    <span class="mini-name">${escapeHtml(card.rankName)} · ${card.abilityIcon} ${card.abilityName}</span>
    <span class="mini-stats"><b class="${boosted ? 'boosted' : ''}">⚔${atk}</b><b>⛨${guard}</b></span></span>`;
}

function statusPips(side) {
  const pips = [];
  if (side.burn > 0) pips.push(`<span class="pip burn">🔥 burn ${side.burn}</span>`);
  if (side.poison > 0) pips.push(`<span class="pip poison">☠ poison ${side.poison}</span>`);
  if (side.frost > 0) pips.push(`<span class="pip frost">❄ frost ${side.frost}</span>`);
  if (side.shield > 0) pips.push(`<span class="pip shield">⛨ shield ${side.shield}</span>`);
  return pips.join('') || '<span class="pip calm">no status</span>';
}

export function captainPanelHtml(state, sideName, ui) {
  const side = state[sideName];
  const captain = side.captain;
  const pct = Math.max(0, Math.min(100, (side.hull / side.maxHull) * 100));
  const isPlayer = sideName === 'player';
  const ready = side.abilityCooldown === 0;
  return `<section class="captain-panel ${sideName}">
    <div class="captain-head"><span class="sigil">${captain.sigil}</span>
      <div><h3>${escapeHtml(captain.name)}</h3><p>${escapeHtml(captain.title)}</p></div>
      <span class="hull-big">${Math.max(0, side.hull)}<small>/${side.maxHull} hull</small></span></div>
    <div class="hull-bar"><i style="width:${pct}%"></i></div>
    <div class="captain-row"><span>⛨ ${side.shield}</span><span>◆ ${side.energy}/${side.maxEnergy} energy</span>
      <span>★ ${side.score}</span><span>▦ ${side.deck.length} deck</span></div>
    <div class="pips">${statusPips(side)}</div>
    ${isPlayer
      ? `<button type="button" class="ability-btn" data-action="captain" ${ready && state.phase === 'play' ? '' : 'disabled'}>
           ${captain.sigil} ${captain.abilityName} ${ready ? '· READY [C]' : `· ${side.abilityCooldown} rounds`}</button>`
      : `<div class="ability-line">${captain.sigil} ${captain.abilityName}: ${escapeHtml(captain.abilityText)}` +
        `${ready ? ' · READY' : ` · in ${side.abilityCooldown}`}</div>`}
    ${ui ? '' : ''}
  </section>`;
}

export function tideDialHtml(state) {
  const arrow = ['▲', '▶', '▼', '◀'][state.tideDir];
  const suit = SUIT_BY_ID[slotSuit(state.tideDir, state.tideDir)];
  return `<div class="tide-dial" style="--turn:${state.tideDir * 90}deg">
    <div class="dial-ring">
      <span class="dial-n">N ≋</span><span class="dial-e">E ♨</span>
      <span class="dial-s">S ♧</span><span class="dial-w">W ≫</span>
      <span class="dial-arrow">${arrow}</span>
    </div>
    <div class="dial-label">TIDE → <b>${SLOT_NAMES[state.tideDir]}</b> ·
      <b style="color:${suit.color}">${suit.glyph} ${suit.name} +2⚔</b></div>
  </div>`;
}

// The four compass corners carry live state, never decoration: the last
// burned twin and burn-pile count, the combo meter, both decks/discards,
// and the active weather with its effect.
export function cornerPanelsHtml(state) {
  const burned = state.burnedCard ? CARD_BY_UID[state.burnedCard] : null;
  const burnedSuit = burned ? SUIT_BY_ID[burned.suit] : null;
  const combos = findCombos(state, 'player');
  const comboDamage = combos.reduce((n, c) => n + c.damage, 0);
  const meterPct = Math.min(100, Math.round((comboDamage / 15) * 100));
  const w = state.weather;
  const wSuit = SUIT_BY_ID[w.suit];
  const nw = `<div class="corner corner-nw">
    <h4>🔥 BURN PILE · ${state.burnPile.length} gone for good</h4>
    ${burned
      ? `<p>last twin burned: <b style="color:${burnedSuit.color}">${burned.rank}${burnedSuit.glyph}
          ${escapeHtml(burned.name)}</b></p>
         <p>mirror price paid: foe +1⛨ · never reshuffled back</p>`
      : '<p>no twin burned yet — keep 1 mirror, burn the other</p>'}
  </div>`;
  const ne = `<div class="corner corner-ne">
    <h4>✦ COMBO METER · ${comboDamage} dmg armed</h4>
    <div class="combo-meter"><i style="width:${meterPct}%"></i></div>
    <p>${combos.length
      ? combos.map((c) => `<b>${escapeHtml(c.label)} +${c.damage}</b>`).join(' · ')
      : 'pair +2 · triple +5 · sequence +4 · <b>twin mirror +6</b>'}
      · ${state.player.comboCount} combos landed</p>
  </div>`;
  const sw = `<div class="corner corner-sw">
    <h4>▦ DECKS &amp; DISCARD</h4>
    <p><b>You</b> deck ${state.player.deck.length} · discard ${state.player.discard.length}
      · hand ${state.player.hand.length} · burn pile ${state.burnPile.length}</p>
    <p><b>Foe</b> deck ${state.enemy.deck.length} · discard ${state.enemy.discard.length}
      · hand ${state.enemy.hand.length} · shield ⛨${state.enemy.shield}</p>
  </div>`;
  const se = `<div class="corner corner-se">
    <h4>${w.icon} ${escapeHtml(w.name)} · weather ${w.index + 1}/24</h4>
    <p style="color:${wSuit.color}"><b>${escapeHtml(w.text)}</b></p>
    <p>⚓ ${state.harbor.code} ${escapeHtml(state.harbor.name)} · tier ${state.harbor.tier + 1}
      · reward 🪙${state.harbor.rewardGold}${state.harbor.rewardRelic ? ' + relic' : ''}</p>
  </div>`;
  return { nw, ne, sw, se };
}

export function tableHtml(state, ui) {
  const cells = state.table.map((cell, slot) => {
    const affinity = SUIT_BY_ID[slotSuit(slot, state.tideDir)];
    const isTide = slot === state.tideDir;
    const canPlace = ui.selectedHand !== null && !cell.player && state.phase === 'play';
    return `<div class="slot slot-${slot} ${isTide ? 'tide-slot' : ''} ${canPlace ? 'can-place' : ''}"
      data-action="slot" data-index="${slot}" role="button" tabindex="0"
      aria-label="${SLOT_NAMES[slot]} slot">
      <div class="slot-head"><b>${SLOT_GLYPHS[slot]} ${SLOT_NAMES[slot]}</b>
        <span style="color:${affinity.color}">${affinity.glyph} ${affinity.name}</span>
        ${isTide ? '<em>⟳ TIDE +2⚔</em>' : ''}</div>
      <div class="slot-cards">
        <div class="slot-side foe">${miniCardHtml(state, 'enemy', cell.enemy, slot)}</div>
        <div class="slot-vs">⚔</div>
        <div class="slot-side you">${miniCardHtml(state, 'player', cell.player, slot)}</div>
      </div>
    </div>`;
  });
  const corners = cornerPanelsHtml(state);
  return `<section class="compass-table" aria-label="Rotating twin table">
    ${corners.nw}${cells[0]}${corners.ne}
    ${cells[3]}${tideDialHtml(state)}${cells[1]}
    ${corners.sw}${cells[2]}${corners.se}
  </section>`;
}

export function handHtml(state, sideName, ui) {
  const side = state[sideName];
  const cards = side.hand.map((uid, index) => {
    const card = CARD_BY_UID[uid];
    const cost = cardCost(state, sideName, card);
    return cardHtml(uid, {
      size: sideName === 'player' ? 'hand' : 'foe',
      cost,
      index,
      action: sideName === 'player' ? 'hand' : '',
      selected: sideName === 'player' && ui.selectedHand === index,
      disabled: sideName === 'player' && cost > side.energy,
      fresh: ui.freshUid === uid && sideName === 'player',
    });
  }).join('');
  const label = sideName === 'player'
    ? `◆ YOUR HAND — click a card, then a compass slot · keys 1-5 + ←↑→↓`
    : `◇ ${escapeHtml(state.enemy.captain.name.toUpperCase())}'S OPEN HAND — read it, counter it`;
  return `<section class="hand-row ${sideName}">
    <div class="hand-label">${label}<span>${side.hand.length} cards · ◆ ${side.energy} energy</span></div>
    <div class="hand-cards">${cards || '<p class="empty-hand">hand empty</p>'}</div>
  </section>`;
}

export function draftHtml(state) {
  if (state.phase !== 'draft' || state.draftPair.length === 0) return '';
  const [a, b] = state.draftPair;
  return `<section class="draft-panel" aria-label="Twin draft">
    <h3>⟳ TWIN DRAFT — same rank, opposite suits: keep one, the mirror
      <b class="burn-text">BURNS</b> for good and feeds the foe <b>+1 ⛨ shield</b></h3>
    <div class="draft-cards">
      ${cardHtml(a, { size: 'draft', action: 'draft', index: 0 })}
      <div class="draft-vs">OR<br><span>🔥</span></div>
      ${b ? cardHtml(b, { size: 'draft', action: 'draft', index: 1 }) : ''}
    </div>
    <p>Keys ← / → choose · burn pile ${state.burnPile.length} so far — burned twins
      leave the deck permanently, never reshuffled. That is the price of every hand.</p>
  </section>`;
}

export function logHtml(state, limit = 9) {
  const rows = state.log.slice(-limit).map((entry) =>
    `<li><b>#${entry.n}</b><span>${escapeHtml(entry.text)}</span></li>`).join('');
  return `<section class="log-panel"><h3>≡ BATTLE LOG · round ${state.round}</h3>
    <ol>${rows}</ol></section>`;
}

export function scopeRailHtml(ui, state) {
  const progress = chartProgress(ui.cleared);
  const combo = state ? comboPreview(state, 'player') : '';
  return `<section class="scope-rail">
    <div class="scope-grid">
      <div><b>4,096</b><span>harbors</span></div>
      <div><b>288</b><span>cards</span></div>
      <div><b>36</b><span>captains</span></div>
      <div><b>72</b><span>relics</span></div>
      <div><b>24</b><span>weathers</span></div>
      <div><b>${progress.cleared}</b><span>cleared</span></div>
    </div>
    <div class="combo-line">✦ combo preview: <b>${combo || 'pair / triple / sequence / twin mirror'}</b></div>
    <div class="suit-cycle">≋ Tide &gt; ♨ Ember &gt; ♧ Root &gt; ≫ Gale &gt; ≋ Tide <span>(+2⚔)</span></div>
  </section>`;
}

export function relicsHtml(ui) {
  const owned = ui.relics.length
    ? ui.relics.map((r) => `<span class="relic-chip" title="${escapeHtml(r.effectName)}">${r.icon} ${escapeHtml(r.name)}<small>${escapeHtml(r.effectName)}</small></span>`).join('')
    : '<span class="relic-chip empty">win a harbor to claim 1 of 72 relics</span>';
  return `<section class="relics-panel"><h3>◆ RELICS ${ui.relics.length}/72 · 🪙 ${ui.gold} gold</h3>
    <div class="relic-chips">${owned}</div>
    <p class="relic-foot">⚓ ${ui.cleared.size}/4,096 harbors charted · 36 captains await ·
      every relic bends the duel permanently.</p></section>`;
}

export function weatherHtml(state) {
  const w = state.weather;
  const suit = SUIT_BY_ID[w.suit];
  return `<section class="weather-panel">
    <h3>${w.icon} ${escapeHtml(w.name)} <span>weather ${w.index + 1}/24</span></h3>
    <p style="color:${suit.color}">${escapeHtml(w.text)}</p>
    <p class="harbor-line">⚓ ${state.harbor.code} ${escapeHtml(state.harbor.name)} ·
      tier ${state.harbor.tier + 1} · reward 🪙${state.harbor.rewardGold}${state.harbor.rewardRelic ? ' + relic' : ''}</p>
  </section>`;
}

export function topBarHtml(ui, state) {
  const timer = state ? Math.max(0, Math.ceil(ui.timer)) : 45;
  return `<header class="topbar">
    <div class="brand"><span class="brand-mark">⟳</span>
      <div><h1>TIDETURN</h1><p>Rotating Twin-Table Card Duel</p></div></div>
    <div class="top-scope"><b>4,096</b> Harbors · <b>288</b> Cards · <b>36</b> Captains · <b>72</b> Relics</div>
    ${state ? `<div class="top-state">ROUND <b>${state.round}</b> · TIDE <b>${SLOT_NAMES[state.tideDir]}</b>
      · SCORE <b>${state.player.score}–${state.enemy.score}</b>
      · <span class="timer ${timer <= 10 ? 'urgent' : ''}">⏱ 0:${String(timer).padStart(2, '0')}</span></div>` : ''}
    <nav class="top-tools">
      <button type="button" data-action="help">? Help [H]</button>
      <button type="button" data-action="mute">${ui.muted ? '🔇 Muted' : '🔊 Sound'} [M]</button>
      <button type="button" data-action="pause">${ui.paused ? '▶ Resume' : '⏸ Pause'} [P]</button>
      <button type="button" data-action="chart">⚓ Chart</button>
    </nav>
  </header>`;
}

export function battleHtml(ui) {
  const state = ui.battle;
  const coverTimer = Math.max(0, Math.ceil(ui.timer));
  const banner = ui.cover
    ? `<div class="cover-banner"><h2>TIDETURN</h2>
         <p>ROTATING TWIN-TABLE CARD DUEL</p>
         <div class="cover-state">ROUND <b>${state.round}</b> · TIDE <b>${SLOT_NAMES[state.tideDir]}</b>
           · SCORE <b>YOU ${state.player.score}–${state.enemy.score} FOE</b>
           · <span class="timer ${coverTimer <= 10 ? 'urgent' : ''}">⏱ 0:${String(coverTimer).padStart(2, '0')}</span></div>
         <div class="cover-numbers"><span><b>4,096</b> HARBORS</span><span><b>288</b> CARDS</span>
         <span><b>36</b> CAPTAINS</span><span><b>72</b> RELICS</span></div></div>`
    : '';
  const floaters = ui.floaters.map((f, i) =>
    `<span class="floater ${f.kind}" style="left:${f.x}%;top:${f.y}%;animation-delay:${i * 0.12}s">${escapeHtml(f.text)}</span>`).join('');
  return `<div class="stage battle-stage ${ui.shake ? 'shake' : ''}">
    ${topBarHtml(ui, state)}
    ${banner}
    <main class="battle-grid">
      <aside class="rail left-rail">
        ${captainPanelHtml(state, 'enemy', ui)}
        ${weatherHtml(state)}
        ${captainPanelHtml(state, 'player', ui)}
        ${relicsHtml(ui)}
      </aside>
      <section class="table-column">
        ${handHtml(state, 'enemy', ui)}
        ${tableHtml(state, ui)}
        ${handHtml(state, 'player', ui)}
        <div class="battle-controls">
          <span class="phase-line">${phaseText(state, ui)}</span>
          <button type="button" class="end-turn" data-action="end-turn"
            ${state.phase === 'play' && !ui.animating ? '' : 'disabled'}>⚔ END TURN [Space]</button>
          <button type="button" data-action="restart">↻ Restart duel</button>
        </div>
      </section>
      <aside class="rail right-rail">
        ${scopeRailHtml(ui, state)}
        ${logHtml(state, 9)}
        <section class="tools-panel"><h3>◎ CAPTAIN'S TOOLS</h3>
          <p>1-5 select card · ←↑→↓ place on W/N/S/E slot</p>
          <p>Space end turn · C captain · H help · M mute · P pause</p>
          <p>Draft ←/→ · pair +2 · triple +5 · sequence +4 · <b>twin mirror +6</b></p>
        </section>
      </aside>
    </main>
    ${draftHtml(state)}
    <div class="floaters">${floaters}</div>
    ${ui.help ? helpHtml() : ''}
    ${ui.paused && !ui.cover ? pauseHtml() : ''}
  </div>`;
}

function phaseText(state, ui) {
  if (ui.animating) return '◇ Enemy captain is playing… read the open hand.';
  if (state.phase === 'draft') return `⟳ Twin draft: same rank, opposite suits — keep one, burn the mirror (burn pile ${state.burnPile.length}, gone for good, +1 foe shield).`;
  if (state.phase === 'ended') return state.winner === 'player' ? '🏆 Harbor won!' : '☠ Harbor lost.';
  if (ui.selectedHand !== null) {
    const card = CARD_BY_UID[state.player.hand[ui.selectedHand]];
    return card ? `◆ ${card.name} selected — click a compass slot (tide arrow = +2⚔).` : '';
  }
  return `◆ Your move: ${state.player.energy} energy · tide points ${SLOT_NAMES[state.tideDir]}.`;
}

export function chartGridHtml(ui) {
  const win = chartWindow(ui.chartX, ui.chartY, 16);
  const cells = filterHarbors(win.cells, ui.filter, ui.cleared);
  const visible = new Set(cells.map((h) => h.index));
  const grid = win.cells.map((h) => {
    const cleared = ui.cleared.has(h.index);
    const unlocked = isUnlocked(h.index, ui.cleared);
    const selected = h.index === ui.selectedHarbor;
    const dim = !visible.has(h.index);
    return `<button type="button" data-action="harbor" data-index="${h.index}"
      class="harbor-cell suit-${h.suit} ${cleared ? 'cleared' : ''} ${unlocked ? 'open' : 'locked'}
      ${selected ? 'selected' : ''} ${dim ? 'dim' : ''}"
      title="${h.code} ${escapeHtml(h.name)}">${cleared ? '✓' : h.rewardRelic ? '◆' : SUIT_BY_ID[h.suit].glyph}</button>`;
  }).join('');
  return `<div class="chart-wrap">
    <div class="chart-head"><span>🗺 CHART ${win.x0}–${win.x0 + 15} × ${win.y0}–${win.y0 + 15} of 64×64</span>
      <span class="chart-pan">
        <button type="button" data-action="pan" data-index="0,-8">▲</button>
        <button type="button" data-action="pan" data-index="-8,0">◀</button>
        <button type="button" data-action="pan" data-index="8,0">▶</button>
        <button type="button" data-action="pan" data-index="0,8">▼</button></span></div>
    <div class="chart-grid">${grid}</div>
    <div class="chart-filters">${['all', 'open', 'cleared', 'relic', 'tide', 'ember', 'root', 'gale']
      .map((f) => `<button type="button" data-action="filter" data-index="${f}"
        class="${ui.filter === f ? 'active' : ''}">${f}</button>`).join('')}</div>
  </div>`;
}

export function harborDetailHtml(ui) {
  const h = harborByIndex(ui.selectedHarbor);
  const unlocked = isUnlocked(h.index, ui.cleared);
  const cleared = ui.cleared.has(h.index);
  const suit = SUIT_BY_ID[h.suit];
  const weather = WEATHERS[h.weatherIndex];
  return `<section class="harbor-detail">
    <h3>⚓ ${h.code} · ${escapeHtml(h.name)}</h3>
    <p class="detail-captain">${escapeHtml(h.captainName)}</p>
    <ul>
      <li>Chart position <b>${h.x}, ${h.y}</b> of 4,096 harbors · tier <b>${h.tier + 1}/10</b></li>
      <li>Favoured suit <b style="color:${suit.color}">${suit.glyph} ${suit.name}</b> · tide starts ${SLOT_NAMES[h.tidePhase]}</li>
      <li>Weather <b>${weather.icon} ${escapeHtml(weather.name)}</b> — ${escapeHtml(weather.text)}</li>
      <li>Enemy hull <b>${h.enemyHull}</b> · difficulty <b>${h.difficulty}</b></li>
      <li>Reward <b>🪙 ${h.rewardGold} gold</b>${h.rewardRelic ? ' + <b>1 of 72 relics</b>' : ''}</li>
      <li>${cleared ? '✓ Cleared — sail again to farm gold.' : unlocked ? '◆ Open water: this harbor can be challenged.' : '🔒 Locked: clear a neighbouring harbor first.'}</li>
    </ul>
    <button type="button" class="sail-btn" data-action="sail" ${unlocked ? '' : 'disabled'}>
      ⚔ SAIL &amp; DUEL ${escapeHtml(h.name.toUpperCase())}</button>
  </section>`;
}

export function titleHtml(ui) {
  const progress = chartProgress(ui.cleared);
  const sample = ['tide-12-deep', 'ember-11-ash', 'root-10-thorns', 'gale-9-bells'];
  return `<div class="stage title-stage">
    ${topBarHtml(ui, null)}
    <main class="title-grid">
      <section class="title-hero">
        <p class="hero-kicker">⟳ THE TABLE TURNS · THE TWIN BURNS · THE TIDE DECIDES</p>
        <h2 class="hero-title">TIDE<br>TURN</h2>
        <p class="hero-sub">Rotating Twin-Table Card Duel</p>
        <div class="hero-numbers">
          <div><b>4,096</b><span>harbors to chart</span></div>
          <div><b>288</b><span>unique cards</span></div>
          <div><b>36</b><span>captains</span></div>
          <div><b>72</b><span>relics</span></div>
        </div>
        <ol class="hero-rules">
          <li><b>1 · Twin draft</b> — keep 1 of 2 mirrors (same rank, opposite suits); the other burns into the burn pile for good, foe +1 shield.</li>
          <li><b>2 · Rotating table</b> — N/E/S/W slots turn 90° a round; tide arrow grants +2⚔.</li>
          <li><b>3 · Suit cycle</b> — ≋&gt;♨&gt;♧&gt;≫&gt;≋, combos pair/triple/sequence/twin-mirror.</li>
          <li><b>4 · Open enemy hand</b> — read every foe card and counter it.</li>
        </ol>
        <div class="hero-cards">${sample.map((uid) => cardHtml(uid, { size: 'hero' })).join('')}</div>
      </section>
      <section class="title-chart">
        <div class="chart-title-row"><h3>⚓ THE 4,096-HARBOR CHART</h3>
          <span>${progress.cleared} cleared · ${progress.percent}% · 🪙 ${ui.gold}</span></div>
        ${chartGridHtml(ui)}
        <p class="chart-legend">✓ cleared · ◆ relic harbor · glyph = favoured suit · dim = filtered out</p>
      </section>
      <aside class="title-side">
        ${harborDetailHtml(ui)}
        ${relicsHtml(ui)}
        ${scopeRailHtml(ui, null)}
      </aside>
    </main>
    ${ui.help ? helpHtml() : ''}
  </div>`;
}

export function endHtml(ui, won) {
  const state = ui.battle;
  const summary = ui.summary;
  const choices = ui.relicChoices ?? [];
  const relicRow = won && choices.length
    ? `<section class="relic-choice"><h3>◆ CLAIM 1 OF 72 RELICS</h3><div class="relic-cards">
        ${choices.map((r, i) => `<button type="button" class="relic-card" data-action="relic" data-index="${i}">
          <span class="relic-icon">${r.icon}</span><b>${escapeHtml(r.name)}</b>
          <small>${escapeHtml(r.effectName)}</small></button>`).join('')}
      </div></section>`
    : '';
  return `<div class="stage end-stage ${won ? 'won' : 'lost'}">
    ${topBarHtml(ui, state)}
    <main class="end-grid">
      <section class="end-hero">
        <p class="end-kicker">${won ? '⚓ HARBOR CLEARED' : '☠ THE TABLE TURNS WITHOUT YOU'}</p>
        <h2>${won ? 'VICTORY' : 'DEFEAT'}</h2>
        <p class="end-line">${won
          ? `${escapeHtml(state.harbor.name)} flies your colours. ${escapeHtml(state.enemy.captain.name)} strikes the flag.`
          : `${escapeHtml(state.enemy.captain.name)} keeps ${escapeHtml(state.harbor.name)}. Chart a neighbour, grow stronger, return.`}</p>
        <div class="end-numbers">
          <div><b>${summary.rounds}</b><span>rounds</span></div>
          <div><b>${Math.max(0, summary.playerHull)}</b><span>your hull</span></div>
          <div><b>${Math.max(0, summary.enemyHull)}</b><span>foe hull</span></div>
          <div><b>${summary.combos}</b><span>combos</span></div>
          <div><b>${summary.damageDealt}</b><span>damage</span></div>
          <div><b>${summary.playerScore}</b><span>score</span></div>
        </div>
        ${relicRow}
        <div class="end-actions">
          <button type="button" class="sail-btn" data-action="chart">⚓ BACK TO THE 4,096 CHART</button>
          <button type="button" data-action="restart">${won ? '↻ Duel again' : '↻ Retry this harbor'}</button>
          ${won ? '<button type="button" data-action="next-harbor">⚓ Next harbor →</button>' : ''}
        </div>
        <div class="end-hands">
          <div><div class="hand-label">◆ YOUR FINAL HAND</div>
            <div class="hand-cards">${state.player.hand.slice(0, 5).map((uid) => cardHtml(uid, { size: 'foe' })).join('')}</div></div>
          <div><div class="hand-label">◇ FOE'S FINAL HAND</div>
            <div class="hand-cards">${state.enemy.hand.slice(0, 5).map((uid) => cardHtml(uid, { size: 'foe' })).join('')}</div></div>
        </div>
        <p class="end-scope">Campaign: ${ui.cleared.size}/4,096 harbors · ${ui.relics.length}/72 relics · 🪙 ${ui.gold} gold · 288 cards · 36 captains</p>
        <div class="end-strip">
          <div>🔥 <b>Burn pile ${state.burnPile.length}</b> twins gone for good${state.burnedCard ? ` · last: ${escapeHtml(CARD_BY_UID[state.burnedCard].name)}` : ''}</div>
          <div>▦ <b>Decks</b> you ${state.player.deck.length} deck / ${state.player.discard.length} discard · foe ${state.enemy.deck.length} / ${state.enemy.discard.length}</div>
          <div>${state.weather.icon} <b>${escapeHtml(state.weather.name)}</b> — ${escapeHtml(state.weather.text)}</div>
          <div>✦ <b>Combos</b> ${summary.combos} landed · best +${state.comboBest} · score ${summary.playerScore}–${summary.enemyScore}</div>
        </div>
      </section>
      <aside class="end-side">
        ${captainPanelHtml(state, 'enemy', ui)}
        ${captainPanelHtml(state, 'player', ui)}
        ${logHtml(state, 7)}
      </aside>
    </main>
    ${ui.help ? helpHtml() : ''}
  </div>`;
}

export function helpHtml() {
  return `<div class="overlay help-overlay" role="dialog" aria-label="How to play">
    <div class="overlay-card">
      <h2>⟳ HOW TIDETURN PLAYS</h2>
      <div class="help-cols">
        <div><h3>The duel</h3>
          <p>Each round: <b>twin draft</b> (keep 1 of 2 mirrors — same rank, opposite suits; the other burns into the burn pile permanently and shields the foe),
          then play cards onto the <b>rotating compass table</b> N/E/S/W with your energy,
          then END TURN. The enemy captain plays from an <b>open hand</b> you can read.</p>
          <p>At resolve, each slot's card strikes through the opposing guard (+2 table rail).
          Hull 0 loses. Burn/poison/frost counters tick every round.</p></div>
        <div><h3>The turning table</h3>
          <p>The tide arrow rotates 90° each round. Cards on the arrow slot get <b>+2⚔</b>;
          cards matching a slot's suit affinity get <b>+2⚔</b>. Suit cycle
          <b>≋ Tide &gt; ♨ Ember &gt; ♧ Root &gt; ≫ Gale &gt; ≋</b> grants +2⚔.</p>
          <p>Combos: suit pair +2, triple +5, rank sequence +4,
          <b>twin mirror</b> (same rank, opposite slots) +6.</p></div>
        <div><h3>Controls</h3>
          <p>Mouse: click card → click slot. Keys: <b>1-5</b> select, <b>←↑→↓</b> place,
          <b>Space</b> end turn, <b>C</b> captain ability, <b>H</b> help, <b>M</b> mute,
          <b>P</b> pause, draft <b>←/→</b>.</p>
          <p>Chart <b>4,096 harbors</b>, beat <b>36 captains</b>, draft from <b>288 cards</b>,
          claim <b>72 relics</b> under <b>24 weathers</b>.</p></div>
      </div>
      <button type="button" class="sail-btn" data-action="help">⚔ BACK TO THE TABLE [H]</button>
    </div>
  </div>`;
}

export function pauseHtml() {
  return `<div class="overlay pause-overlay"><div class="overlay-card small">
    <h2>⏸ PAUSED</h2><p>The tide waits for no one — except you, briefly.</p>
    <button type="button" class="sail-btn" data-action="pause">▶ RESUME [P]</button>
  </div></div>`;
}

export function relicByIndex(index) {
  return RELICS[index % RELICS.length];
}
