// TIDETURN rendering v3: illustrated cards and captains, the twin-burn
// hero moment over a live table, ash counters on every compass slot,
// and the GHOST TWIN haunting the foe's open hand — taxed cards carry
// a GHOST +1 badge and their true, taxed cost. Every number shown is
// live state; scope numbers appear once per screen.
import { CARD_BY_UID, SUITS, SUIT_BY_ID } from './cards.js';
import { RELICS, WEATHERS } from './captains.js';
import { chartProgress, chartWindow, filterHarbors, harborByIndex, isUnlocked } from './harbors.js';
import {
  ASH_ATTACK, ASH_CAP, ASH_IGNITE, GHOST_TAX, SLOT_GLYPHS, SLOT_NAMES,
  cardCost, effectiveAttack, effectiveGuard, findCombos, ghostTaxFor,
  ghostTaxedUids, slotSuit,
} from './engine.js';
import { comboPreview } from './ai.js';
import { captainArtSvg, cardArtSvg, compassDiscSvg, harborSceneSvg, relicArtSvg } from './art.js';

export const GAME_TITLE = 'TIDETURN v3 — Burn one twin: its ghost taxes the enemy ' +
  'hand you can see, its ash ignites the turning table · 288 Cards, 36 Captains, 4,096 Harbors';
export const GAME_HOOK = 'Burn one twin — its ghost taxes the foe\'s open hand, its ash ignites the table';

export function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[ch]));
}

function flameSpans() {
  return `<span class="flames" aria-hidden="true">${'<i></i>'.repeat(7)}</span>` +
    `<span class="embers" aria-hidden="true">${'<i></i>'.repeat(9)}</span>`;
}

// One illustrated card. Sizes: hand, foe, draft, hero, end, burn. Options
// can add a ribbon (KEEP / BURNED FOREVER), burning treatment, selection.
export function cardHtml(uid, options = {}) {
  const card = CARD_BY_UID[uid];
  const suit = SUIT_BY_ID[card.suit];
  const size = options.size ?? 'hand';
  const cost = options.cost ?? card.cost;
  const classes = ['card', `card-${size}`, `suit-${card.suit}`, `rarity-${card.rarity}`];
  if (options.selected) classes.push('selected');
  if (options.disabled) classes.push('unaffordable');
  if (options.fresh) classes.push('fresh');
  if (options.burning) classes.push('burning');
  if (options.keeping) classes.push('keeping');
  if (options.ghostTax) classes.push('ghost-taxed');
  const action = options.action
    ? `data-action="${options.action}" data-index="${options.index ?? ''}"` : '';
  const ribbon = options.ribbon
    ? `<span class="card-ribbon ${options.burning ? 'ribbon-burn' : 'ribbon-keep'}">${options.ribbon}</span>` : '';
  const ghostBadge = options.ghostTax
    ? `<span class="ghost-badge">☠ GHOST +${GHOST_TAX}◆</span>` : '';
  return `<button type="button" class="${classes.join(' ')}" ${action}
    style="--suit:${suit.color};--deep:${suit.deep}" title="${escapeHtml(card.name)} — ${escapeHtml(card.abilityText)}${options.ghostTax ? ` · GHOST TAX +${GHOST_TAX} energy` : ''}">
    ${ribbon}${ghostBadge}
    <span class="card-top"><span class="cost-gem ${options.ghostTax ? 'taxed' : ''}" title="energy cost${options.ghostTax ? ' (ghost tax included)' : ''}">${cost}</span>
      <span class="card-name">${escapeHtml(card.shortName)}</span>
      <span class="card-rank">${card.rank}<small>${suit.glyph}</small></span></span>
    <span class="card-frame">${cardArtSvg(card)}
      <span class="ability-pill">${card.abilityIcon} ${card.abilityName}</span></span>
    <span class="card-stats"><b class="atk">⚔ ${options.atk ?? card.attack}</b>
      <span class="card-suit">${suit.glyph} ${suit.name}</span>
      <b class="grd">⛨ ${options.guard ?? card.guard}</b></span>
    ${options.burning ? flameSpans() : ''}
  </button>`;
}

export function miniCardHtml(state, sideName, uid, slot) {
  if (!uid) {
    return `<span class="mini-empty">${sideName === 'player' ? 'your card' : 'foe card'}</span>`;
  }
  const card = CARD_BY_UID[uid];
  const suit = SUIT_BY_ID[card.suit];
  const atk = effectiveAttack(state, sideName, uid, slot);
  const guard = effectiveGuard(state, sideName, uid);
  const ashFed = sideName === 'player' && state.table[slot].ashFed;
  return `<span class="mini-card suit-${card.suit} ${ashFed ? 'ash-fed' : ''}"
    style="--suit:${suit.color};--deep:${suit.deep}" title="${escapeHtml(card.name)}">
    <span class="mini-art">${cardArtSvg(card)}</span>
    <span class="mini-body">
      <span class="mini-head"><b>${card.rank}${suit.glyph}</b>
        <span class="mini-name">${escapeHtml(card.rankName)}</span><i>${card.cost}◆</i></span>
      <span class="mini-stats"><b class="${atk > card.attack ? 'boosted' : ''}">⚔${atk}</b>
        <span class="mini-ability">${card.abilityIcon} ${card.abilityName}</span>
        <b>⛨${guard}</b></span>
      ${ashFed ? `<span class="ash-badge">✦ ASH-FED +${ASH_ATTACK}⚔</span>` : ''}
    </span></span>`;
}

function statusPips(side) {
  const pips = [];
  if (side.burn > 0) pips.push(`<span class="pip burn">🔥 burn ${side.burn}</span>`);
  if (side.poison > 0) pips.push(`<span class="pip poison">☠ poison ${side.poison}</span>`);
  if (side.frost > 0) pips.push(`<span class="pip frost">❄ frost ${side.frost}</span>`);
  if (side.shield > 0) pips.push(`<span class="pip shield">⛨ shield ${side.shield}</span>`);
  return pips.join('') || '<span class="pip calm">no status</span>';
}

export function captainPanelHtml(state, sideName) {
  const side = state[sideName];
  const captain = side.captain;
  const pct = Math.max(0, Math.min(100, (side.hull / side.maxHull) * 100));
  const isPlayer = sideName === 'player';
  const ready = side.abilityCooldown === 0;
  return `<section class="captain-panel ${sideName}">
    <div class="captain-head">
      <span class="captain-portrait">${captainArtSvg(captain)}</span>
      <div class="captain-id"><h3>${escapeHtml(captain.name)}</h3>
        <p>${escapeHtml(captain.title)}</p>
        <div class="captain-row"><span>⛨ ${side.shield}</span>
          <span>◆ ${side.energy}/${side.maxEnergy}</span><span>★ ${side.score}</span></div>
      </div>
      <span class="hull-big">${Math.max(0, side.hull)}<small>/${side.maxHull} hull</small></span>
    </div>
    <div class="hull-bar"><i style="width:${pct}%"></i></div>
    <div class="pips">${statusPips(side)}</div>
    ${isPlayer
      ? `<button type="button" class="ability-btn" data-action="captain" ${ready && state.phase === 'play' ? '' : 'disabled'}>
           ${captain.sigil} ${captain.abilityName} ${ready ? '· READY [C]' : `· recharges in ${side.abilityCooldown}`}</button>`
      : `<div class="ability-line">${captain.sigil} ${captain.abilityName}: ${escapeHtml(captain.abilityText)}` +
        `${ready ? ' · <b>READY</b>' : ` · in ${side.abilityCooldown}`}</div>`}
  </section>`;
}

function ashPips(state, suitId) {
  return Array.from({ length: ASH_CAP }, (_, p) =>
    `<i class="${p < state.ash[suitId] ? 'lit' : ''}"></i>`).join('');
}

// The ghost, always visible while it haunts: which burned twin it is,
// which rank it taxes, and how many foe cards carry the tax right now.
export function ghostPanelHtml(state) {
  if (!state.ghost) {
    return `<div class="ghost-box dormant">☠ <b>GHOST TWIN</b> — burn a twin
      and its ghost taxes the foe's open hand.</div>`;
  }
  const ghostCard = CARD_BY_UID[state.ghost.uid];
  const suit = SUIT_BY_ID[state.ghost.suit];
  const taxed = ghostTaxedUids(state).length;
  return `<div class="ghost-box">
    <div class="ghost-head">☠ GHOST TWIN <b>rank ${state.ghost.rank}</b>
      <span style="color:${suit.color}">${suit.glyph} ${suit.name}</span></div>
    <p>the burned <b>${escapeHtml(ghostCard.rankName)}</b> haunts the foe's
      open hand: every rank-${state.ghost.rank} card costs
      <b class="ghost-tax-text">+${GHOST_TAX}◆</b>${
        taxed ? ` — <b>${taxed} taxed now</b>` : ' — none held yet'}.
      Tax collected so far: <b>${state.ghostTaxPaid}◆</b>.</p>
  </div>`;
}

// The ash chain, always visible: counters per suit, what ignites them,
// the ghost the last burn raised, and the burn pile already paid.
export function ashPanelHtml(state) {
  const burned = state.burnedCard ? CARD_BY_UID[state.burnedCard] : null;
  const rows = SUITS.map((suit) => {
    const slot = [0, 1, 2, 3].find((s) => slotSuit(s, state.tideDir) === suit.id);
    const armed = state.ash[suit.id] >= ASH_IGNITE;
    return `<div class="ash-row ${armed ? 'armed' : ''}" style="--suit:${suit.color}">
      <span class="ash-suit">${suit.glyph} ${suit.name}</span>
      <span class="ash-pips">${ashPips(state, suit.id)}</span>
      <span class="ash-slot">${SLOT_GLYPHS[slot]} slot${armed ? ' · IGNITE!' : ''}</span>
    </div>`;
  }).join('');
  return `<section class="ash-panel">
    <h3>✦ ASH + GHOST ON THE TURNING TABLE</h3>
    ${ghostPanelHtml(state)}
    ${rows}
    <p class="ash-chain"><b>Burn a twin</b> → its suit banks ash, foe +1⛨,
      and its <b>ghost taxes</b> foe cards of its rank +${GHOST_TAX}◆.
      Bank <b>${ASH_IGNITE} ash</b>, play that suit on its rotating slot →
      <b>ignite +${ASH_ATTACK}⚔</b>, captain recharges sooner.
      <b>Twin mirror</b> shatters the shield your burns fed.</p>
    <p class="ash-burn">🔥 burn pile <b>${state.burnPile.length}</b> gone for good${
      burned ? ` · last: <b>${burned.rank}${SUIT_BY_ID[burned.suit].glyph} ${escapeHtml(burned.rankName)}</b>` : ''}</p>
  </section>`;
}

export function tideDialHtml(state) {
  const suit = SUIT_BY_ID[slotSuit(state.tideDir, state.tideDir)];
  return `<div class="tide-dial">
    <div class="dial-ring" style="--turn:${state.tideDir * 90}deg">
      <span class="dial-n">N</span><span class="dial-e">E</span>
      <span class="dial-s">S</span><span class="dial-w">W</span>
      <span class="dial-arrow">▲</span>
    </div>
    <div class="dial-label">TIDE → <b>${SLOT_NAMES[state.tideDir]}</b>
      <b style="color:${suit.color}">${suit.glyph} ${suit.name} +2⚔</b>
      <small>table turns 90° a round</small></div>
  </div>`;
}

export function tableHtml(state, ui) {
  const cells = state.table.map((cell, slot) => {
    const affinity = SUIT_BY_ID[slotSuit(slot, state.tideDir)];
    const isTide = slot === state.tideDir;
    const canPlace = ui.selectedHand !== null && !cell.player && state.phase === 'play';
    const armed = state.ash[affinity.id] >= ASH_IGNITE;
    return `<div class="slot slot-${slot} ${isTide ? 'tide-slot' : ''} ${canPlace ? 'can-place' : ''} ${armed ? 'ash-armed' : ''}"
      data-action="slot" data-index="${slot}" role="button" tabindex="0"
      aria-label="${SLOT_NAMES[slot]} slot">
      <div class="slot-head"><b>${SLOT_GLYPHS[slot]} ${SLOT_NAMES[slot]}</b>
        <span style="color:${affinity.color}">${affinity.glyph} ${affinity.name}</span>
        <span class="slot-ash" title="${affinity.name} ash">${ashPips(state, affinity.id)}</span>
        ${isTide ? '<em>⟳ TIDE +2⚔</em>' : armed ? '<em class="ignite">✦ IGNITE</em>' : ''}</div>
      <div class="slot-cards">
        <div class="slot-side foe">${miniCardHtml(state, 'enemy', cell.enemy, slot)}</div>
        <div class="slot-vs">⚔</div>
        <div class="slot-side you">${miniCardHtml(state, 'player', cell.player, slot)}</div>
      </div>
    </div>`;
  });
  const combos = findCombos(state, 'player');
  const comboDamage = combos.reduce((n, c) => n + c.damage, 0);
  const corner = (cls, title, body) =>
    `<div class="corner ${cls}"><h4>${title}</h4>${body}</div>`;
  const nw = corner('corner-nw', `✦ COMBOS ARMED · ${comboDamage} dmg`,
    `<div class="combo-meter"><i style="width:${Math.min(100, comboDamage / 15 * 100)}%"></i></div>
     <p>${combos.length ? combos.map((c) => `<b>${escapeHtml(c.label)} +${c.damage}</b>`).join(' · ')
       : 'pair +2 · triple +5 · sequence +4 · <b>twin mirror +6</b>'}</p>`);
  const ne = corner('corner-ne', `${state.weather.icon} ${escapeHtml(state.weather.name)}`,
    `<p style="color:${SUIT_BY_ID[state.weather.suit].color}"><b>${escapeHtml(state.weather.text)}</b></p>
     <p>⚓ ${state.harbor.code} ${escapeHtml(state.harbor.name)} · tier ${state.harbor.tier + 1}</p>`);
  const sw = corner('corner-sw', '▦ DECKS',
    `<p><b>You</b> ${state.player.deck.length} deck · ${state.player.discard.length} discard</p>
     <p><b>Foe</b> ${state.enemy.deck.length} deck · ${state.enemy.discard.length} discard</p>`);
  const se = corner('corner-se', '≋ SUIT CYCLE +2⚔',
    `<p class="cycle-line">≋ Tide &gt; ♨ Ember &gt; ♧ Root &gt; ≫ Gale &gt; ≋</p>
     <p>reward 🪙${state.harbor.rewardGold}${state.harbor.rewardRelic ? ' + relic' : ''} · ${state.player.comboCount} combos landed</p>`);
  return `<section class="compass-table" aria-label="Rotating twin table">
    ${nw}${cells[0]}${ne}
    ${cells[3]}${tideDialHtml(state)}${cells[1]}
    ${sw}${cells[2]}${se}
  </section>`;
}

export function handHtml(state, sideName, ui) {
  const side = state[sideName];
  const cards = side.hand.map((uid, index) => {
    const card = CARD_BY_UID[uid];
    const cost = cardCost(state, sideName, card);
    return cardHtml(uid, {
      size: sideName === 'player' ? 'hand' : 'foe',
      cost, index,
      action: sideName === 'player' ? 'hand' : '',
      selected: sideName === 'player' && ui.selectedHand === index,
      disabled: sideName === 'player' && cost > side.energy,
      fresh: ui.freshUid === uid && sideName === 'player',
      ghostTax: ghostTaxFor(state, sideName, card) > 0,
    });
  }).join('');
  const taxed = sideName === 'enemy' ? ghostTaxedUids(state).length : 0;
  const label = sideName === 'player'
    ? '◆ YOUR HAND — click a card, then a compass slot'
    : `◇ ${escapeHtml(state.enemy.captain.name.toUpperCase())}'S OPEN HAND — counter it` +
      (state.ghost
        ? ` · <b class="ghost-label">☠ GHOST rank ${state.ghost.rank}: +${GHOST_TAX}◆ tax${taxed ? ` (${taxed} hit)` : ''}</b>`
        : '');
  return `<section class="hand-row ${sideName}">
    <div class="hand-label">${label}<span>${side.hand.length} cards · ◆ ${side.energy} energy</span></div>
    <div class="hand-cards">${cards || '<p class="empty-hand">hand empty</p>'}</div>
  </section>`;
}

// The draft replaces the table for one decision: two mirror giants over
// the turning compass disc, both hands still in view above and below.
export function draftHtml(state) {
  if (state.phase !== 'draft' || state.draftPair.length === 0) return '';
  const [a, b] = state.draftPair;
  const twin = (uid, index) => {
    const other = CARD_BY_UID[state.draftPair[1 - index]];
    const suit = SUIT_BY_ID[other.suit];
    // Both twins share a rank, so either burn raises the same ghost;
    // the open foe hand shows right now how hard that ghost will bite.
    const taxedNow = state.enemy.hand
      .filter((foeUid) => CARD_BY_UID[foeUid].rank === other.rank).length;
    return `<div class="draft-choice">
      ${cardHtml(uid, { size: 'draft', action: 'draft', index, ribbon: 'KEEP THIS TWIN' })}
      <p class="draft-price">the <b style="color:${suit.color}">${suit.glyph} ${suit.name}</b> twin
        <b class="burn-text">burns forever</b> → foe +1⛨, banks
        <b style="color:${suit.color}">${suit.name} ash</b>, and its
        <b class="ghost-label">☠ ghost taxes foe rank-${other.rank} cards
        +${GHOST_TAX}◆</b>${taxedNow ? ` (<b>${taxedNow} in the open hand now</b>)` : ' (none held yet)'}</p>
    </div>`;
  };
  return `<section class="draft-panel" aria-label="Twin draft">
    <div class="draft-disc">${compassDiscSvg(state)}</div>
    <h3>⟳ TWIN DRAFT — <b>keep one twin; burn the other, its ghost haunts the open hand.</b></h3>
    <div class="draft-cards">
      ${twin(a, 0)}
      <div class="draft-vs"><span>OR</span><b>🔥</b><small>keys ← →</small></div>
      ${b ? twin(b, 1) : ''}
    </div>
  </section>`;
}

// The burn moment: frozen over the live table for a breath after every
// draft pick — kept twin glowing, burned twin in flames, price and the
// ghost it just raised labelled in type big enough to read at a glance.
export function burnMomentHtml(ui) {
  const moment = ui.burnMoment;
  if (!moment) return '';
  const state = ui.battle;
  const burned = CARD_BY_UID[moment.burned];
  const suit = SUIT_BY_ID[burned.suit];
  const taxedNow = ghostTaxedUids(state).length;
  return `<section class="burn-moment" aria-label="Twin burned">
    <div class="burn-twins">
      <div class="burn-choice">
        ${cardHtml(moment.kept, { size: 'burn', keeping: true, ribbon: '✦ KEPT' })}
      </div>
      <div class="burn-vs"><span>one twin</span><b>⟳</b><span>one fire</span></div>
      <div class="burn-choice">
        ${cardHtml(moment.burned, { size: 'burn', burning: true, ribbon: '🔥 BURNED FOREVER' })}
      </div>
    </div>
    <p class="burn-caption"><span class="burn-ghost-line">☠ GHOST TWIN rank ${burned.rank}:
      foe rank-${burned.rank} cards <b>+${GHOST_TAX}◆</b>${taxedNow ? ` — ${taxedNow} taxed in the open hand` : ''}</span>
      Its ash banks on the table
      (<b style="color:${suit.color}">${suit.glyph} ${suit.name} ash ${state.ash[burned.suit]}/${ASH_IGNITE} to ignite</b>)
      — foe <b>+1⛨ shield</b>, gone for good.</p>
  </section>`;
}

export function logHtml(state, limit = 8) {
  const rows = state.log.slice(-limit).map((entry) =>
    `<li><b>#${entry.n}</b><span>${escapeHtml(entry.text)}</span></li>`).join('');
  return `<section class="log-panel"><h3>≡ BATTLE LOG · round ${state.round}</h3>
    <ol>${rows}</ol></section>`;
}

export function relicsHtml(ui) {
  const owned = ui.relics.length
    ? ui.relics.map((r) => `<span class="relic-chip" title="${escapeHtml(r.effectName)}">${r.icon} ${escapeHtml(r.name)}<small>${escapeHtml(r.effectName)}</small></span>`).join('')
    : '<span class="relic-chip empty">win a harbor to claim a relic</span>';
  return `<section class="relics-panel"><h3>◆ RELICS ${ui.relics.length}/72 · 🪙 ${ui.gold}</h3>
    <div class="relic-chips">${owned}</div></section>`;
}

export function weatherHtml(state) {
  const w = state.weather;
  const suit = SUIT_BY_ID[w.suit];
  return `<section class="weather-panel">
    <h3>${w.icon} ${escapeHtml(w.name)} <span>weather ${w.index + 1}/24</span></h3>
    <p style="color:${suit.color}"><b>${escapeHtml(w.text)}</b></p>
    <p class="harbor-line">⚓ ${state.harbor.code} ${escapeHtml(state.harbor.name)} ·
      tier ${state.harbor.tier + 1} · reward 🪙${state.harbor.rewardGold}${state.harbor.rewardRelic ? ' + relic' : ''}</p>
  </section>`;
}

export function topBarHtml(ui, state) {
  const timer = state ? Math.max(0, Math.ceil(ui.timer)) : 45;
  return `<header class="topbar">
    <div class="brand"><span class="brand-mark">⟳</span>
      <div><h1>TIDETURN</h1><p>${GAME_HOOK}</p></div></div>
    ${state ? `<div class="top-state">ROUND <b>${state.round}</b> · TIDE <b>${SLOT_NAMES[state.tideDir]}</b>
      · SCORE <b>YOU ${state.player.score}–${state.enemy.score} FOE</b>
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
         <p>${GAME_HOOK}</p>
         <div class="cover-state">ROUND <b>${state.round}</b> · TIDE <b>${SLOT_NAMES[state.tideDir]}</b>
           · SCORE <b>YOU ${state.player.score}–${state.enemy.score} FOE</b>
           · <span class="timer ${coverTimer <= 10 ? 'urgent' : ''}">⏱ 0:${String(coverTimer).padStart(2, '0')}</span></div>
         <div class="cover-numbers"><span><b>288</b> CARDS</span><span><b>36</b> CAPTAINS</span>
         <span><b>4,096</b> HARBORS</span></div></div>`
    : '';
  const floaters = ui.floaters.map((f, i) =>
    `<span class="floater ${f.kind} ${ui.shotMode ? 'frozen' : ''}" style="left:${f.x}%;top:${f.y}%;animation-delay:${i * 0.12}s">${escapeHtml(f.text)}</span>`).join('');
  const comboBanner = ui.comboBanner
    ? `<div class="combo-banner ${ui.shotMode ? 'frozen' : ''}">✦ ${escapeHtml(ui.comboBanner)}</div>` : '';
  const centre = state.phase === 'draft' ? draftHtml(state) : tableHtml(state, ui);
  return `<div class="stage battle-stage ${ui.shake ? 'shake' : ''}">
    ${topBarHtml(ui, state)}
    ${banner}
    <main class="battle-grid">
      <aside class="rail left-rail">
        ${captainPanelHtml(state, 'enemy')}
        ${weatherHtml(state)}
        ${captainPanelHtml(state, 'player')}
        ${relicsHtml(ui)}
      </aside>
      <section class="table-column">
        ${handHtml(state, 'enemy', ui)}
        ${centre}
        ${handHtml(state, 'player', ui)}
        <div class="battle-controls">
          <span class="phase-line">${phaseText(state, ui)}</span>
          <button type="button" class="end-turn" data-action="end-turn"
            ${state.phase === 'play' && !ui.animating ? '' : 'disabled'}>⚔ END TURN [Space]</button>
          <button type="button" data-action="restart">↻ Restart</button>
        </div>
      </section>
      <aside class="rail right-rail">
        ${ashPanelHtml(state)}
        ${logHtml(state, 4)}
        <section class="tools-panel"><h3>◎ CAPTAIN'S TOOLS</h3>
          <p>1-5 select · ←↑→↓ place W/N/S/E · Space end turn</p>
          <p>C captain · H help · M mute · P pause · draft ←/→</p>
          <p>combo preview: <b>${comboPreview(state, 'player') || 'pair / triple / sequence / twin mirror'}</b></p>
        </section>
      </aside>
    </main>
    ${burnMomentHtml(ui)}
    ${comboBanner}
    <div class="floaters">${floaters}</div>
    ${ui.help ? helpHtml() : ''}
    ${ui.paused && !ui.cover ? pauseHtml() : ''}
  </div>`;
}

function phaseText(state, ui) {
  if (ui.animating) return '◇ Enemy captain is playing… read the open hand.';
  if (state.phase === 'draft') return '⟳ Twin draft: keep one, burn the other — ash + ghost tax, foe +1⛨.';
  if (state.phase === 'ended') return state.winner === 'player' ? '🏆 Harbor won!' : '☠ Harbor lost.';
  if (ui.selectedHand !== null) {
    const card = CARD_BY_UID[state.player.hand[ui.selectedHand]];
    if (card) {
      const armed = state.ash[card.suit] >= ASH_IGNITE;
      return `◆ ${card.name} selected — click a compass slot${armed ? ` (its ${card.suit} ash slot ignites +${ASH_ATTACK}⚔!)` : ' (tide arrow = +2⚔)'}.`;
    }
    return '';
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
    <div class="chart-head"><span>🗺 chart window ${win.x0}–${win.x0 + 15} × ${win.y0}–${win.y0 + 15} of the 64×64 sea</span>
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
  const captain = { index: h.captainIndex, name: h.captainName, suit: suit.id, sigil: '⚓' };
  return `<section class="harbor-detail">
    <div class="detail-head"><span class="captain-portrait big">${captainArtSvg(captain)}</span>
      <div><h3>⚓ ${h.code} · ${escapeHtml(h.name)}</h3>
      <p class="detail-captain">held by ${escapeHtml(h.captainName)}</p></div></div>
    <ul>
      <li>Chart position <b>${h.x}, ${h.y}</b> · tier <b>${h.tier + 1}/10</b> · difficulty <b>${h.difficulty}</b></li>
      <li>Favoured suit <b style="color:${suit.color}">${suit.glyph} ${suit.name}</b> · tide starts ${SLOT_NAMES[h.tidePhase]}</li>
      <li>Weather <b>${weather.icon} ${escapeHtml(weather.name)}</b> — ${escapeHtml(weather.text)}</li>
      <li>Enemy hull <b>${h.enemyHull}</b> · reward <b>🪙 ${h.rewardGold} gold</b>${h.rewardRelic ? ' + <b>a relic</b>' : ''}</li>
      <li>${cleared ? '✓ Cleared — sail again to farm gold.' : unlocked ? '◆ Open water: this harbor can be challenged.' : '🔒 Locked: clear a neighbouring harbor first.'}</li>
    </ul>
    <button type="button" class="sail-btn" data-action="sail" ${unlocked ? '' : 'disabled'}>
      ⚔ SAIL &amp; DUEL ${escapeHtml(h.name.toUpperCase())}</button>
  </section>`;
}

export function titleHtml(ui) {
  const progress = chartProgress(ui.cleared);
  const sample = ['tide-12-deep', 'ember-11-ash', 'root-10-thorns', 'gale-9-bells'];
  const captainFaces = [0, 5, 11, 17, 23, 35].map((i) =>
    `<span class="face-chip">${captainArtSvg({ index: i, suit: SUITS[i % 4].id, sigil: '⚓' })}</span>`).join('');
  return `<div class="stage title-stage">
    ${topBarHtml(ui, null)}
    <main class="title-grid">
      <section class="title-hero">
        <div class="hero-scene">${harborSceneSvg('night')}</div>
        <h2 class="hero-title">TIDETURN</h2>
        <p class="hero-hook">${GAME_HOOK}.</p>
        <div class="hero-numbers">
          <div><b>288</b><span>cards</span></div>
          <div><b>36</b><span>captains</span></div>
          <div><b>4,096</b><span>harbors</span></div>
          <div><b>72</b><span>relics</span></div>
        </div>
        <ol class="hero-steps">
          <li><b>1 · Keep one, burn one</b> — twin mirrors, opposite suits; the burned twin banks ash, shields your foe, and its <b>☠ ghost taxes</b> foe cards of its rank +1◆.</li>
          <li><b>2 · Play the turning table</b> — N/E/S/W slots rotate each round; ignite banked ash on its slot.</li>
          <li><b>3 · Read the open hand</b> — every foe card face-up, ghost-taxed ones badged; counter it, combo it, sink the hull.</li>
        </ol>
        <div class="hero-cards">${sample.map((uid) => cardHtml(uid, { size: 'hero' })).join('')}</div>
      </section>
      <section class="title-chart">
        <div class="chart-title-row"><h3>⚓ THE HARBOR CHART</h3>
          <span>${progress.cleared} cleared · ${progress.percent}% · 🪙 ${ui.gold}</span></div>
        <div class="progress-bar"><i style="width:${Math.max(1.5, progress.percent)}%"></i></div>
        ${chartGridHtml(ui)}
        <p class="chart-legend">✓ cleared · ◆ relic harbor · glyph = favoured suit · clearing unlocks neighbours</p>
        <div class="captain-strip"><span>captains waiting on the chart</span>
          <div class="face-row">${captainFaces}</div></div>
      </section>
      <aside class="title-side">
        ${harborDetailHtml(ui)}
        ${relicsHtml(ui)}
        <section class="ash-explainer">
          <h3>✦ THE ASH + GHOST CHAIN</h3>
          <p><b>Burn</b> a twin → ash of its suit banks on the table, foe +1⛨.</p>
          <p><b>☠ Ghost</b> — the burned twin haunts the foe's open hand:
            every foe card of its rank costs <b>+${GHOST_TAX}◆</b> until the
            next twin burns and a new ghost takes its place.</p>
          <p><b>Turn</b> — each suit's ash slot rotates with the compass.</p>
          <p><b>Ignite</b> ${ASH_IGNITE} banked ash by playing that suit home:
            +${ASH_ATTACK}⚔ and your captain recharges sooner.
            A <b>twin mirror</b> shatters the shield your burns fed.</p>
        </section>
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
    ? `<section class="relic-choice"><h3>◆ CLAIM A RELIC — it bends every duel after</h3><div class="relic-cards">
        ${choices.map((r, i) => `<button type="button" class="relic-card" data-action="relic" data-index="${i}">
          ${relicArtSvg(r)}<b>${escapeHtml(r.name)}</b>
          <small>${escapeHtml(r.effectName)}</small></button>`).join('')}
      </div>
      <p class="end-ash-line">🔥 <b>${summary.twinsBurned} twins burned</b> for good · ash ignited
        <b>${summary.ashSpent}×</b> · ☠ <b>${summary.ghostsRaised} ghost twins</b> haunted,
        foe paid <b>+${summary.ghostTaxPaid}◆</b> ghost tax · ash left ${SUITS.map((suit) =>
          `<span style="color:${suit.color}">${suit.glyph} ${suit.name} ${state.ash[suit.id]}</span>`).join(' · ')}</p></section>`
    : `<section class="end-ash">
        <h3>✦ THE PRICE OF THE TWINS</h3>
        <p>🔥 <b>${summary.twinsBurned} twins burned</b> for good · ash ignited
          <b>${summary.ashSpent}×</b> · ☠ <b>${summary.ghostsRaised} ghost twins</b>
          haunted the open hand, foe paid <b>+${summary.ghostTaxPaid}◆</b> ghost tax ·
          the burn pile never reshuffles.
          ${won ? 'The table turned your way.' : 'Bank ash earlier, ignite on the tide slot, let the ghost tax the foe\'s best rank, and mirror-shatter the shield your burns feed.'}</p>
        <div class="end-ash-rows">${SUITS.map((suit) =>
          `<span style="--suit:${suit.color}">${suit.glyph} ${suit.name}
            <span class="slot-ash">${ashPips(state, suit.id)}</span></span>`).join('')}</div>
      </section>`;
  return `<div class="stage end-stage ${won ? 'won' : 'lost'}">
    ${topBarHtml(ui, state)}
    <main class="end-grid">
      <section class="end-hero">
        <div class="end-scene">${harborSceneSvg(won ? 'dawn' : 'wreck')}</div>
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
          <div><b>${summary.playerScore}–${summary.enemyScore}</b><span>score</span></div>
        </div>
        ${relicRow}
        <div class="end-hands">
          <div><div class="hand-label">◆ YOUR FINAL HAND</div>
            <div class="hand-cards">${state.player.hand.slice(0, 5).map((uid) => cardHtml(uid, { size: 'end' })).join('') || '<p class="empty-hand">empty</p>'}</div></div>
          <div><div class="hand-label">◇ FOE'S FINAL HAND</div>
            <div class="hand-cards">${state.enemy.hand.slice(0, 5).map((uid) => cardHtml(uid, { size: 'end' })).join('') || '<p class="empty-hand">empty</p>'}</div></div>
        </div>
        <div class="end-actions">
          <button type="button" class="sail-btn" data-action="chart">⚓ BACK TO THE CHART</button>
          <button type="button" data-action="restart">${won ? '↻ Duel again' : '↻ Retry this harbor'}</button>
          ${won ? '<button type="button" data-action="next-harbor">⚓ Next harbor →</button>' : ''}
          <span class="end-campaign">${ui.cleared.size} harbors charted · ${ui.relics.length} relics · 🪙 ${ui.gold}</span>
        </div>
      </section>
      <aside class="end-side">
        ${captainPanelHtml(state, 'enemy')}
        ${captainPanelHtml(state, 'player')}
        ${logHtml(state, 6)}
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
        <div><h3>Keep one, burn one</h3>
          <p>Each round opens with a <b>twin draft</b>: two mirror cards, same rank,
          opposite suits. Keep one; the other <b>burns forever</b> — out of your deck,
          never reshuffled — and feeds the foe <b>+1⛨ shield</b>.</p>
          <p>Then play cards onto the compass table with your energy and END TURN.
          The enemy captain plays from an <b>open hand</b> you can read and counter.</p></div>
        <div><h3>Ghost, ash, turning table</h3>
          <p>The burned twin's <b>☠ GHOST</b> haunts that open hand: every foe
          card of the burned twin's rank costs <b>+${GHOST_TAX}◆ energy</b>
          (badged <b>GHOST +${GHOST_TAX}◆</b>) until the next twin burns and a
          new ghost replaces it. Read the foe hand at draft time to see how
          hard the haunting bites this round.</p>
          <p>The burned twin banks <b>ash of its suit</b>. Each suit's ash slot
          rotates 90° a round with the table. Bank <b>${ASH_IGNITE} ash</b> and play
          that suit onto its slot to <b>ignite: +${ASH_ATTACK}⚔</b> and your captain
          recharges a round sooner.</p>
          <p>Tide arrow slot +2⚔, suit affinity +2⚔, suit cycle
          <b>≋ &gt; ♨ &gt; ♧ &gt; ≫ &gt; ≋</b> +2⚔. Combos: pair +2, triple +5,
          sequence +4, <b>twin mirror +6</b> — and the mirror shatters the shield
          your burned twins fed.</p></div>
        <div><h3>Controls</h3>
          <p>Mouse: click card → click slot. Keys: <b>1-5</b> select, <b>←↑→↓</b> place,
          <b>Space</b> end turn, <b>C</b> captain ability, <b>H</b> help, <b>M</b> mute,
          <b>P</b> pause, draft <b>←/→</b>.</p>
          <p>At resolve each slot's card strikes through the opposing guard.
          Hull 0 loses. Burn, poison and frost tick every round; weather and
          relics bend the rules.</p></div>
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
