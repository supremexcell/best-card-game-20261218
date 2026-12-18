// main.js — EMBERFALL DUELS application flow: screens (title,
// campaign, quick duel, how to play, duel, victory draft, defeat),
// mouse and keyboard input, AI turn sequencing with animation,
// event-driven sound and juice, localStorage saves, and the
// ?shot= staging used for the entry screenshots.

import { CARD_BY_ID, RIVALS } from './cards.js';
import {
  createDuel, beginDuel, mulligan, playUnit, playSpell, attack, endTurn,
  aiStep, legalAttackTargets, createCampaign, draftChoices, applyDraft,
  advanceCampaign, serializeCampaign, deserializeCampaign, makeUnit,
} from './duel.js';
import { makeRng, seedFromQuery } from './random.js';
import {
  renderTitle, renderQuickPick, renderHowTo, renderDuel, renderVictory,
  renderDefeat, renderGallery, floatNumber, burst, flashHit, addTrauma,
} from './render.js';
import * as sfx from './audio.js';

const SAVE_KEY = 'emberfall-duels-campaign-v1';
const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);
const shot = params.get('shot');

const app = {
  screen: 'title',
  campaign: null,
  duel: null,
  mode: 'campaign',
  tier: 2,
  quickRival: 0,
  quickDiff: 2,
  draft: null,
  ui: freshUi(),
  aiTimer: 0,
};

function freshUi() {
  return {
    selectedCard: null,
    selectedCardUnit: false,
    selectedUnit: null,
    attackTargets: null,
    targetLanes: null,
    targetOwnLanes: null,
    targetLife: false,
    banner: null,
    hint: '',
    busy: false,
  };
}

function el(id) { return document.getElementById(id); }

function fitStage() {
  const stage = el('stage');
  if (shot) {
    // Screenshot staging: pin the stage to the top-left at the exact
    // width scale so a headless capture crops cleanly to the stage.
    stage.style.left = '0';
    stage.style.top = '0';
    stage.style.transformOrigin = '0 0';
    stage.style.transform = 'scale(' + (window.innerWidth / 768) + ')';
    return;
  }
  const scale = Math.min(window.innerWidth / 768, window.innerHeight / 480);
  stage.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
}

function draw() {
  const host = el('app');
  if (app.screen === 'title') host.innerHTML = renderTitle(app.campaign, !!loadSave());
  else if (app.screen === 'quick') host.innerHTML = renderQuickPick(app.quickRival, app.quickDiff);
  else if (app.screen === 'gallery') host.innerHTML = renderGallery();
  else if (app.screen === 'howto') host.innerHTML = renderHowTo();
  else if (app.screen === 'duel') host.innerHTML = renderDuel(app.duel, app.ui);
  else if (app.screen === 'victory') host.innerHTML = renderVictory(app.duel, app.draft, app.campaign, app.mode);
  else if (app.screen === 'defeat') host.innerHTML = renderDefeat(app.duel, app.campaign, app.mode);
  processEvents();
}

function saveCampaign() {
  if (app.campaign) {
    try { localStorage.setItem(SAVE_KEY, serializeCampaign(app.campaign)); } catch (e) { /* storage unavailable */ }
  }
}

function loadSave() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? deserializeCampaign(text) : null;
  } catch (e) {
    return null;
  }
}

function startCampaign(fresh) {
  if (fresh || !app.campaign) app.campaign = createCampaign(seed);
  app.mode = 'campaign';
  const rival = RIVALS[Math.min(app.campaign.rivalIndex, RIVALS.length - 1)];
  app.tier = rival.tier;
  app.duel = createDuel({ seed: seed + app.campaign.rivalIndex * 101, rival, playerDeck: app.campaign.deck });
  app.ui = freshUi();
  app.screen = 'duel';
  saveCampaign();
  draw();
}

function startQuick() {
  app.mode = 'quick';
  const rival = RIVALS[app.quickRival];
  app.tier = app.quickDiff;
  const deck = app.campaign ? app.campaign.deck : undefined;
  app.duel = createDuel({ seed: seed + app.quickRival * 77 + app.quickDiff, rival, playerDeck: deck });
  app.ui = freshUi();
  app.screen = 'duel';
  draw();
}

function finishDuelIfOver() {
  const state = app.duel;
  if (!state || state.winner === null) return false;
  clearTimeout(app.aiTimer);
  if (state.winner === 0) {
    sfx.playVictory();
    if (app.mode === 'campaign' && app.campaign) {
      app.draft = draftChoices(app.campaign, makeRng(seed + state.turnCount * 13 + app.campaign.rivalIndex));
      app.screen = 'victory';
    } else {
      app.draft = null;
      app.screen = 'victory';
    }
  } else {
    sfx.playDefeat();
    app.screen = 'defeat';
  }
  draw();
  return true;
}

function unitEl(side, lane) {
  return document.querySelector('.slot ' + (side === 0 ? '.unit' : '.unit') + '[data-lane="' + lane + '"]')
    || document.querySelectorAll('.lane')[lane]?.querySelector(side === 0 ? '.my-slot .unit' : '.foe-slot .unit');
}

function processEvents() {
  const state = app.duel;
  if (!state || !state.events.length) return;
  const events = state.events.splice(0, state.events.length);
  for (const ev of events) {
    if (ev.type === 'play') sfx.playCardSnap();
    else if (ev.type === 'spell') { sfx.playCardSnap(); }
    else if (ev.type === 'attack') sfx.playHit(false);
    else if (ev.type === 'unitDamage' && ev.amount > 0) {
      const u = unitEl(ev.side, ev.lane);
      floatNumber(u, '-' + ev.amount, 'dmg');
      flashHit(u);
    } else if (ev.type === 'lifeDamage' && ev.amount > 0) {
      const orb = document.querySelector(ev.side === 0 ? '.lifeorb.mine' : '.lifeorb:not(.mine)');
      floatNumber(orb, '-' + ev.amount, 'dmg big');
      if (ev.amount >= 4) addTrauma(0.45);
    } else if (ev.type === 'heal' && ev.amount > 0) {
      const orb = document.querySelector(ev.side === 0 ? '.lifeorb.mine' : '.lifeorb:not(.mine)');
      floatNumber(orb, '+' + ev.amount, 'heal');
      sfx.playHeal();
    } else if (ev.type === 'unitDeath') {
      sfx.playDeath();
      burst(unitEl(ev.side, ev.lane), '#ffb347', 16);
    } else if (ev.type === 'unitShield' || ev.type === 'lifeShield') {
      sfx.playShield();
    } else if (ev.type === 'resonance') {
      sfx.playResonance(ev.el);
      app.ui.banner = ev.el;
      setTimeout(() => { app.ui.banner = null; if (app.screen === 'duel') draw(); }, 1600);
      burst(document.querySelector('.board'), '#ffd97a', 20);
      if (app.screen === 'duel') {
        const host = el('app');
        host.innerHTML = renderDuel(state, app.ui);
      }
    } else if (ev.type === 'fatigue') {
      sfx.playHit(true);
    }
  }
}

function clearSelection() {
  app.ui.selectedCard = null;
  app.ui.selectedCardUnit = false;
  app.ui.selectedUnit = null;
  app.ui.attackTargets = null;
  app.ui.targetLanes = null;
  app.ui.targetOwnLanes = null;
  app.ui.targetLife = false;
  app.ui.hint = '';
}

function selectCard(index) {
  const state = app.duel;
  if (!state || state.active !== 0 || app.ui.busy || state.phase !== 'play') return;
  const card = CARD_BY_ID[state.sides[0].hand[index]];
  if (!card) return;
  clearSelection();
  if (state.sides[0].ember < card.cost) {
    app.ui.hint = 'Not enough Ember for ' + card.name + ' (cost ' + card.cost + ').';
    draw();
    return;
  }
  app.ui.selectedCard = index;
  if (card.type === 'unit') {
    app.ui.selectedCardUnit = true;
    app.ui.hint = 'Choose a lane for ' + card.name + '.';
  } else if (card.target === 'none') {
    playSpell(state, 0, index, null);
    clearSelection();
    afterPlayerAction();
    return;
  } else if (card.target === 'unit') {
    if (card.effect === 'buff') {
      app.ui.targetOwnLanes = state.sides[0].lanes.map((u, l) => (u ? l : -1)).filter((l) => l >= 0);
      app.ui.hint = 'Choose one of your units for ' + card.name + '.';
    } else {
      app.ui.targetLanes = state.sides[1].lanes.map((u, l) => (u ? l : -1)).filter((l) => l >= 0);
      app.ui.hint = 'Choose a rival unit for ' + card.name + '.';
    }
  } else if (card.target === 'any') {
    app.ui.targetLanes = state.sides[1].lanes.map((u, l) => (u ? l : -1)).filter((l) => l >= 0);
    app.ui.targetLife = true;
    app.ui.hint = 'Choose a rival unit, or strike ' + state.rival.name + ' directly.';
  }
  sfx.playClick();
  draw();
}

function afterPlayerAction() {
  if (finishDuelIfOver()) return;
  draw();
}

function runAiTurn() {
  const state = app.duel;
  if (!state || state.winner !== null) { finishDuelIfOver(); return; }
  app.ui.busy = true;
  draw();
  const step = () => {
    if (!app.duel || app.duel.winner !== null) { app.ui.busy = false; finishDuelIfOver(); return; }
    const action = aiStep(state, 1, app.tier);
    draw();
    if (state.winner !== null) { app.ui.busy = false; finishDuelIfOver(); return; }
    if (action) {
      app.aiTimer = setTimeout(step, 680);
    } else {
      app.ui.busy = false;
      endTurn(state);
      draw();
      finishDuelIfOver();
    }
  };
  app.aiTimer = setTimeout(step, 420);
}

function onAction(action, dataset) {
  sfx.playClick();
  const state = app.duel;
  if (action === 'campaign') startCampaign(true);
  else if (action === 'continue') { app.campaign = loadSave() || createCampaign(seed); startCampaign(false); }
  else if (action === 'quick') { app.screen = 'quick'; draw(); }
  else if (action === 'gallery') { app.screen = 'gallery'; draw(); }
  else if (action === 'howto') { app.screen = 'howto'; draw(); }
  else if (action === 'title') { clearTimeout(app.aiTimer); app.screen = 'title'; draw(); }
  else if (action === 'pick-rival') { app.quickRival = parseInt(dataset.index, 10); draw(); }
  else if (action === 'pick-diff') { app.quickDiff = parseInt(dataset.value, 10); draw(); }
  else if (action === 'start-quick') startQuick();
  else if (action === 'keep-hand') { beginDuel(state); draw(); }
  else if (action === 'mulligan') { mulligan(state, 0); draw(); }
  else if (action === 'select-card') selectCard(parseInt(dataset.index, 10));
  else if (action === 'play-lane') {
    const lane = parseInt(dataset.lane, 10);
    if (app.ui.selectedCard !== null && playUnit(state, 0, app.ui.selectedCard, lane)) {
      clearSelection();
      afterPlayerAction();
    }
  } else if (action === 'target-unit') {
    const side = parseInt(dataset.side, 10);
    const lane = parseInt(dataset.lane, 10);
    if (app.ui.selectedCard !== null && playSpell(state, 0, app.ui.selectedCard, { side, lane })) {
      clearSelection();
      afterPlayerAction();
    }
  } else if (action === 'target-life') {
    if (app.ui.selectedCard !== null && playSpell(state, 0, app.ui.selectedCard, { life: 1 })) {
      clearSelection();
      afterPlayerAction();
    }
  } else if (action === 'select-unit') {
    const lane = parseInt(dataset.lane, 10);
    clearSelection();
    app.ui.selectedUnit = lane;
    app.ui.attackTargets = legalAttackTargets(state, 0, lane);
    const t = app.ui.attackTargets[0];
    app.ui.hint = t && t.life !== undefined
      ? 'Lane open — click the rival life orb to strike for ' + (state.sides[0].lanes[lane] ? '' : '') + 'damage.'
      : 'Click the highlighted unit to attack' + (t && t.intercept ? ' (Guard intercepts!)' : '') + '.';
    draw();
  } else if (action === 'confirm-attack' || action === 'confirm-attack-life') {
    if (app.ui.selectedUnit !== null && attack(state, 0, app.ui.selectedUnit)) {
      clearSelection();
      afterPlayerAction();
    }
  } else if (action === 'end-turn') {
    if (state.active === 0 && !app.ui.busy) {
      clearSelection();
      endTurn(state);
      if (!finishDuelIfOver()) runAiTurn();
    }
  } else if (action === 'draft') {
    if (app.campaign && applyDraft(app.campaign, dataset.id)) {
      advanceCampaign(app.campaign, state);
      saveCampaign();
      app.draft = null;
      if (app.campaign.finished) {
        app.screen = 'title';
        draw();
      } else {
        startCampaign(false);
      }
    }
  } else if (action === 'rematch') {
    if (app.mode === 'campaign') startCampaign(false);
    else startQuick();
  }
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-action]');
  if (t) onAction(t.dataset.action, t.dataset);
});

document.addEventListener('keydown', (ev) => {
  const state = app.duel;
  if (ev.key === 'm' || ev.key === 'M') { sfx.setMuted(!sfx.isMuted()); return; }
  if (app.screen !== 'duel' || !state || app.ui.busy) return;
  if (state.phase === 'mulligan') {
    if (ev.key === 'Enter' || ev.key === ' ') { beginDuel(state); draw(); }
    return;
  }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 7) { selectCard(n - 1); return; }
  const laneKeys = { q: 0, w: 1, e: 2, Q: 0, W: 1, E: 2 };
  if (ev.key in laneKeys) {
    const lane = laneKeys[ev.key];
    if (app.ui.selectedCard !== null && app.ui.selectedCardUnit) {
      if (playUnit(state, 0, app.ui.selectedCard, lane)) { clearSelection(); afterPlayerAction(); }
    } else if (state.sides[0].lanes[lane] && state.sides[0].lanes[lane].ready) {
      onAction('select-unit', { lane: String(lane) });
    }
    return;
  }
  if (ev.key === ' ') {
    ev.preventDefault();
    onAction('end-turn', {});
  } else if (ev.key === 'Escape') {
    clearSelection();
    draw();
  } else if (ev.key === 'Enter') {
    if (app.ui.selectedUnit !== null) onAction('confirm-attack', {});
  }
});

window.addEventListener('resize', fitStage);

// ---- screenshot staging (?shot=cover|title|victory|defeat) ----

function stageCover() {
  // v2 cover: a fuller, more dramatic mid-duel moment — all three
  // lanes occupied on both sides, a Flame Resonance banner mid-
  // sweep, life totals at 9 vs 14, one unit selected with its
  // target highlighted, and big floating damage over the rival orb.
  const rival = RIVALS[8];
  const state = createDuel({ seed: 7, rival });
  beginDuel(state);
  state.round = 7;
  state.turnCount = 13;
  const me = state.sides[0];
  const foe = state.sides[1];
  me.life = 9;
  foe.life = 14;
  me.emberMax = 7;
  me.ember = 6;
  me.lifeShield = 2;
  me.hand = ['ash-lancer', 'inferno-surge', 'tide-oracle', 'quake-slam', 'crosswind'];
  foe.hand = ['gust-rider', 'slow-burn', 'sky-lancer', 'gale-gust', 'undertow', 'cloud-warden'];
  me.lanes[0] = makeUnit('flame-herald', 0);
  me.lanes[1] = makeUnit('obsidian-warden', 0);
  me.lanes[2] = makeUnit('cyclone-duelist', 0);
  me.lanes[0].ready = true;
  me.lanes[0].tempAtk = 1;
  me.lanes[1].ready = false;
  me.lanes[2].ready = true;
  foe.lanes[0] = makeUnit('storm-herald', 1);
  foe.lanes[1] = makeUnit('pearl-warden', 1);
  foe.lanes[2] = makeUnit('tempest-drake', 1);
  foe.lanes[0].hp = 2;
  foe.lanes[2].hp = 4;
  me.playedByElement = { flame: 2, tide: 1, stone: 1, gale: 0 };
  me.resonanceDone.flame = true;
  me.stats = { cardsPlayed: 13, resonances: 3, damageDealt: 21, unitsKilled: 4, spellsCast: 3 };
  state.log = [
    'Flame Resonance: +1 ATK',
    'You play Cyclone Duelist',
    'Obsidian Warden holds',
    'Storm Herald at 2 HP',
  ];
  state.events = [];
  app.duel = state;
  app.mode = 'campaign';
  app.ui = freshUi();
  app.ui.selectedUnit = 0;
  app.ui.attackTargets = legalAttackTargets(state, 0, 0);
  app.ui.banner = 'flame';
  app.ui.hint = 'Flame Herald ready — click Storm Herald.';
  app.screen = 'duel';
  draw();
  // Pin the mid-action damage numbers so the still render keeps
  // them (the live float animation would expire before capture).
  const pinFloat = (anchor, text) => {
    if (!anchor) return;
    const host = document.getElementById('fxlayer');
    const stage = document.getElementById('stage');
    if (!host || !stage) return;
    const r = anchor.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const scale = sr.width / 768;
    const el = document.createElement('div');
    el.className = 'floatnum dmg big shotpin';
    el.textContent = text;
    el.style.left = ((r.left - sr.left) / scale + r.width / scale / 2 + 26) + 'px';
    el.style.top = ((r.top - sr.top) / scale - 18) + 'px';
    host.appendChild(el);
  };
  setTimeout(() => {
    const u = document.querySelectorAll('.lane')[0]?.querySelector('.foe-slot .unit');
    pinFloat(u, '-5');
    pinFloat(document.querySelector('.lifeorb:not(.mine)'), '-6');
    burst(u, '#ffb347', 18);
  }, 60);
}

function stageTitle() {
  app.campaign = createCampaign(seed);
  app.campaign.rivalIndex = 3;
  app.campaign.wins = 3;
  app.screen = 'title';
  draw();
}

function stageVictory() {
  const state = createDuel({ seed: 11, rival: RIVALS[5] });
  beginDuel(state);
  state.winner = 0;
  state.phase = 'over';
  state.turnCount = 23;
  state.sides[0].life = 17;
  state.sides[0].stats = { cardsPlayed: 14, resonances: 3, damageDealt: 31, unitsKilled: 5, spellsCast: 4 };
  app.duel = state;
  app.mode = 'campaign';
  app.campaign = createCampaign(seed);
  app.campaign.rivalIndex = 5;
  app.campaign.wins = 6;
  app.campaign.deck.push('magma-brute', 'abyss-leviathan', 'tempest-drake', 'inferno-surge', 'crosswind');
  app.draft = ['wildfire-colossus', 'tide-oracle', 'obsidian-warden'];
  app.screen = 'victory';
  draw();
}

function stageDefeat() {
  const state = createDuel({ seed: 13, rival: RIVALS[8] });
  beginDuel(state);
  state.winner = 1;
  state.phase = 'over';
  state.turnCount = 31;
  state.sides[0].life = 0;
  state.sides[0].stats = { cardsPlayed: 19, resonances: 4, damageDealt: 27, unitsKilled: 6, spellsCast: 6 };
  app.duel = state;
  app.mode = 'campaign';
  app.campaign = createCampaign(seed);
  app.campaign.rivalIndex = 8;
  app.campaign.wins = 8;
  app.campaign.bestResonance = 4;
  app.screen = 'defeat';
  draw();
}

fitStage();
if (shot === 'cover') stageCover();
else if (shot === 'title') stageTitle();
else if (shot === 'victory') stageVictory();
else if (shot === 'defeat') stageDefeat();
else {
  app.campaign = loadSave();
  app.screen = 'title';
  draw();
}
