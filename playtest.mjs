// playtest.mjs — headless verification for EMBERFALL DUELS.
// Drives the DOM-free engine through every keyword, every spell
// effect (including the v2 return and rally effects and the eight
// new cards), all four Resonances, Guard intercepts, fatigue,
// mulligan, AI-vs-AI duels to a win and a loss across all nine
// rivals, the final-boss kindleAura passive, draft, the full
// nine-rival campaign, save/load, the card gallery roster and
// determinism. Run: node playtest.mjs

import { CARDS, CARD_BY_ID, SPELL_EFFECTS, RIVALS, STARTER_DECK } from './game/src/cards.js';
import { CARD_GALLERY, RIVAL_LADDER, FLAVOR, gallerySummary } from './game/src/gallery.js';
import {
  createDuel, beginDuel, mulligan, playUnit, playSpell, attack, endTurn,
  aiTakeTurn, aiStep, legalAttackTargets, lethalDamage, makeUnit,
  createCampaign, draftChoices, applyDraft, advanceCampaign,
  serializeCampaign, deserializeCampaign, scoreBreakdown, runningScore,
  stateDigest, drawCard, LIFE_START, EMBER_CAP,
} from './game/src/duel.js';
import { makeRng } from './game/src/random.js';
import { cardHTML, unitHTML, renderTitle } from './game/src/render.js';

let pass = 0;
let fail = 0;
function ok(cond, label) {
  if (cond) { pass += 1; console.log('ok   ' + label); }
  else { fail += 1; console.log('FAIL ' + label); }
}
function freshDuel(seed, rivalIndex) {
  const state = createDuel({ seed: seed || 42, rival: RIVALS[rivalIndex || 0] });
  beginDuel(state);
  return state;
}
function give(state, side, ids) {
  state.sides[side].hand = [...ids];
}
function rich(state, side) {
  state.sides[side].ember = 8;
  state.sides[side].emberMax = 8;
}
function place(state, side, lane, cardId, ready) {
  const u = makeUnit(cardId, side);
  u.ready = ready !== false;
  u.justPlayed = false;
  state.sides[side].lanes[lane] = u;
  return u;
}

// ---- card pool ----
ok(CARDS.length === 48, 'pool has exactly 48 cards (' + CARDS.length + ')');
ok(CARDS.filter((c) => c.type === 'unit').length === 32, '32 units in the pool');
ok(CARDS.filter((c) => c.type === 'spell').length === 16, '16 spells in the pool');
ok(new Set(CARDS.map((c) => c.id)).size === CARDS.length, 'card ids are distinct');
ok(new Set(CARDS.map((c) => c.el)).size === 4, 'four elements present');
for (const el of ['flame', 'tide', 'stone', 'gale']) {
  ok(CARDS.filter((c) => c.el === el).length === 12, el + ' has exactly 12 cards');
  ok(CARDS.filter((c) => c.el === el && c.type === 'unit').length === 8, el + ' has 8 units');
  ok(CARDS.filter((c) => c.el === el && c.type === 'spell').length === 4, el + ' has 4 spells');
}
ok(SPELL_EFFECTS.length === 12, 'twelve distinct spell effects (' + SPELL_EFFECTS.join(',') + ')');
ok(SPELL_EFFECTS.includes('return') && SPELL_EFFECTS.includes('rally'), 'v2 effects return and rally present');
for (const kw of ['guard', 'swift', 'pierce', 'lifedrain', 'thorns', 'shield']) {
  ok(CARDS.some((c) => c.kw.includes(kw)), 'keyword present: ' + kw);
}
for (const id of ['wildfire-colossus', 'inferno-surge', 'tide-oracle', 'undertow', 'obsidian-warden', 'quake-slam', 'cyclone-duelist', 'crosswind']) {
  ok(!!CARD_BY_ID[id], 'v2 card present: ' + id);
}
ok(RIVALS.length === 9, 'nine rivals');
ok(new Set(RIVALS.map((r) => r.passive)).size === 9, 'nine distinct rival passives');
ok(RIVALS[8].passive === 'kindleAura' && RIVALS[8].tier === 3, 'final boss Aurelia Voss with kindleAura at Master tier');
ok(STARTER_DECK.length === 24, 'starter deck is 24 cards');
ok(CARDS.every((c) => c.cost >= 1 && c.cost <= 6), 'all costs within 1..6');

// ---- setup, mulligan, ember ----
{
  const state = createDuel({ seed: 5, rival: RIVALS[0] });
  ok(state.sides[0].hand.length === 4, 'opening hand is 4');
  ok(state.sides[0].life === LIFE_START && state.sides[1].life === LIFE_START, 'life starts at 30');
  const before = [...state.sides[0].hand];
  ok(mulligan(state, 0) === true, 'mulligan allowed once');
  ok(state.sides[0].hand.length === 4, 'mulligan redraws 4');
  ok(mulligan(state, 0) === false, 'second mulligan refused');
  ok(before.length === 4, 'opening hand snapshot sane');
  beginDuel(state);
  ok(state.sides[0].emberMax === 2, 'round 1 Ember max is 2');
  ok(state.sides[0].ember === 2, 'Ember refills at turn start');
  state.round = 20;
  endTurn(state);
  endTurn(state);
  ok(state.sides[0].emberMax === EMBER_CAP, 'Ember caps at 8');
}

// ---- playing units, summoning sickness, swift ----
{
  const state = freshDuel(7, 3);
  give(state, 0, ['cinder-hound', 'zephyr-dancer']);
  rich(state, 0);
  ok(playUnit(state, 0, 0, 0) === true, 'unit plays to an empty lane');
  ok(state.sides[0].ember === 6, 'playing a unit spends Ember');
  ok(state.sides[0].lanes[0].ready === false, 'summoning sickness: not ready');
  ok(attack(state, 0, 0) === false, 'sick unit cannot attack');
  ok(playUnit(state, 0, 0, 0) === false, 'occupied lane refuses a unit');
  ok(playUnit(state, 0, 0, 1) === true, 'swift unit plays to lane 2');
  ok(state.sides[0].lanes[1].ready === true, 'Swift unit is ready at once');
  ok(attack(state, 0, 1) === true, 'Swift unit attacks the turn it is played');
  ok(state.sides[1].life === LIFE_START - 2, 'open-lane attack hits life');
  ok(state.sides[0].lanes[1].ready === false, 'attacker is spent after attacking');
}

// ---- simultaneous combat, guard, intercept ----
{
  const state = freshDuel(9);
  place(state, 0, 0, 'cinder-hound');
  place(state, 1, 0, 'mist-rogue');
  attack(state, 0, 0);
  ok(state.sides[1].lanes[0] === null, 'combat: defender dies to 3 ATK');
  ok(state.sides[0].lanes[0] === null, 'combat is simultaneous: attacker takes 3 back and dies');
}
{
  const state = freshDuel(9);
  place(state, 0, 2, 'ash-lancer');
  place(state, 1, 1, 'reef-guardian');
  const targets = legalAttackTargets(state, 0, 2);
  ok(targets.length === 1 && targets[0].lane === 1 && targets[0].intercept === true, 'adjacent Guard intercepts an open-lane attack');
  attack(state, 0, 2);
  ok(state.sides[1].life === LIFE_START, 'intercepted attack never reaches life');
  ok(state.sides[1].lanes[1].hp === 2, 'Guard takes the intercepted blow (6-4)');
}
{
  const state = freshDuel(9, 3);
  place(state, 0, 0, 'ash-lancer');
  place(state, 1, 0, 'mist-rogue');
  attack(state, 0, 0);
  ok(state.sides[1].life === LIFE_START - 2, 'Pierce spills 2 excess damage to life');
  ok(state.sides[0].lanes[0] === null, 'pierce attacker still takes the simultaneous trade and falls');
}
{
  const state = freshDuel(9, 3);
  state.sides[0].life = 20;
  place(state, 0, 1, 'flame-herald');
  attack(state, 0, 1);
  ok(state.sides[0].life === 24, 'Lifedrain heals for damage dealt');
  ok(state.sides[1].life === LIFE_START - 4, 'lifedrain attacker still deals full damage');
}
{
  const state = freshDuel(9);
  place(state, 0, 0, 'magma-brute');
  place(state, 1, 0, 'thornback');
  attack(state, 0, 0);
  ok(state.sides[0].lanes[0] === null || state.sides[0].lanes[0].hp === 5 - 3 - 1, 'Thorns bites attacker for 1 (plus trade damage)');
}
{
  const state = freshDuel(9);
  const u = place(state, 1, 0, 'foam-rider');
  ok(u.shield === 2, 'Shield unit enters with Shield 2');
  place(state, 0, 0, 'cinder-hound');
  attack(state, 0, 0);
  ok(state.sides[1].lanes[0].hp === 3, 'Shield absorbs 2 of 3 damage');
  ok(state.sides[1].lanes[0].shield === 0, 'Shield is spent after absorbing');
}

// ---- spells: every effect ----
{
  const state = freshDuel(11, 3);
  give(state, 0, ['kindle-bolt', 'tide-mend', 'deep-current', 'siphon-wave', 'stone-bulwark', 'earthen-ward', 'grinding-weight', 'slow-burn', 'tailwind', 'ember-rain', 'second-wind']);
  rich(state, 0);
  place(state, 1, 0, 'magma-brute');
  place(state, 1, 1, 'cinder-hound');
  place(state, 0, 2, 'mist-rogue');
  state.sides[0].life = 18;
  const handBefore = state.sides[0].hand.length;
  ok(playSpell(state, 0, 0, { side: 1, lane: 0 }) === true, 'damage spell casts');
  ok(state.sides[1].lanes[0].hp === 2, 'damage spell deals 3');
  ok(playSpell(state, 0, 0, null) === true, 'heal spell casts');
  ok(state.sides[0].life === 23, 'heal restores 5');
  ok(playSpell(state, 0, 0, null) === true, 'draw spell casts');
  ok(state.sides[0].hand.length === 8 && state.sides[0].discard.length === 6, 'draw spell: over-full hand burns drawn cards (incl. Tide Resonance draw)');
  rich(state, 0);
  ok(playSpell(state, 0, 0, { life: 1 }) === true, 'drain spell casts at life');
  ok(state.sides[1].life === LIFE_START - 3 && state.sides[0].life === 26, 'drain deals 3 and heals 3');
  ok(playSpell(state, 0, 0, null) === true, 'shieldAll casts');
  ok(state.sides[0].lanes[2].shield === 2, 'shieldAll gives Shield 2');
  ok(playSpell(state, 0, 0, null) === true, 'shieldLife casts');
  ok(state.sides[0].lifeShield === 6, 'shieldLife wards life for 4 (+2 Stone Resonance from the second Stone spell)');
  ok(playSpell(state, 0, 0, { side: 1, lane: 0 }) === true, 'weaken casts');
  ok(state.sides[1].lanes[0].atk === 4, 'weaken removes 2 ATK');
  rich(state, 0);
  ok(playSpell(state, 0, 0, { side: 1, lane: 0 }) === true, 'burn casts');
  ok(state.sides[1].lanes[0].burnTurns === 2, 'burn sets two burning turns');
  ok(playSpell(state, 0, 0, { side: 0, lane: 2 }) === true, 'buff casts');
  ok(state.sides[0].lanes[2].atk === 5 && state.sides[0].lanes[2].hp === 4, 'buff grants +2/+2');
  rich(state, 0);
  ok(playSpell(state, 0, 0, null) === true, 'sweep casts');
  ok(state.sides[1].lanes[1] === null, 'sweep fells the 2-HP unit');
  const sick = place(state, 0, 0, 'cinder-hound', false);
  ok(playSpell(state, 0, 0, null) === true, 'second wind casts');
  ok(sick.ready === true, 'second wind grants Swift this turn');
  ok(state.sides[0].stats.spellsCast === 11, 'eleven spells counted');
}

// ---- v2 cards: eight new cards, two new effects ----
{
  const state = freshDuel(29, 8);
  give(state, 0, ['wildfire-colossus', 'tide-oracle', 'obsidian-warden', 'cyclone-duelist']);
  rich(state, 0);
  ok(playUnit(state, 0, 0, 0) === true, 'Wildfire Colossus plays');
  ok(state.sides[0].lanes[0].atk === 7 && state.sides[0].lanes[0].kw.includes('pierce') && state.sides[0].lanes[0].kw.includes('thorns'), 'Colossus is 7 ATK with Pierce and Thorns');
  rich(state, 0);
  ok(playUnit(state, 0, 0, 1) === true, 'Tide Oracle plays');
  ok(state.sides[0].lanes[1].shield === 2 && state.sides[0].lanes[1].kw.includes('lifedrain'), 'Tide Oracle enters with Shield 2 and Lifedrain');
  rich(state, 0);
  ok(playUnit(state, 0, 0, 2) === true, 'Obsidian Warden plays');
  ok(state.sides[0].lanes[2].hp === 7 && state.sides[0].lanes[2].kw.includes('guard') && state.sides[0].lanes[2].shield === 2, 'Obsidian Warden is a 7-HP Guard with Shield 2');
  state.sides[0].lanes[2] = null;
  rich(state, 0);
  ok(playUnit(state, 0, 0, 2) === true, 'Cyclone Duelist plays');
  ok(state.sides[0].lanes[2].ready === true && state.sides[0].lanes[2].kw.includes('lifedrain'), 'Cyclone Duelist is Swift with Lifedrain');
  state.sides[0].life = 20;
  attack(state, 0, 2);
  ok(state.sides[0].life === 23, 'Cyclone Duelist Lifedrain heals 3 on an open lane');
}
{
  const state = freshDuel(31, 8);
  give(state, 0, ['inferno-surge', 'undertow', 'quake-slam', 'crosswind']);
  rich(state, 0);
  place(state, 1, 0, 'magma-brute');
  place(state, 1, 1, 'cinder-hound');
  place(state, 1, 2, 'granite-sentry');
  place(state, 0, 0, 'mist-rogue');
  place(state, 0, 1, 'pebble-golem');
  ok(playSpell(state, 0, 0, null) === true, 'Inferno Surge casts');
  ok(state.sides[1].lanes[1] === null, 'Inferno Surge sweeps 3: the 2-HP unit falls');
  ok(state.sides[1].lanes[0].hp === 2, 'Inferno Surge leaves the Brute at 2 HP');
  ok(state.sides[1].lanes[2].hp === 5 && state.sides[1].lanes[2].shield === 0, 'Inferno Surge spends the Sentry Shield first (6 HP, 3 damage, 2 absorbed)');
  ok(playSpell(state, 0, 0, { side: 1, lane: 2 }) === true, 'Undertow casts');
  ok(state.sides[1].lanes[2] === null && state.sides[1].hand.includes('granite-sentry'), 'Undertow returns the unit to its owner hand');
  rich(state, 0);
  ok(playSpell(state, 0, 0, { life: 1 }) === false, 'Quake Slam refuses a life target (unit-only)');
  ok(playSpell(state, 0, 0, { side: 1, lane: 0 }) === true, 'Quake Slam casts');
  ok(state.sides[1].lanes[0] === null, 'Quake Slam deals 4 to a unit and fells the Brute');
  ok(playSpell(state, 0, 0, null) === true, 'Crosswind casts');
  ok(state.sides[0].lanes[0].tempAtk === 1 && state.sides[0].lanes[1].tempAtk === 1, 'Crosswind rallies the whole line for +1 ATK');
  endTurn(state);
  ok(state.sides[0].lanes[0].tempAtk === 0, 'rally ATK fades at end of turn');
}
{
  // Undertow into a full hand discards instead of overflowing.
  const state = freshDuel(37, 8);
  give(state, 0, ['undertow']);
  rich(state, 0);
  place(state, 1, 0, 'magma-brute');
  state.sides[1].hand = ['cinder-hound', 'cinder-hound', 'cinder-hound', 'cinder-hound', 'cinder-hound', 'cinder-hound', 'cinder-hound'];
  ok(playSpell(state, 0, 0, { side: 1, lane: 0 }) === true, 'Undertow casts into a full hand');
  ok(state.sides[1].hand.length === 7 && state.sides[1].discard.includes('magma-brute'), 'returned unit is discarded when the hand is full');
}
{
  // AI handles the new cards without crashing and uses return/rally.
  const state = freshDuel(41, 8);
  give(state, 1, ['undertow', 'crosswind', 'quake-slam', 'inferno-surge']);
  rich(state, 1);
  place(state, 0, 0, 'magma-brute');
  place(state, 1, 1, 'storm-herald');
  state.active = 1;
  let threw = false;
  try { aiTakeTurn(state, 1, 3); } catch (e) { threw = true; }
  ok(!threw, 'Master AI turn with all four v2 spells does not crash');
  ok(state.sides[0].lanes[0] === null || state.sides[0].hand.includes('magma-brute') || state.sides[0].lanes[0].hp < 5, 'AI spends a v2 spell on the high-value Brute');
}

// ---- burn ticks, fatigue, hand cap ----
{
  const state = freshDuel(13);
  const u = place(state, 1, 0, 'magma-brute');
  u.burnTurns = 2;
  u.burnDmg = 2;
  endTurn(state);
  ok(state.sides[1].lanes[0].hp === 3, 'burn ticks at the owner turn start');
  endTurn(state);
  endTurn(state);
  ok(state.sides[1].lanes[0].hp === 1, 'burn ticks a second time');
  endTurn(state);
  endTurn(state);
  ok(state.sides[1].lanes[0].hp === 1, 'burn stops after two ticks');
}
{
  const state = freshDuel(13);
  state.sides[0].deck = [];
  state.sides[0].hand = [];
  drawCard(state, 0);
  ok(state.sides[0].life === LIFE_START - 1, 'fatigue deals 1 on first empty draw');
  drawCard(state, 0);
  ok(state.sides[0].life === LIFE_START - 3, 'fatigue escalates to 2');
  state.sides[0].deck = ['cinder-hound'];
  state.sides[0].hand = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(() => 'cinder-hound');
  drawCard(state, 0);
  ok(state.sides[0].hand.length === 7 && state.sides[0].discard.includes('cinder-hound'), 'full hand burns the drawn card');
}

// ---- resonance x4 ----
{
  const state = freshDuel(17);
  give(state, 0, ['ember-sprite', 'cinder-hound', 'mist-rogue', 'brook-archer', 'pebble-golem', 'slate-striker', 'zephyr-dancer', 'gust-rider']);
  rich(state, 0);
  place(state, 0, 2, 'sky-lancer', false);
  const deckBefore = state.sides[0].deck.length;
  playUnit(state, 0, 0, 0);
  playUnit(state, 0, 0, 1);
  ok(state.sides[0].lanes[2].tempAtk === 1, 'Flame Resonance: +1 ATK this turn');
  endTurn(state);
  endTurn(state);
  rich(state, 0);
  state.sides[0].lanes = [null, null, null];
  playUnit(state, 0, 0, 0);
  playUnit(state, 0, 0, 1);
  ok(state.sides[0].deck.length === deckBefore - 2, 'Tide Resonance draws a card (plus turn draw)');
  endTurn(state);
  endTurn(state);
  rich(state, 0);
  state.sides[0].lanes = [null, null, null];
  const shieldBefore = state.sides[0].lifeShield;
  playUnit(state, 0, 0, 0);
  playUnit(state, 0, 0, 1);
  ok(state.sides[0].lifeShield === shieldBefore + 2, 'Stone Resonance: Shield 2 on life');
  endTurn(state);
  endTurn(state);
  rich(state, 0);
  const sick = place(state, 0, 2, 'cinder-hound', false);
  state.sides[0].lanes[0] = null;
  state.sides[0].lanes[1] = null;
  playUnit(state, 0, 0, 0);
  playUnit(state, 0, 0, 1);
  ok(sick.ready === true, 'Gale Resonance grants Swift');
  ok(state.sides[0].stats.resonances === 4, 'four resonances counted');
}

// ---- AI behaviour ----
{
  const state = freshDuel(19, 7);
  place(state, 1, 0, 'magma-brute');
  place(state, 1, 2, 'storm-herald');
  state.sides[0].life = 9;
  state.active = 1;
  ok(lethalDamage(state, 1) >= 9, 'lethal check sees 10 open-lane damage');
  aiStep(state, 1, 3);
  ok(state.sides[0].life <= 3, 'Master AI takes the lethal line first');
}
{
  const state = freshDuel(19, 0);
  give(state, 1, ['pebble-golem', 'zephyr-dancer']);
  rich(state, 1);
  state.sides[1].life = 10;
  place(state, 0, 0, 'magma-brute');
  state.active = 1;
  aiStep(state, 1, 2);
  const played = state.sides[1].lanes.filter(Boolean).map((u) => u.cardId);
  ok(played.includes('pebble-golem'), 'AI plays Guard when behind');
}
{
  const state = freshDuel(23, 3);
  give(state, 1, ['ember-sprite', 'kindle-bolt']);
  rich(state, 1);
  place(state, 0, 0, 'magma-brute');
  state.active = 1;
  aiTakeTurn(state, 1, 2);
  ok(state.sides[0].lanes[0].hp < 5 || state.sides[0].lanes[0] === null, 'AI spends damage on the high-value unit');
}

// ---- AI vs AI full duels: a win and a loss ----
function aiVsAi(seed, tierA, tierB, rivalIndex) {
  const state = createDuel({ seed, rival: RIVALS[rivalIndex] });
  beginDuel(state);
  let guard = 0;
  while (state.winner === null && guard < 300) {
    aiTakeTurn(state, 0, tierA);
    if (state.winner !== null) break;
    aiTakeTurn(state, 1, tierB);
    guard += 1;
  }
  return state;
}
{
  const win = aiVsAi(101, 3, 1, 0);
  ok(win.winner !== null, 'AI-vs-AI duel reaches a result (seed 101)');
  ok(win.turnCount > 4, 'duel lasts several turns (' + win.turnCount + ')');
  let sawWin = win.winner === 0;
  let sawLoss = win.winner === 1;
  for (const seed of [2, 5, 7, 31, 55, 77, 123, 2024]) {
    const s = aiVsAi(seed, 2, 2, seed % 9);
    ok(s.winner !== null, 'AI-vs-AI seed ' + seed + ' finishes (winner side ' + s.winner + ', turns ' + s.turnCount + ')');
    if (s.winner === 0) sawWin = true;
    if (s.winner === 1) sawLoss = true;
  }
  ok(sawWin, 'AI-vs-AI produced a player-side win');
  ok(sawLoss, 'AI-vs-AI produced a player-side loss');
  const hard = aiVsAi(99, 1, 3, 7);
  ok(hard.winner !== null, 'Novice-vs-Master duel finishes');
  for (const seed of [3, 17, 88]) {
    const boss = aiVsAi(seed, 2, 3, 8);
    ok(boss.winner !== null, 'AI-vs-AI vs final boss seed ' + seed + ' finishes (winner side ' + boss.winner + ', turns ' + boss.turnCount + ')');
  }
  const bossWin = aiVsAi(5150, 3, 1, 8);
  ok(bossWin.winner !== null, 'Master-vs-Novice boss duel finishes');
}

// ---- determinism ----
{
  const a = aiVsAi(4242, 2, 3, 5);
  const b = aiVsAi(4242, 2, 3, 5);
  ok(stateDigest(a) === stateDigest(b), 'same seed + same inputs = same duel (digest match)');
  const c = aiVsAi(4243, 2, 3, 5);
  ok(stateDigest(a) !== stateDigest(c), 'different seed diverges');
}

// ---- rival passives ----
{
  const s1 = createDuel({ seed: 3, rival: RIVALS[0] });
  ok(s1.sides[1].lifeShield === 3, 'passive shieldStart: rival life Shield 3');
  const s2 = createDuel({ seed: 3, rival: RIVALS[1] });
  ok(s2.sides[1].hand.length === 5, 'passive drawFirst: rival opens with 5');
  const s3 = createDuel({ seed: 3, rival: RIVALS[2] });
  ok(s3.sides[1].lanes[1] && s3.sides[1].lanes[1].cardId === 'pebble-golem', 'passive guardStart: golem pre-placed');
  const s5 = freshDuel(3, 4);
  s5.sides[1].life = 20;
  endTurn(s5);
  ok(s5.sides[1].life === 21, 'passive healPerRound: +1 life');
  const s7 = freshDuel(3, 6);
  endTurn(s7);
  ok(s7.sides[1].emberMax === 3, 'passive emberPlus: rival Ember one ahead');
  const s8 = freshDuel(3, 7);
  give(s8, 1, ['cinder-hound']);
  rich(s8, 1);
  s8.active = 1;
  playUnit(s8, 1, 0, 0);
  ok(s8.sides[1].lanes[0].atk === 4, 'passive atkPlus: rival unit enters +1 ATK');
  const s9 = freshDuel(3, 8);
  const victim = place(s9, 0, 1, 'magma-brute');
  const bystander = place(s9, 0, 2, 'cinder-hound');
  endTurn(s9);
  ok(victim.hp === 4, 'passive kindleAura: first player unit takes 1 burn damage at boss turn start');
  ok(bystander.hp === 2, 'passive kindleAura: only the first unit burns');
  ok(s9.log.some((l) => l.includes('First Ember kindles')), 'kindleAura writes a combat log line');
  const s9b = freshDuel(3, 8);
  endTurn(s9b);
  ok(s9b.sides[0].life === LIFE_START, 'kindleAura with an empty board burns nothing');
}

// ---- campaign, draft, save/load, score ----
{
  const campaign = createCampaign(20261218);
  ok(campaign.deck.length === 24 && campaign.rivalIndex === 0, 'campaign starts at rival 1 with 24 cards');
  const choices = draftChoices(campaign, makeRng(9));
  ok(choices.length === 3 && new Set(choices).size === 3, 'draft offers 3 distinct cards');
  ok(choices.every((id) => CARD_BY_ID[id]), 'draft choices are real cards');
  ok(applyDraft(campaign, choices[0]) === true && campaign.deck.length === 25, 'draft adds the card to the deck');
  ok(applyDraft(campaign, 'no-such-card') === false, 'draft refuses unknown cards');
  const state = freshDuel(31);
  state.turnCount = 21;
  state.sides[0].stats.resonances = 2;
  advanceCampaign(campaign, state);
  ok(campaign.rivalIndex === 1 && campaign.wins === 1, 'campaign advances after a win');
  ok(campaign.bestResonance === 2, 'campaign tracks best Resonance count');
  const text = serializeCampaign(campaign);
  const back = deserializeCampaign(text);
  ok(back && back.deck.length === 25 && back.rivalIndex === 1, 'save/load round-trip preserves deck and progress');
  ok(deserializeCampaign('not json') === null, 'corrupt save is rejected');
  const done = createCampaign(1);
  done.rivalIndex = 7;
  advanceCampaign(done, state);
  ok(done.finished === false && done.rivalIndex === 8, 'beating rival 8 advances to the final boss, not the finish');
  advanceCampaign(done, state);
  ok(done.finished === true && done.wins === 2, 'beating the 9th rival finishes the campaign');
  const full = createCampaign(7);
  for (let i = 0; i < 9; i++) advanceCampaign(full, state);
  ok(full.finished === true && full.wins === 9 && full.rivalIndex === 9, 'campaign advances through all 9 rivals to completion');
}
{
  const state = freshDuel(37);
  state.sides[0].life = 17;
  state.turnCount = 23;
  state.sides[0].stats = { cardsPlayed: 14, resonances: 3, damageDealt: 31, unitsKilled: 5, spellsCast: 4 };
  const b = scoreBreakdown(state, 0);
  ok(b.total === 31 * 10 + 5 * 25 + 3 * 30 + 14 * 5 + 170 + 56, 'score breakdown sums correctly (' + b.total + ')');
  ok(['S', 'A', 'B', 'C'].includes(b.rank), 'rank is one of S/A/B/C (' + b.rank + ')');
  ok(runningScore(state, 0) > 0, 'running score is positive mid-duel');
}

// ---- card gallery roster ----
{
  ok(CARD_GALLERY.length === 48, 'gallery lists all 48 cards');
  ok(CARD_GALLERY.every((e) => e.name && e.element && e.cost >= 1 && e.stats && e.rules), 'every gallery entry has name, element, cost, stats and rules');
  ok(CARD_GALLERY.every((e) => e.flavor.length > 8), 'every gallery entry carries a flavor line');
  ok(Object.keys(FLAVOR).length === 48, 'flavor map covers all 48 cards');
  ok(CARD_GALLERY.filter((e) => e.type === 'spell').every((e) => e.stats.startsWith('Spell:')), 'spell gallery entries name their effect');
  ok(CARD_GALLERY.filter((e) => e.type === 'unit').every((e) => e.stats.includes('ATK')), 'unit gallery entries show ATK/HP');
  ok(RIVAL_LADDER.length === 9 && RIVAL_LADDER[8].finalBoss === true, 'gallery ladder lists 9 rivals with a final boss');
  ok(RIVAL_LADDER.every((r) => r.passiveText && r.taunt), 'every ladder rival lists a passive and a taunt');
  const sum = gallerySummary();
  ok(sum.totalCards === 48 && sum.units === 32 && sum.spells === 16 && sum.rivals === 9, 'gallery summary counts match the pool');
}

// ---- v3 visual surface: plain keyword text, v1 cover state ----
// v3 restored the v1 card face after the v2 chip redesign fell
// from blind rank 72 to 819. These checks pin the restored
// surface: keywords as plain type-line text (no 7px chips), the
// v1 showcase faces on the title screen, and the exact cover
// board state (life 24/18, score 396, Storm Herald targetable).
{
  const dual = cardHTML(CARD_BY_ID['obsidian-warden'], {});
  ok(dual.includes('Stone Unit — Guard · Shield'), 'dual-keyword card shows plain type-line keywords');
  ok(!dual.includes('kwchip'), 'card face carries no keyword chips');
  const single = cardHTML(CARD_BY_ID['flame-herald'], {});
  ok(single.includes('Flame Unit — Lifedrain'), 'single-keyword card shows its keyword on the type line');
  const spell = cardHTML(CARD_BY_ID['kindle-bolt'], {});
  ok(spell.includes('Flame Spell') && spell.includes('SPELL'), 'spell face shows element, type and SPELL tag');
  const unit = unitHTML(makeUnit('granite-sentry', 0), {});
  ok(unit.includes('Guard · Shield') && !unit.includes('kwchip'), 'table unit shows plain keyword text, no chips');
  const title = renderTitle(null, false);
  ok(title.includes('Flame Herald') && title.includes('Tempest Drake'), 'title showcase uses the v1 faces');
  ok(title.includes('9 RIVALS') && title.includes('Card Gallery'), 'title still advertises 9 rivals and the gallery');
  const cover = createDuel({ seed: 7, rival: RIVALS[3] });
  beginDuel(cover);
  cover.round = 5;
  cover.turnCount = 9;
  const me = cover.sides[0];
  const foe = cover.sides[1];
  me.life = 24;
  foe.life = 18;
  me.emberMax = 6;
  me.ember = 5;
  me.lifeShield = 2;
  me.hand = ['ash-lancer', 'kindle-bolt', 'granite-sentry', 'mist-rogue', 'tailwind'];
  foe.hand = ['gust-rider', 'slow-burn', 'sky-lancer', 'gale-gust', 'cloud-warden'];
  me.lanes[0] = makeUnit('flame-herald', 0);
  me.lanes[1] = makeUnit('granite-sentry', 0);
  me.lanes[2] = makeUnit('zephyr-dancer', 0);
  me.lanes[0].ready = true;
  me.lanes[1].ready = false;
  me.lanes[2].ready = true;
  foe.lanes[0] = makeUnit('storm-herald', 1);
  foe.lanes[1] = makeUnit('cloud-warden', 1);
  foe.lanes[0].hp = 2;
  me.playedByElement = { flame: 1, tide: 0, stone: 2, gale: 0 };
  me.resonanceDone.stone = true;
  me.stats = { cardsPlayed: 9, resonances: 2, damageDealt: 12, unitsKilled: 3, spellsCast: 2 };
  ok(runningScore(cover, 0) === 396, 'cover state scores 396 like the v1 cover');
  const targets = legalAttackTargets(cover, 0, 0);
  ok(targets.length === 1 && targets[0].side === 1 && targets[0].lane === 0, 'cover Flame Herald targets Storm Herald in lane 1');
  ok(foe.lanes[2] === null && me.hand.length === 5 && foe.hand.length === 5, 'cover keeps the rival third lane open with 5-card hands');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
