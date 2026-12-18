// TIDETURN app shell: campaign state, screen flow, turn animation,
// persistence, sound cues. Engine/render/ai/shots do the heavy lifting.
import {
  battleSummary, chooseDraft, createBattle, playCard, resolveRound,
  useCaptainAbility, addLog,
} from './engine.js';
import { takeAiTurn } from './ai.js';
import { RELICS } from './captains.js';
import { harborByIndex, isUnlocked, mulberry32, neighborIndexes } from './harbors.js';
import { battleHtml, endHtml, titleHtml } from './render.js';
import { bindInput, fitStage } from './input.js';
import { parseShotParams, shotUiState } from './shots.js';
import * as sfx from './audio.js';

const SAVE_KEY = 'tideturn-campaign-v1';
const root = document.getElementById('app');
const applyFit = fitStage(root);

function loadCampaign() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return {
      cleared: new Set(data.cleared ?? []),
      relics: (data.relics ?? []).map((i) => RELICS[i]).filter(Boolean),
      gold: data.gold ?? 0,
    };
  } catch {
    return null;
  }
}

function saveCampaign() {
  if (ui.shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      cleared: [...ui.cleared],
      relics: ui.relics.map((r) => r.index),
      gold: ui.gold,
    }));
  } catch { /* storage unavailable: campaign lives in memory */ }
}

function freshUi() {
  const saved = loadCampaign();
  return {
    screen: 'title', battle: null,
    cleared: saved?.cleared ?? new Set(),
    relics: saved?.relics ?? [],
    gold: saved?.gold ?? 0,
    selectedHand: null, chartX: 6, chartY: 6, filter: 'all',
    selectedHarbor: 390, muted: false, paused: false, help: false,
    animating: false, floaters: [], shake: false, timer: 45,
    cover: false, summary: null, relicChoices: [], freshUid: null,
    burnMoment: null, comboBanner: null,
    shotMode: false, rng: mulberry32((Date.now() % 2147483647) || 7),
  };
}

let ui = freshUi();
const shot = parseShotParams(window.location.search);
if (shot) {
  ui = { ...shotUiState(shot.shot, shot.seed), rng: mulberry32(shot.seed) };
}

function render() {
  if (ui.screen === 'battle') root.innerHTML = battleHtml(ui);
  else if (ui.screen === 'win') root.innerHTML = endHtml(ui, true);
  else if (ui.screen === 'loss') root.innerHTML = endHtml(ui, false);
  else root.innerHTML = titleHtml(ui);
  applyFit();
}

function float(text, kind, x, y) {
  ui.floaters = [...ui.floaters.slice(-5), { text, kind, x, y }];
}

function startBattle(harborIndex) {
  const harbor = harborByIndex(harborIndex);
  ui.battle = createBattle({
    harbor, seed: harbor.seed + ui.cleared.size * 17,
    relics: ui.relics, gold: ui.gold,
  });
  ui.screen = 'battle';
  ui.selectedHand = null;
  ui.timer = 45;
  ui.floaters = [];
  ui.burnMoment = null;
  ui.comboBanner = null;
  ui.summary = null;
  sfx.playTurnSound();
  sfx.startMusic();
  render();
}

function finishBattle() {
  const state = ui.battle;
  ui.summary = battleSummary(state);
  ui.animating = false;
  if (state.winner === 'player') {
    ui.screen = 'win';
    const firstClear = !ui.cleared.has(state.harbor.index);
    ui.cleared.add(state.harbor.index);
    if (firstClear) ui.gold += state.harbor.rewardGold;
    ui.relicChoices = state.harbor.rewardRelic && firstClear
      ? pickRelicChoices(state) : [];
    sfx.playWinSound();
  } else {
    ui.screen = 'loss';
    ui.relicChoices = [];
    sfx.playLossSound();
  }
  saveCampaign();
  render();
}

function pickRelicChoices(state) {
  const owned = new Set(ui.relics.map((r) => r.index));
  const choices = [];
  let guard = 0;
  while (choices.length < 3 && guard < 200) {
    guard += 1;
    const relic = RELICS[Math.floor(ui.rng() * RELICS.length)];
    if (owned.has(relic.index) || choices.includes(relic)) continue;
    choices.push(relic);
  }
  void state;
  return choices;
}

function afterResolve(events) {
  let hurt = 0;
  let healed = 0;
  for (const event of events) {
    if (event.type === 'damage' && event.side === 'player') hurt += event.amount;
    if (event.type === 'damage' && event.side === 'enemy') {
      float(`-${event.amount} foe hull`, 'hurt', 58, 30);
    }
    if (event.type === 'combo') {
      float(`✦ ${event.label} +${event.amount}`, 'combo', 42, 44);
      ui.comboBanner = `${event.label} +${event.amount}`;
    }
    if (event.type === 'ash') float('✦ ASH IGNITED', 'combo', 46, 52);
    if (event.type === 'heal' && event.side === 'player') healed += event.amount;
  }
  if (hurt > 0) {
    float(`-${hurt} hull`, 'hurt', 30, 62);
    ui.shake = true;
    sfx.playHitSound(hurt >= 8);
    setTimeout(() => { ui.shake = false; render(); }, 420);
  }
  if (healed > 0) float(`+${healed} hull`, 'heal', 30, 70);
  if (events.some((e) => e.type === 'combo')) sfx.playComboSound();
  if (events.some((e) => e.type === 'burn')) sfx.playBurnSound();
  setTimeout(() => { ui.floaters = []; ui.comboBanner = null; if (!ui.battle?.winner) render(); }, 1600);
}

function endTurn() {
  const state = ui.battle;
  if (!state || state.phase !== 'play' || ui.animating || ui.paused) return;
  ui.animating = true;
  ui.selectedHand = null;
  render();
  const moves = takeAiTurn(state, ui.rng);
  let step = 0;
  const playNext = () => {
    if (step < moves.length) {
      sfx.playCardSound();
      step += 1;
      render();
      setTimeout(playNext, 420);
      return;
    }
    const events = resolveRound(state);
    sfx.playTurnSound();
    ui.animating = false;
    ui.timer = 45;
    afterResolve(events);
    if (state.winner) setTimeout(finishBattle, 1100);
    render();
  };
  setTimeout(playNext, 380);
}

function dispatch(action, index) {
  const state = ui.battle;
  switch (action) {
    case 'help': ui.help = !ui.help; sfx.playClickSound(); render(); break;
    case 'mute':
      ui.muted = sfx.setMuted(!ui.muted);
      if (!ui.muted) sfx.startMusic();
      render();
      break;
    case 'pause': ui.paused = !ui.paused; render(); break;
    case 'chart':
      ui.screen = 'title'; ui.cover = false; sfx.playClickSound(); render(); break;
    case 'filter': ui.filter = index; render(); break;
    case 'pan': {
      const [dx, dy] = index.split(',').map(Number);
      ui.chartX = Math.min(63, Math.max(0, ui.chartX + dx));
      ui.chartY = Math.min(63, Math.max(0, ui.chartY + dy));
      render();
      break;
    }
    case 'harbor': {
      ui.selectedHarbor = Number(index);
      const h = harborByIndex(ui.selectedHarbor);
      ui.chartX = h.x; ui.chartY = h.y;
      sfx.playClickSound(); render();
      break;
    }
    case 'sail':
      if (isUnlocked(ui.selectedHarbor, ui.cleared)) startBattle(ui.selectedHarbor);
      break;
    case 'confirm':
      if (ui.screen === 'title') dispatch('sail', '');
      break;
    case 'restart':
      if (state) startBattle(state.harbor.index);
      break;
    case 'next-harbor': {
      const next = neighborIndexes(state.harbor.index)
        .find((n) => !ui.cleared.has(n)) ?? state.harbor.index + 1;
      ui.selectedHarbor = next;
      startBattle(next);
      break;
    }
    case 'relic': {
      const relic = ui.relicChoices[Number(index)];
      if (relic) {
        ui.relics = [...ui.relics, relic];
        ui.relicChoices = [];
        sfx.playComboSound();
        saveCampaign();
        render();
      }
      break;
    }
    case 'draft': {
      if (!state || ui.animating) break;
      const pair = [...state.draftPair];
      const kept = chooseDraft(state, Number(index));
      if (kept) {
        ui.freshUid = kept;
        ui.timer = 45;
        // Freeze the burn over the live table for a breath: kept twin
        // glowing, burned twin in flames, ash price labelled.
        if (pair.length === 2) {
          ui.burnMoment = { kept: pair[Number(index)], burned: pair[1 - Number(index)] };
          setTimeout(() => { ui.burnMoment = null; render(); }, 1500);
        }
        sfx.playDraftSound();
        sfx.playBurnSound();
        setTimeout(() => { ui.freshUid = null; }, 600);
        render();
      }
      break;
    }
    case 'hand': {
      if (!state || state.phase !== 'play' || ui.animating) break;
      const i = Number(index);
      if (i < state.player.hand.length) {
        ui.selectedHand = ui.selectedHand === i ? null : i;
        sfx.playClickSound();
        render();
      }
      break;
    }
    case 'slot-key': {
      if (state?.phase === 'draft') {
        if (index === '3') dispatch('draft', '0');
        if (index === '1') dispatch('draft', '1');
        break;
      }
      dispatch('slot', index);
      break;
    }
    case 'slot': {
      if (!state || state.phase !== 'play' || ui.animating || ui.selectedHand === null) break;
      const events = playCard(state, 'player', ui.selectedHand, Number(index));
      if (events) {
        ui.selectedHand = null;
        sfx.playCardSound();
        if (state.winner) setTimeout(finishBattle, 700);
        render();
      }
      break;
    }
    case 'captain': {
      if (!state || state.phase !== 'play' || ui.animating) break;
      if (useCaptainAbility(state, 'player')) {
        sfx.playCaptainSound();
        if (state.winner) setTimeout(finishBattle, 700);
        render();
      }
      break;
    }
    case 'end-turn': endTurn(); break;
    default: break;
  }
}

// Round timer: a soft clock — running out ends the turn for you.
setInterval(() => {
  if (ui.shotMode || ui.paused || ui.help || ui.animating) return;
  if (ui.screen !== 'battle' || ui.battle?.phase !== 'play') return;
  ui.timer -= 1;
  if (ui.timer <= 0) {
    addLog(ui.battle, '⏱ The tide clock ran out — turn ends.');
    endTurn();
  } else if (ui.timer % 5 === 0 || ui.timer <= 10) {
    render();
  }
}, 1000);

bindInput(root, dispatch);
render();
window.__tideturn = { dispatch, get ui() { return ui; } };
