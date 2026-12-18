// render.js — DOM rendering for EMBERFALL DUELS. Cards are styled
// DOM elements with big readable numbers, element-colored frames and
// hand-drawn inline SVG icons; the table is layered CSS gradients.
// Juice (trauma shake, hit flash, floating numbers, particle
// bursts) is hand-rolled here and gated by prefers-reduced-motion.

import { ELEMENTS, CARD_BY_ID, RIVALS, KEYWORD_TEXT } from './cards.js';
import { unitAtk, runningScore, scoreBreakdown, recentLog, legalAttackTargets } from './duel.js';
import { CARD_GALLERY, RIVAL_LADDER, gallerySummary } from './gallery.js';

const REDUCED = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ICONS = {
  flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4-3 5-3 8a3 3 0 0 0 6 0c0-1-.5-2-1-3 2 1 3.5 3 3.5 5.5A5.5 5.5 0 0 1 12 18a5.5 5.5 0 0 1-5.5-5.5C6.5 8 10 6 12 2z" fill="currentColor"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2.5c3 4.5 6 8.2 6 11.5a6 6 0 1 1-12 0C6 10.7 9 7 12 2.5z" fill="currentColor"/></svg>',
  rock: '<svg viewBox="0 0 24 24"><path d="M4 17l3-8 5-4 6 3 2 9-5 3H8z" fill="currentColor"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M3 8h9a3 3 0 1 0-3-3M2 12h13a3 3 0 1 1-3 3M4 16h6a2.5 2.5 0 1 1-2.5 2.5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M4 20l2.5-.5L19 7l-2-2L4.5 17.5zM14 4l6 6-2.5 1L13 6.5z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-4.8-8-11a4.6 4.6 0 0 1 8-3.2A4.6 4.6 0 0 1 20 10c0 6.2-8 11-8 11z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="currentColor"/></svg>',
  ember: '<svg viewBox="0 0 24 24"><path d="M12 3l4 6-4 12L8 9z" fill="currentColor"/></svg>',
  deck: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="6" width="8" height="5" rx="1" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" fill="currentColor"/></svg>',
};

export function elIcon(el, cls) {
  return '<span class="elicon ' + (cls || '') + '" style="color:' + ELEMENTS[el].color + '">' + ICONS[ELEMENTS[el].glyph] + '</span>';
}

const KW_ICON = { guard: 'shield', swift: 'wind', pierce: 'sword', lifedrain: 'heart', thorns: 'flame', shield: 'shield' };

export function kwChips(kwList) {
  if (!kwList.length) return '';
  return '<span class="kwchips">' + kwList.map((k) =>
    '<span class="kwchip kw-' + k + '">' + ICONS[KW_ICON[k]] + KEYWORD_TEXT[k] + '</span>').join('') + '</span>';
}

export function cardHTML(card, opts) {
  const o = opts || {};
  const E = ELEMENTS[card.el];
  const kw = card.kw.map((k) => KEYWORD_TEXT[k]).join(' · ');
  const stats = card.type === 'unit'
    ? '<div class="card-stats"><span class="stat atk">' + ICONS.sword + '<b>' + card.atk + '</b></span><span class="stat hp">' + ICONS.heart + '<b>' + card.hp + '</b></span></div>'
    : '<div class="card-stats spell"><span class="spelltag">SPELL</span></div>';
  return '<div class="card el-' + card.el + (o.cls ? ' ' + o.cls : '') + '" style="--elc:' + E.color + ';--eld:' + E.deep + '"'
    + (o.attrs || '') + '>'
    + '<div class="card-cost">' + card.cost + '</div>'
    + '<div class="card-el">' + elIcon(card.el) + '</div>'
    + '<div class="card-name">' + card.name + '</div>'
    + '<div class="card-art"><span class="art-glyph">' + ICONS[E.glyph] + '</span><span class="art-rings"></span></div>'
    + '<div class="card-type">' + E.name + ' ' + (card.type === 'unit' ? 'Unit' : 'Spell') + '</div>'
    + kwChips(card.kw)
    + '<div class="card-text">' + card.text + '</div>'
    + stats
    + '</div>';
}

export function unitHTML(unit, opts) {
  const o = opts || {};
  const card = CARD_BY_ID[unit.cardId];
  const E = ELEMENTS[card.el];
  const kw = card.kw.map((k) => KEYWORD_TEXT[k]).join(' · ');
  const badges = [];
  if (unit.shield > 0) badges.push('<span class="badge shieldb">' + ICONS.shield + unit.shield + '</span>');
  if (unit.burnTurns > 0) badges.push('<span class="badge burnb">' + ICONS.flame + unit.burnDmg + '</span>');
  if (unit.tempAtk > 0) badges.push('<span class="badge buffb">+' + unit.tempAtk + ' ATK</span>');
  const hpCls = unit.hp < unit.maxHp ? ' hurt' : '';
  return '<div class="unit el-' + card.el + (unit.ready ? ' ready' : ' spent') + (o.cls ? ' ' + o.cls : '') + '" style="--elc:' + E.color + ';--eld:' + E.deep + '"'
    + (o.attrs || '') + '>'
    + '<div class="unit-cost">' + card.cost + '</div>'
    + '<div class="unit-el">' + elIcon(card.el) + '</div>'
    + '<div class="unit-name">' + card.name + '</div>'
    + '<div class="unit-art"><span class="art-glyph">' + ICONS[E.glyph] + '</span></div>'
    + (kw ? '<div class="unit-kw">' + kwChips(unit.kw) + '</div>' : '<div class="unit-kw dim">—</div>')
    + '<div class="unit-badges">' + badges.join('') + '</div>'
    + '<div class="card-stats"><span class="stat atk">' + ICONS.sword + '<b>' + unitAtk(unit) + '</b></span><span class="stat hp' + hpCls + '">' + ICONS.heart + '<b>' + unit.hp + '</b></span></div>'
    + '</div>';
}

function cardBackHTML() {
  return '<div class="cardback"><span class="back-glyph">' + ICONS.flame + '</span></div>';
}

export function lifeOrbHTML(side, state, opts) {
  const o = opts || {};
  const s = state.sides[side];
  const shield = s.lifeShield > 0 ? '<span class="orb-shield">' + ICONS.shield + s.lifeShield + '</span>' : '';
  return '<div class="lifeorb' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attrs || '') + '>'
    + '<span class="orb-heart">' + ICONS.heart + '</span><b>' + Math.max(0, s.life) + '</b>' + shield + '</div>';
}

function emberPipsHTML(s) {
  let pips = '';
  for (let i = 0; i < s.emberMax; i++) pips += '<span class="pip' + (i < s.ember ? ' on' : '') + '">' + ICONS.ember + '</span>';
  return '<div class="emberrow"><span class="emberlabel">EMBER ' + s.ember + '/' + s.emberMax + '</span>' + pips + '</div>';
}

function resonancePipsHTML(s) {
  let html = '<div class="resrow"><span class="reslabel">RESONANCE</span>';
  for (const el of ['flame', 'tide', 'stone', 'gale']) {
    const n = Math.min(2, s.playedByElement[el]);
    const done = s.resonanceDone[el];
    html += '<span class="resgroup' + (done ? ' done' : '') + '" title="' + ELEMENTS[el].name + '">' + elIcon(el)
      + '<span class="respip' + (n >= 1 ? ' on' : '') + '"></span><span class="respip' + (n >= 2 ? ' on' : '') + '"></span></span>';
  }
  return html + '</div>';
}

export function renderDuel(state, ui) {
  const me = state.sides[0];
  const foe = state.sides[1];
  const rival = state.rival;
  const foeBacks = foe.hand.map(() => cardBackHTML()).join('');
  let lanes = '';
  for (let lane = 0; lane < 3; lane++) {
    const fu = foe.lanes[lane];
    const mu = me.lanes[lane];
    let foeCls = '';
    let foeAttrs = '';
    if (ui.targetLanes && ui.targetLanes.includes(lane)) { foeCls = 'targetable'; foeAttrs = ' data-action="target-unit" data-side="1" data-lane="' + lane + '"'; }
    if (ui.attackTargets && ui.attackTargets.some((t) => t.side === 1 && t.lane === lane)) { foeCls = 'targetable'; foeAttrs = ' data-action="confirm-attack" data-lane="' + lane + '"'; }
    let myCls = '';
    let myAttrs = '';
    if (ui.selectedUnit === lane) myCls = 'selected';
    if (mu && mu.ready && state.active === 0 && !ui.busy) myAttrs = ' data-action="select-unit" data-lane="' + lane + '"';
    if (ui.targetOwnLanes && ui.targetOwnLanes.includes(lane)) { myCls += ' targetable'; myAttrs = ' data-action="target-unit" data-side="0" data-lane="' + lane + '"'; }
    const laneOpen = !mu && ui.selectedCard !== null && ui.selectedCardUnit;
    lanes += '<div class="lane">'
      + '<div class="slot foe-slot">' + (fu ? unitHTML(fu, { cls: foeCls, attrs: foeAttrs }) : '<div class="emptyslot">—</div>') + '</div>'
      + '<div class="lane-label">LANE ' + (lane + 1) + '</div>'
      + '<div class="slot my-slot' + (laneOpen ? ' laneopen' : '') + '"' + (laneOpen ? ' data-action="play-lane" data-lane="' + lane + '"' : '') + '>'
      + (mu ? unitHTML(mu, { cls: myCls, attrs: myAttrs }) : '<div class="emptyslot">' + (laneOpen ? 'PLAY HERE' : '—') + '</div>') + '</div>'
      + '</div>';
  }
  const hand = me.hand.map((id, i) => {
    const card = CARD_BY_ID[id];
    const afford = me.ember >= card.cost && state.active === 0 && !ui.busy;
    return cardHTML(card, {
      cls: 'handcard' + (afford ? ' afford' : ' dim') + (ui.selectedCard === i ? ' raised' : ''),
      attrs: ' data-action="select-card" data-index="' + i + '" style="--tilt:' + ((i - (me.hand.length - 1) / 2) * 3) + 'deg"',
    });
  }).join('');
  const log = recentLog(state, 4).map((l) => '<div class="logline">' + l + '</div>').join('');
  const foeOrbTarget = (ui.targetLife || (ui.attackTargets && ui.attackTargets.some((t) => t.life !== undefined)));
  const banner = ui.banner ? '<div class="resbanner" style="--elc:' + ELEMENTS[ui.banner].color + '">' + elIcon(ui.banner) + ' ' + ELEMENTS[ui.banner].name.toUpperCase() + ' RESONANCE!</div>' : '';
  const hint = ui.hint ? '<div class="hintbar">' + ui.hint + '</div>' : '';
  const mulligan = state.phase === 'mulligan'
    ? '<div class="overlay"><div class="panel mulligan-panel"><h2>Opening hand</h2><p>Keep these cards, or shuffle them back and draw a fresh hand — once.</p><div class="mulligan-hand">' + me.hand.map((id) => cardHTML(CARD_BY_ID[id], { cls: 'mini' })).join('') + '</div><div class="btnrow"><button class="btn gold" data-action="keep-hand">Keep hand</button><button class="btn" data-action="mulligan">Mulligan once</button></div></div></div>'
    : '';
  return '<div class="screen duel">'
    + '<div class="topbar">'
    + '<div class="rivalid"><span class="portrait">' + rival.initials + '</span><span class="rivalname"><b>' + rival.name + '</b><small>' + rival.epithet + ' · ' + rival.passiveText + '</small></span></div>'
    + '<div class="foehand">' + foeBacks + '<span class="handcount">' + foe.hand.length + ' cards</span></div>'
    + lifeOrbHTML(1, state, { cls: foeOrbTarget ? 'targetable' : '', attrs: foeOrbTarget ? ' data-action="' + (ui.targetLife ? 'target-life' : 'confirm-attack-life') + '"' : '' })
    + '<div class="pilecounts"><span>' + ICONS.deck + ' ' + foe.deck.length + '</span><span>Discard ' + foe.discard.length + '</span></div>'
    + '<div class="turnbox"><b>TURN ' + state.round + '</b><span>Score ' + runningScore(state, 0) + '</span></div>'
    + '</div>'
    + '<div class="board">' + lanes + banner + '</div>'
    + '<div class="bottombar">'
    + '<div class="myhud">' + lifeOrbHTML(0, state, { cls: 'mine' }) + emberPipsHTML(me) + resonancePipsHTML(me)
    + '<div class="pilecounts mine"><span>' + ICONS.deck + ' Deck ' + me.deck.length + '</span><span>Discard ' + me.discard.length + '</span></div></div>'
    + '<div class="handfan">' + hand + '</div>'
    + '<div class="sidepanel"><div class="logbox"><div class="logtitle">COMBAT LOG</div>' + log + '</div>'
    + hint
    + '<button class="btn gold endturn" data-action="end-turn"' + (state.active !== 0 || ui.busy ? ' disabled' : '') + '>END TURN</button>'
    + '<div class="keys">1–7 card · Q/W/E lane · Space end · M mute</div></div>'
    + '</div>'
    + mulligan
    + '</div>';
}

function ladderHTML(campaign, mode) {
  return RIVALS.map((r, i) => {
    const beaten = campaign && i < campaign.rivalIndex;
    const current = campaign && i === campaign.rivalIndex && mode === 'campaign';
    const stars = '★'.repeat(r.tier) + '☆'.repeat(3 - r.tier);
    return '<div class="rung' + (beaten ? ' beaten' : '') + (current ? ' current' : '') + (i === RIVALS.length - 1 ? ' boss' : '') + '">'
      + '<span class="portrait sm">' + r.initials + '</span><span class="rungname"><b>' + r.name + (i === RIVALS.length - 1 ? ' ★ FINAL BOSS' : '') + '</b><small>' + r.epithet + '</small></span>'
      + '<span class="rungtier">' + stars + '</span>' + (beaten ? '<span class="beatenmark">BEATEN</span>' : '') + '</div>';
  }).join('');
}

export function renderTitle(campaign, hasSave) {
  const showcase = ['wildfire-colossus', 'tide-oracle', 'obsidian-warden', 'cyclone-duelist']
    .map((id) => cardHTML(CARD_BY_ID[id], { cls: 'showcase' })).join('');
  const progress = hasSave && campaign && campaign.rivalIndex > 0
    ? '<button class="btn gold big" data-action="continue">Continue — Rival ' + (Math.min(RIVALS.length, campaign.rivalIndex + 1)) + ' of ' + RIVALS.length + '</button>'
    : '';
  return '<div class="screen title">'
    + '<div class="title-left">'
    + '<div class="kicker">A CARD BATTLER OF FOUR ELEMENTS</div>'
    + '<h1 class="gametitle">EMBERFALL<br>DUELS</h1>'
    + '<p class="tagline">48 cards · 4 elements · 3 lanes · 9 rivals.<br>Chain two cards of one element to ignite a Resonance.</p>'
    + '<div class="btncol">'
    + progress
    + '<button class="btn gold big" data-action="campaign">Campaign</button>'
    + '<button class="btn big" data-action="quick">Quick Duel</button>'
    + '<button class="btn big" data-action="gallery">Card Gallery</button>'
    + '<button class="btn big" data-action="howto">How to Play</button>'
    + '</div>'
    + '<div class="title-keys">Mouse + keyboard · seed shown in the URL (?seed=N)</div>'
    + '</div>'
    + '<div class="title-right">'
    + '<div class="laddertitle">THE EMBERFALL LADDER — 9 RIVALS</div>'
    + '<div class="ladder">' + ladderHTML(campaign, 'campaign') + '</div>'
    + '<div class="showcase-row">' + showcase + '</div>'
    + '</div>'
    + '</div>';
}

export function renderGallery() {
  const sum = gallerySummary();
  const sections = ['flame', 'tide', 'stone', 'gale'].map((el) => {
    const cards = CARD_GALLERY.filter((e) => e.el === el)
      .map((e) => cardHTML(CARD_BY_ID[e.id], { cls: 'gallerycard' })).join('');
    return '<div class="gallery-el"><h3 style="color:' + ELEMENTS[el].color + '">' + elIcon(el) + ' ' + ELEMENTS[el].name + ' — 12 cards</h3><div class="gallery-grid">' + cards + '</div></div>';
  }).join('');
  const ladder = RIVAL_LADDER.map((r) =>
    '<div class="gallery-rival"><span class="portrait sm">' + r.initials + '</span><span class="rungname"><b>' + r.rung + '. ' + r.name + (r.finalBoss ? ' — FINAL BOSS' : '') + '</b><small>' + r.epithet + ' · ' + r.tierName + ' · ' + r.passiveText + '</small></span></div>').join('');
  return '<div class="screen gallery"><h2 class="screentitle">Card Gallery</h2>'
    + '<p class="sub">' + sum.totalCards + ' cards (' + sum.units + ' units, ' + sum.spells + ' spells) · ' + sum.elements + ' elements · ' + sum.rivals + ' rivals. Scroll to browse the full pool.</p>'
    + '<div class="gallery-scroll">' + sections + '<div class="gallery-el"><h3 style="color:#ffd97a">The Emberfall Ladder — 9 rivals</h3>' + ladder + '</div></div>'
    + '<div class="btnrow center"><button class="btn gold big" data-action="title">Back to title</button></div>'
    + '</div>';
}

export function renderQuickPick(selectedRival, difficulty) {
  const rows = RIVALS.map((r, i) => '<div class="rung pick' + (i === selectedRival ? ' current' : '') + '" data-action="pick-rival" data-index="' + i + '">'
    + '<span class="portrait sm">' + r.initials + '</span><span class="rungname"><b>' + r.name + '</b><small>' + r.epithet + ' — ' + r.passiveText + '</small></span>'
    + '<span class="rungtier">' + '★'.repeat(r.tier) + '</span></div>').join('');
  const diffs = [[1, 'Novice'], [2, 'Adept'], [3, 'Master']].map(([v, label]) =>
    '<button class="btn' + (difficulty === v ? ' gold' : '') + '" data-action="pick-diff" data-value="' + v + '">' + label + '</button>').join('');
  return '<div class="screen quick"><h2 class="screentitle">Quick Duel</h2>'
    + '<p class="sub">Pick a rival and a difficulty. Your campaign deck comes with you.</p>'
    + '<div class="ladder wide">' + rows + '</div>'
    + '<div class="btnrow center">' + diffs + '</div>'
    + '<div class="btnrow center"><button class="btn gold big" data-action="start-quick">Start duel</button><button class="btn big" data-action="title">Back</button></div>'
    + '</div>';
}

export function renderHowTo() {
  const demo = CARD_BY_ID['ash-lancer'];
  return '<div class="screen howto"><h2 class="screentitle">How to Play</h2>'
    + '<div class="howto-grid">'
    + '<div class="anatomy">' + cardHTML(demo, { cls: 'anatomy-card' })
    + '<div class="callouts"><span>① Ember cost</span><span>② Element</span><span>③ Keywords</span><span>④ ATK / HP</span></div></div>'
    + '<div class="rules">'
    + '<p><b>Win</b> by bringing the rival from 30 life to 0. You hold 3 lanes; a unit fights the unit across its lane, or strikes life through an empty lane.</p>'
    + '<p><b>Ember</b> refills each turn and grows +1 per round (max 8). Draw 1 each turn; an empty deck deals escalating fatigue. You may mulligan your opening hand once.</p>'
    + '<p><b>Keywords:</b> Guard steps in from a neighbouring lane · Swift attacks at once · Pierce spills excess damage to life · Lifedrain heals you · Thorns bites attackers for 1 · Shield absorbs damage first. Combat damage is simultaneous.</p>'
    + '<p><b>Resonance:</b> play 2 cards of one element in a turn — Flame +1 ATK, Tide draw 1, Stone Shield 2 on your life, Gale Swift for all.</p>'
    + '<p><b>Campaign:</b> beat 9 rivals, from Pippa Emberwick to Aurelia Voss, the First Ember; after each win draft 1 of 3 cards into your deck. Lose and the run ends. Quick Duel lets you pick any rival and difficulty. The Card Gallery lists all 48 cards.</p>'
    + '<p><b>Controls:</b> click a card, then a lane or target. Keys 1–7 pick a card, Q/W/E a lane, Space ends the turn, M mutes.</p>'
    + '</div></div>'
    + '<div class="btnrow center"><button class="btn gold big" data-action="title">Back to title</button></div>'
    + '</div>';
}

export function renderVictory(state, draftIds, campaign, mode) {
  const b = scoreBreakdown(state, 0);
  const draft = draftIds && draftIds.length
    ? '<div class="drafttitle">DRAFT — add one card to your deck (' + (campaign ? campaign.deck.length : 24) + ' cards)</div>'
      + '<div class="draftrow">' + draftIds.map((id) => cardHTML(CARD_BY_ID[id], { cls: 'draftcard', attrs: ' data-action="draft" data-id="' + id + '"' })).join('') + '</div>'
    : '<div class="btnrow center"><button class="btn gold big" data-action="title">Back to title</button></div>';
  return '<div class="screen end victory">'
    + '<h1 class="endtitle win">VICTORY</h1>'
    + '<div class="endline">' + state.rival.name + ' yields the table.' + (mode === 'campaign' && campaign ? ' Rival ' + Math.min(RIVALS.length, campaign.rivalIndex + 1) + ' of ' + RIVALS.length + ' beaten.' : '') + '</div>'
    + '<div class="scoregrid">'
    + '<div><span>Life remaining</span><b>' + b.lifeRemaining + '</b></div>'
    + '<div><span>Turns</span><b>' + b.turns + '</b></div>'
    + '<div><span>Cards played</span><b>' + b.cardsPlayed + '</b></div>'
    + '<div><span>Resonances</span><b>' + b.resonances + '</b></div>'
    + '<div><span>Units felled</span><b>' + b.unitsKilled + '</b></div>'
    + '<div><span>Damage dealt</span><b>' + b.damageDealt + '</b></div>'
    + '<div class="scoretotal"><span>Score</span><b>' + b.total + '</b></div>'
    + '<div class="rankbadge"><span>Rank</span><b>' + b.rank + '</b></div>'
    + '</div>'
    + draft
    + '</div>';
}

export function renderDefeat(state, campaign, mode) {
  const b = scoreBreakdown(state, 0);
  const beaten = campaign ? campaign.wins : 0;
  const chips = RIVALS.map((r, i) => '<span class="progresschip' + (i < beaten ? ' beaten' : i === beaten ? ' fell' : '') + '">' + r.initials + '</span>').join('');
  return '<div class="screen end defeat">'
    + '<h1 class="endtitle lose">DEFEAT</h1>'
    + '<div class="taunt">“' + state.rival.taunt + '”<span>— ' + state.rival.name + ', ' + state.rival.epithet + '</span></div>'
    + '<div class="progressrow">' + chips + '</div>'
    + '<div class="scoregrid">'
    + '<div><span>Rivals beaten</span><b>' + beaten + ' / ' + RIVALS.length + '</b></div>'
    + '<div><span>Turns survived</span><b>' + b.turns + '</b></div>'
    + '<div><span>Best Resonances</span><b>' + Math.max(b.resonances, campaign ? campaign.bestResonance : 0) + '</b></div>'
    + '<div><span>Cards played</span><b>' + b.cardsPlayed + '</b></div>'
    + '<div><span>Damage dealt</span><b>' + b.damageDealt + '</b></div>'
    + '<div class="scoretotal"><span>Score</span><b>' + b.total + '</b></div>'
    + '</div>'
    + '<div class="btnrow center"><button class="btn gold big" data-action="rematch">Rematch</button><button class="btn big" data-action="title">Title</button></div>'
    + '</div>';
}

// ---- juice: trauma shake, floating numbers, particle bursts ----

let trauma = 0;
let shakeRaf = 0;

export function addTrauma(amount) {
  if (REDUCED) return;
  trauma = Math.min(1, trauma + amount);
  if (!shakeRaf) shakeLoop();
}

function shakeLoop() {
  const stage = document.getElementById('stage-inner');
  if (!stage) { shakeRaf = 0; return; }
  const tick = () => {
    trauma = Math.max(0, trauma - 0.03);
    const mag = trauma * trauma * 14;
    const dx = (Math.random() * 2 - 1) * mag;
    const dy = (Math.random() * 2 - 1) * mag;
    stage.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    if (trauma > 0.01) shakeRaf = requestAnimationFrame(tick);
    else { stage.style.transform = ''; shakeRaf = 0; }
  };
  shakeRaf = requestAnimationFrame(tick);
}

export function floatNumber(anchorEl, text, cls) {
  if (!anchorEl) return;
  const host = document.getElementById('fxlayer');
  if (!host) return;
  const r = anchorEl.getBoundingClientRect();
  const stage = document.getElementById('stage');
  const sr = stage.getBoundingClientRect();
  const scale = sr.width / 768;
  const el = document.createElement('div');
  el.className = 'floatnum ' + (cls || '');
  el.textContent = text;
  el.style.left = ((r.left - sr.left) / scale + r.width / scale / 2) + 'px';
  el.style.top = ((r.top - sr.top) / scale + 6) + 'px';
  host.appendChild(el);
  setTimeout(() => el.remove(), REDUCED ? 400 : 1100);
}

export function burst(anchorEl, color, n) {
  if (REDUCED || !anchorEl) return;
  const host = document.getElementById('fxlayer');
  if (!host) return;
  const r = anchorEl.getBoundingClientRect();
  const stage = document.getElementById('stage');
  const sr = stage.getBoundingClientRect();
  const scale = sr.width / 768;
  const cx = (r.left - sr.left) / scale + r.width / scale / 2;
  const cy = (r.top - sr.top) / scale + r.height / scale / 2;
  for (let i = 0; i < (n || 14); i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    p.style.background = color;
    p.style.left = cx + 'px';
    p.style.top = cy + 'px';
    const ang = (i / (n || 14)) * Math.PI * 2;
    const dist = 26 + (i % 5) * 9;
    p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
    host.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}

export function flashHit(el) {
  if (!el || REDUCED) return;
  el.classList.remove('hitflash');
  void el.offsetWidth;
  el.classList.add('hitflash');
}
