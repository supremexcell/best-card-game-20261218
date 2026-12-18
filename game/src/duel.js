// duel.js — the EMBERFALL DUELS engine. DOM-free and deterministic:
// decks, Ember curve, three-lane combat with Guard intercepts,
// keywords, twelve spell effects, Resonance combos, fatigue,
// mulligan, a heuristic AI in three tiers, campaign draft and
// score. Every random choice flows through state.rng (mulberry32),
// so the same seed plus the same inputs always produces the same
// duel.

import { makeRng } from './random.js';
import { CARDS, CARD_BY_ID, RIVALS, STARTER_DECK, buildDeckFromWeights } from './cards.js';

export const LIFE_START = 30;
export const HAND_OPENING = 4;
export const HAND_MAX = 7;
export const EMBER_CAP = 8;
export const LANES = 3;

function freshSide(deckIds) {
  return {
    life: LIFE_START,
    lifeShield: 0,
    deck: [...deckIds],
    hand: [],
    discard: [],
    lanes: [null, null, null],
    ember: 0,
    emberMax: 0,
    fatigue: 0,
    mulliganed: false,
    playedByElement: { flame: 0, tide: 0, stone: 0, gale: 0 },
    resonanceDone: { flame: false, tide: false, stone: false, gale: false },
    stats: { cardsPlayed: 0, resonances: 0, damageDealt: 0, unitsKilled: 0, spellsCast: 0 },
  };
}

export function createDuel(opts) {
  const rng = makeRng(opts.seed);
  const rival = opts.rival || RIVALS[0];
  const playerDeck = opts.playerDeck ? [...opts.playerDeck] : [...STARTER_DECK];
  const rivalDeck = opts.rivalDeck ? [...opts.rivalDeck] : buildDeckFromWeights(rival.deck, rng);
  const state = {
    rng,
    seed: opts.seed,
    rival,
    round: 1,
    active: 0,
    phase: 'mulligan',
    winner: null,
    turnCount: 0,
    firstTurnDone: false,
    sides: [freshSide(playerDeck), freshSide(rivalDeck)],
    log: [],
    events: [],
  };
  rng.shuffle(state.sides[0].deck);
  rng.shuffle(state.sides[1].deck);
  for (let i = 0; i < HAND_OPENING; i++) drawCard(state, 0, true);
  const rivalOpening = rival.passive === 'drawFirst' ? HAND_OPENING + 1 : HAND_OPENING;
  for (let i = 0; i < rivalOpening; i++) drawCard(state, 1, true);
  if (rival.passive === 'shieldStart') state.sides[1].lifeShield = 3;
  if (rival.passive === 'guardStart') {
    state.sides[1].lanes[1] = makeUnit('pebble-golem', 1);
    state.sides[1].lanes[1].ready = false;
  }
  logLine(state, 'The duel begins. ' + rival.name + ' stands across the table.');
  return state;
}

export function makeUnit(cardId, owner) {
  const c = CARD_BY_ID[cardId];
  const unit = {
    cardId,
    owner,
    atk: c.atk,
    hp: c.hp,
    maxHp: c.hp,
    kw: [...c.kw],
    shield: c.kw.includes('shield') ? 2 : 0,
    burnTurns: 0,
    burnDmg: 0,
    tempAtk: 0,
    ready: c.kw.includes('swift'),
    justPlayed: true,
    swiftThisTurn: false,
  };
  return unit;
}

export function unitAtk(unit) {
  return Math.max(0, unit.atk + unit.tempAtk);
}

function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 24) state.log.shift();
}

export function recentLog(state, n) {
  return state.log.slice(-n);
}

export function drawCard(state, side, silent) {
  const s = state.sides[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    damageLife(state, side, s.fatigue, 'fatigue');
    if (!silent) logLine(state, (side === 0 ? 'You reach' : state.rival.name + ' reaches') + ' for an empty deck. Fatigue ' + s.fatigue + '.');
    state.events.push({ type: 'fatigue', side, amount: s.fatigue });
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) {
    s.discard.push(id);
    if (!silent) logLine(state, 'A full hand burns ' + CARD_BY_ID[id].name + '.');
    return null;
  }
  s.hand.push(id);
  return id;
}

export function mulligan(state, side) {
  const s = state.sides[side];
  if (state.phase !== 'mulligan' || s.mulliganed) return false;
  s.deck.push(...s.hand);
  s.hand = [];
  state.rng.shuffle(s.deck);
  for (let i = 0; i < HAND_OPENING; i++) drawCard(state, side, true);
  s.mulliganed = true;
  logLine(state, 'You shuffle your opening hand back and draw anew.');
  return true;
}

export function beginDuel(state) {
  if (state.phase !== 'mulligan') return false;
  state.phase = 'play';
  startTurn(state, 0);
  return true;
}

function emberForRound(round, side, state) {
  let v = Math.min(EMBER_CAP, round + 1);
  if (side === 1 && state.rival.passive === 'emberPlus') v = Math.min(EMBER_CAP, v + 1);
  return v;
}

export function startTurn(state, side) {
  const s = state.sides[side];
  state.active = side;
  state.turnCount += 1;
  s.playedByElement = { flame: 0, tide: 0, stone: 0, gale: 0 };
  s.resonanceDone = { flame: false, tide: false, stone: false, gale: false };
  s.emberMax = emberForRound(state.round, side, state);
  s.ember = s.emberMax;
  s.spellDiscountUsed = false;
  s.firstUnitPlayed = false;
  for (const u of s.lanes) {
    if (!u) continue;
    u.ready = true;
    u.justPlayed = false;
    u.swiftThisTurn = false;
    u.tempAtk = 0;
    if (u.burnTurns > 0) {
      u.burnTurns -= 1;
      damageUnit(state, side, s.lanes.indexOf(u), u.burnDmg, 'burn');
      logLine(state, CARD_BY_ID[u.cardId].name + ' burns for ' + u.burnDmg + '.');
    }
  }
  if (side === 1 && state.rival.passive === 'healPerRound' && s.life > 0) {
    s.life = Math.min(LIFE_START, s.life + 1);
  }
  if (side === 1 && state.rival.passive === 'kindleAura') {
    const foe = state.sides[0];
    const lane = foe.lanes.findIndex((u) => u !== null);
    if (lane >= 0) {
      const burnedName = CARD_BY_ID[foe.lanes[lane].cardId].name;
      damageUnit(state, 0, lane, 1, 'kindleAura', 1);
      logLine(state, 'The First Ember kindles: ' + burnedName + ' takes 1 burn damage.');
    }
  }
  if (state.firstTurnDone) drawCard(state, side);
  else state.firstTurnDone = true;
  checkWinner(state);
}

export function endTurn(state) {
  const side = state.active;
  const s = state.sides[side];
  for (const u of s.lanes) if (u) { u.tempAtk = 0; u.swiftThisTurn = false; }
  const next = 1 - side;
  if (next === 0) state.round += 1;
  if (state.winner === null) startTurn(state, next);
}

export function cardCost(state, side, card) {
  let cost = card.cost;
  if (side === 1 && state.rival.passive === 'cheapSpell' && card.type === 'spell' && !state.sides[1].spellDiscountUsed) {
    cost = Math.max(0, cost - 1);
  }
  return cost;
}

export function canPlay(state, side, handIndex, lane) {
  const s = state.sides[side];
  if (state.phase !== 'play' || state.active !== side || state.winner !== null) return false;
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (!card) return false;
  if (s.ember < cardCost(state, side, card)) return false;
  if (card.type === 'unit') {
    if (lane === undefined || lane === null) return s.lanes.some((u) => u === null);
    return s.lanes[lane] === null;
  }
  return true;
}

function notePlay(state, side, card) {
  const s = state.sides[side];
  s.stats.cardsPlayed += 1;
  s.playedByElement[card.el] += 1;
  if (s.playedByElement[card.el] >= 2 && !s.resonanceDone[card.el]) {
    s.resonanceDone[card.el] = true;
    triggerResonance(state, side, card.el);
  }
}

export function triggerResonance(state, side, el) {
  const s = state.sides[side];
  s.stats.resonances += 1;
  state.events.push({ type: 'resonance', side, el });
  if (el === 'flame') {
    for (const u of s.lanes) if (u) u.tempAtk += 1;
    logLine(state, 'Flame Resonance: your units gain +1 ATK this turn.');
  } else if (el === 'tide') {
    drawCard(state, side);
    logLine(state, 'Tide Resonance: draw a card.');
  } else if (el === 'stone') {
    s.lifeShield += 2;
    logLine(state, 'Stone Resonance: your life gains Shield 2.');
  } else if (el === 'gale') {
    for (const u of s.lanes) if (u) { u.ready = true; u.swiftThisTurn = true; }
    logLine(state, 'Gale Resonance: your units gain Swift this turn.');
  }
}

export function playUnit(state, side, handIndex, lane) {
  const s = state.sides[side];
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (!card || card.type !== 'unit' || !canPlay(state, side, handIndex, lane)) return false;
  s.ember -= cardCost(state, side, card);
  s.hand.splice(handIndex, 1);
  const unit = makeUnit(card.id, side);
  if (side === 1 && state.rival.passive === 'atkPlus') unit.atk += 1;
  if (side === 1 && state.rival.passive === 'swiftFirst' && !s.firstUnitPlayed) {
    unit.ready = true;
    if (!unit.kw.includes('swift')) unit.kw.push('swift');
  }
  s.firstUnitPlayed = true;
  s.lanes[lane] = unit;
  state.events.push({ type: 'play', side, cardId: card.id, lane });
  logLine(state, (side === 0 ? 'You play ' : state.rival.name + ' plays ') + card.name + '.');
  notePlay(state, side, card);
  return true;
}

export function playSpell(state, side, handIndex, target) {
  const s = state.sides[side];
  const foe = state.sides[1 - side];
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (!card || card.type !== 'spell' || !canPlay(state, side, handIndex)) return false;
  const needsUnit = card.target === 'unit';
  const needsAny = card.target === 'any';
  if (needsUnit && (!target || target.lane === undefined || !state.sides[target.side].lanes[target.lane])) return false;
  if (needsAny && !target) return false;
  s.ember -= cardCost(state, side, card);
  if (side === 1 && state.rival.passive === 'cheapSpell') s.spellDiscountUsed = true;
  s.hand.splice(handIndex, 1);
  s.discard.push(card.id);
  s.stats.spellsCast += 1;
  state.events.push({ type: 'spell', side, cardId: card.id, target });
  const who = side === 0 ? 'You cast ' : state.rival.name + ' casts ';
  if (card.effect === 'damage' || card.effect === 'drain') {
    if (target.life !== undefined) damageLife(state, target.life, card.amt, card.id, side);
    else damageUnit(state, target.side, target.lane, card.amt, card.id, side);
    if (card.effect === 'drain') healLife(state, side, card.amt);
    logLine(state, who + card.name + ' for ' + card.amt + '.');
  } else if (card.effect === 'heal') {
    healLife(state, side, card.amt);
    logLine(state, who + card.name + '. Life restored.');
  } else if (card.effect === 'draw') {
    for (let i = 0; i < card.amt; i++) drawCard(state, side);
    if (card.id === 'second-wind') for (const u of s.lanes) if (u) { u.ready = true; u.swiftThisTurn = true; }
    logLine(state, who + card.name + '.');
  } else if (card.effect === 'shieldAll') {
    for (const u of s.lanes) if (u) u.shield += card.amt;
    logLine(state, who + card.name + '. Your line hardens.');
  } else if (card.effect === 'shieldLife') {
    s.lifeShield += card.amt;
    logLine(state, who + card.name + '. Your life is warded.');
  } else if (card.effect === 'weaken') {
    const u = state.sides[target.side].lanes[target.lane];
    u.atk = Math.max(0, u.atk - card.amt);
    logLine(state, who + card.name + ' on ' + CARD_BY_ID[u.cardId].name + '.');
  } else if (card.effect === 'burn') {
    const u = state.sides[target.side].lanes[target.lane];
    u.burnTurns = 2;
    u.burnDmg = card.amt;
    logLine(state, who + card.name + '. ' + CARD_BY_ID[u.cardId].name + ' smoulders.');
  } else if (card.effect === 'buff') {
    const u = state.sides[target.side].lanes[target.lane];
    u.atk += card.amt;
    u.hp += card.amt;
    u.maxHp += card.amt;
    logLine(state, who + card.name + ' on ' + CARD_BY_ID[u.cardId].name + '.');
  } else if (card.effect === 'sweep') {
    for (let lane = 0; lane < LANES; lane++) if (foe.lanes[lane]) damageUnit(state, 1 - side, lane, card.amt, card.id, side);
    logLine(state, who + card.name + '. Embers fall on the rival line.');
  } else if (card.effect === 'return') {
    const owner = state.sides[target.side];
    const u = owner.lanes[target.lane];
    owner.lanes[target.lane] = null;
    if (owner.hand.length >= HAND_MAX) owner.discard.push(u.cardId);
    else owner.hand.push(u.cardId);
    state.events.push({ type: 'unitReturn', side: target.side, lane: target.lane, cardId: u.cardId });
    logLine(state, who + card.name + '. ' + CARD_BY_ID[u.cardId].name + ' washes back to hand.');
  } else if (card.effect === 'rally') {
    for (const u of s.lanes) if (u) u.tempAtk += card.amt;
    logLine(state, who + card.name + '. The whole line leans in: +' + card.amt + ' ATK this turn.');
  }
  notePlay(state, side, card);
  checkWinner(state);
  return true;
}

export function damageLife(state, side, amount, source, attackerSide) {
  const s = state.sides[side];
  let left = amount;
  if (s.lifeShield > 0) {
    const absorbed = Math.min(s.lifeShield, left);
    s.lifeShield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) state.events.push({ type: 'lifeShield', side, amount: absorbed });
  }
  s.life -= left;
  if (attackerSide !== undefined) state.sides[attackerSide].stats.damageDealt += left;
  state.events.push({ type: 'lifeDamage', side, amount: left, source });
  checkWinner(state);
  return left;
}

export function healLife(state, side, amount) {
  const s = state.sides[side];
  const before = s.life;
  s.life = Math.min(LIFE_START, s.life + amount);
  state.events.push({ type: 'heal', side, amount: s.life - before });
  return s.life - before;
}

export function damageUnit(state, side, lane, amount, source, attackerSide) {
  const s = state.sides[side];
  const u = s.lanes[lane];
  if (!u || amount <= 0) return 0;
  let left = amount;
  if (u.shield > 0) {
    const absorbed = Math.min(u.shield, left);
    u.shield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) state.events.push({ type: 'unitShield', side, lane, amount: absorbed });
  }
  u.hp -= left;
  state.events.push({ type: 'unitDamage', side, lane, amount: left, source });
  if (u.hp <= 0) {
    const overflow = -u.hp;
    s.lanes[lane] = null;
    s.discard.push(u.cardId);
    if (attackerSide !== undefined && attackerSide !== side) state.sides[attackerSide].stats.unitsKilled += 1;
    state.events.push({ type: 'unitDeath', side, lane, cardId: u.cardId });
    logLine(state, CARD_BY_ID[u.cardId].name + ' falls.');
    return overflow;
  }
  return 0;
}

export function guardInterceptLane(state, defenderSide, lane) {
  const foe = state.sides[defenderSide];
  if (foe.lanes[lane]) return lane;
  for (const adj of [lane - 1, lane + 1]) {
    if (adj >= 0 && adj < LANES) {
      const u = foe.lanes[adj];
      if (u && u.kw.includes('guard')) return adj;
    }
  }
  return null;
}

export function legalAttackTargets(state, side, lane) {
  const s = state.sides[side];
  const u = s.lanes[lane];
  if (!u || !u.ready || state.active !== side || state.winner !== null) return [];
  const foeSide = 1 - side;
  const targetLane = guardInterceptLane(state, foeSide, lane);
  if (targetLane === null) return [{ life: foeSide }];
  return [{ side: foeSide, lane: targetLane, intercept: targetLane !== lane }];
}

export function attack(state, side, lane) {
  const targets = legalAttackTargets(state, side, lane);
  if (targets.length === 0) return false;
  const s = state.sides[side];
  const attacker = s.lanes[lane];
  const target = targets[0];
  attacker.ready = false;
  state.events.push({ type: 'attack', side, lane, target });
  const atk = unitAtk(attacker);
  if (target.life !== undefined) {
    damageLife(state, target.life, atk, attacker.cardId, side);
    if (attacker.kw.includes('lifedrain')) healLife(state, side, atk);
    logLine(state, CARD_BY_ID[attacker.cardId].name + ' strikes ' + (side === 0 ? state.rival.name : 'you') + ' for ' + atk + '.');
  } else {
    const defenderSide = target.side;
    const defender = state.sides[defenderSide].lanes[target.lane];
    if (target.intercept) logLine(state, CARD_BY_ID[defender.cardId].name + ' steps in with Guard.');
    const defAtk = unitAtk(defender);
    const overflow = damageUnit(state, defenderSide, target.lane, atk, attacker.cardId, side);
    if (attacker.kw.includes('lifedrain')) healLife(state, side, atk);
    if (overflow > 0 && attacker.kw.includes('pierce')) {
      damageLife(state, defenderSide, overflow, 'pierce', side);
      logLine(state, 'Pierce carries ' + overflow + ' through to life.');
    }
    if (defender.kw.includes('thorns')) {
      damageUnit(state, side, lane, 1, 'thorns', defenderSide);
      logLine(state, 'Thorns bite back for 1.');
    }
    if (s.lanes[lane] === attacker && defAtk > 0) damageUnit(state, side, lane, defAtk, defender.cardId, defenderSide);
    logLine(state, CARD_BY_ID[attacker.cardId].name + ' trades blows with ' + CARD_BY_ID[defender.cardId].name + '.');
  }
  checkWinner(state);
  return true;
}

export function checkWinner(state) {
  if (state.winner !== null) return state.winner;
  const a = state.sides[0].life;
  const b = state.sides[1].life;
  if (a <= 0 && b <= 0) state.winner = state.active === 0 ? 1 : 0;
  else if (b <= 0) state.winner = 0;
  else if (a <= 0) state.winner = 1;
  if (state.winner !== null) {
    state.phase = 'over';
    state.events.push({ type: 'gameOver', winner: state.winner });
    logLine(state, state.winner === 0 ? 'Victory. The rival line breaks.' : 'Defeat. Your fire goes out.');
  }
  return state.winner;
}

export function runningScore(state, side) {
  const st = state.sides[side].stats;
  return st.damageDealt * 10 + st.unitsKilled * 25 + st.resonances * 30 + st.cardsPlayed * 5 + Math.max(0, state.sides[side].life) * 4;
}

export function scoreBreakdown(state, side) {
  const s = state.sides[side];
  const st = s.stats;
  const lifeBonus = Math.max(0, s.life) * 10;
  const speedBonus = Math.max(0, 240 - state.turnCount * 8);
  const total = st.damageDealt * 10 + st.unitsKilled * 25 + st.resonances * 30 + st.cardsPlayed * 5 + lifeBonus + speedBonus;
  const rank = total >= 900 ? 'S' : total >= 700 ? 'A' : total >= 500 ? 'B' : 'C';
  return {
    lifeRemaining: Math.max(0, s.life),
    turns: state.turnCount,
    cardsPlayed: st.cardsPlayed,
    resonances: st.resonances,
    unitsKilled: st.unitsKilled,
    damageDealt: st.damageDealt,
    lifeBonus,
    speedBonus,
    total,
    rank,
  };
}

// ---------------- AI ----------------

function unitValue(u) {
  let v = unitAtk(u) * 1.3 + u.hp + u.shield * 0.7;
  if (u.kw.includes('guard')) v += 2;
  if (u.kw.includes('swift')) v += 1.2;
  if (u.kw.includes('pierce')) v += 1.4;
  if (u.kw.includes('lifedrain')) v += 1.4;
  if (u.kw.includes('thorns')) v += 1;
  return v;
}

function boardValue(state, side) {
  let v = 0;
  for (const u of state.sides[side].lanes) if (u) v += unitValue(u);
  return v;
}

export function lethalDamage(state, side) {
  let total = 0;
  for (let lane = 0; lane < LANES; lane++) {
    const targets = legalAttackTargets(state, side, lane);
    if (targets.length && targets[0].life !== undefined) total += unitAtk(state.sides[side].lanes[lane]);
  }
  return total;
}

function scorePlay(state, side, handIndex, tier) {
  const s = state.sides[side];
  const foe = state.sides[1 - side];
  const card = CARD_BY_ID[s.hand[handIndex]];
  const behind = s.life < foe.life || boardValue(state, side) < boardValue(state, 1 - side);
  let score = 0;
  let lane = null;
  let target = null;
  if (card.type === 'unit') {
    const fake = makeUnit(card.id, side);
    score = unitValue(fake) - card.cost * 0.6;
    if (card.kw.includes('guard') && behind) score += 3.5;
    if (card.kw.includes('guard')) score += 1;
    if (card.kw.includes('swift')) score += 1.5;
    // Prefer the lane opposite the strongest rival unit, or an open lane.
    let bestLaneScore = -Infinity;
    for (let l = 0; l < LANES; l++) {
      if (s.lanes[l]) continue;
      let ls = 0;
      const opp = foe.lanes[l];
      if (!opp) ls += 1.2;
      else if (card.atk >= opp.hp) ls += 2;
      else if (opp.atk >= card.hp) ls -= 1.5;
      if (ls > bestLaneScore) { bestLaneScore = ls; lane = l; }
    }
    if (lane === null) return null;
    score += bestLaneScore;
  } else {
    score = 1;
    const strongestFoe = strongestUnit(state, 1 - side);
    const strongestOwn = strongestUnit(state, side);
    if (card.effect === 'damage' || card.effect === 'drain') {
      const killable = strongestFoe && card.amt >= foe.lanes[strongestFoe.lane].hp + foe.lanes[strongestFoe.lane].shield;
      if (card.target !== 'unit' && foe.life + foe.lifeShield <= card.amt) { score = 100; target = { life: 1 - side }; }
      else if (killable) { score = 6 + unitValue(foe.lanes[strongestFoe.lane]) * 0.3; target = { side: 1 - side, lane: strongestFoe.lane }; }
      else if (strongestFoe) { score = 3.4; target = { side: 1 - side, lane: strongestFoe.lane }; }
      else if (card.target === 'unit') return null;
      else { score = 2.4; target = { life: 1 - side }; }
      if (card.effect === 'drain' && s.life <= 16) score += 2;
    } else if (card.effect === 'heal') {
      score = s.life <= 14 ? 6 : s.life <= 22 ? 3 : 0.4;
    } else if (card.effect === 'draw') {
      score = 3.6 + (s.hand.length <= 2 ? 1.5 : 0);
    } else if (card.effect === 'shieldAll') {
      const n = s.lanes.filter(Boolean).length;
      score = n >= 2 ? 4.4 : n === 1 ? 1.6 : 0.2;
    } else if (card.effect === 'shieldLife') {
      score = behind ? 3.2 : 1.6;
    } else if (card.effect === 'weaken') {
      if (!strongestFoe) return null;
      score = 3 + unitAtk(foe.lanes[strongestFoe.lane]) * 0.4;
      target = { side: 1 - side, lane: strongestFoe.lane };
    } else if (card.effect === 'burn') {
      if (!strongestFoe) return null;
      score = 3.4;
      target = { side: 1 - side, lane: strongestFoe.lane };
    } else if (card.effect === 'buff') {
      if (!strongestOwn) return null;
      score = 3.8;
      target = { side, lane: strongestOwn.lane };
    } else if (card.effect === 'sweep') {
      const n = foe.lanes.filter(Boolean).length;
      const kills = foe.lanes.filter((u) => u && u.hp + u.shield <= card.amt).length;
      score = n === 0 ? 0.1 : 2 + n * 1.4 + kills * 2;
    } else if (card.effect === 'return') {
      if (!strongestFoe) return null;
      const u = foe.lanes[strongestFoe.lane];
      score = 2.6 + unitValue(u) * 0.35 + (u.kw.includes('guard') ? 1.4 : 0);
      target = { side: 1 - side, lane: strongestFoe.lane };
    } else if (card.effect === 'rally') {
      const ready = s.lanes.filter((u) => u && u.ready).length;
      const n = s.lanes.filter(Boolean).length;
      score = n === 0 ? 0.1 : 1.8 + ready * 1.5 + n * 0.4;
    }
  }
  if (tier >= 3 && s.playedByElement[card.el] === 1 && !s.resonanceDone[card.el]) score += 2.4;
  if (tier >= 2 && s.playedByElement[card.el] === 1 && !s.resonanceDone[card.el]) score += 1.2;
  score += state.rng.next() * 0.35;
  return { score, lane, target };
}

function strongestUnit(state, side) {
  let best = null;
  for (let lane = 0; lane < LANES; lane++) {
    const u = state.sides[side].lanes[lane];
    if (u && (!best || unitValue(u) > unitValue(state.sides[side].lanes[best.lane]))) best = { lane };
  }
  return best;
}

export function aiStep(state, side, tier) {
  if (state.winner !== null || state.active !== side) return null;
  const s = state.sides[side];
  const foe = state.sides[1 - side];
  // 1) Lethal first.
  if (tier >= 2 && lethalDamage(state, side) >= foe.life + foe.lifeShield) {
    for (let lane = 0; lane < LANES; lane++) {
      const t = legalAttackTargets(state, side, lane);
      if (t.length && t[0].life !== undefined) {
        attack(state, side, lane);
        return { type: 'attack', lane, lethal: true };
      }
    }
  }
  // 2) Best affordable play.
  let best = null;
  for (let i = 0; i < s.hand.length; i++) {
    if (!canPlay(state, side, i)) continue;
    const scored = scorePlay(state, side, i, tier);
    if (!scored) continue;
    if (tier === 1 && state.rng.next() < 0.18) scored.score += state.rng.next() * 4 - 2;
    if (!best || scored.score > best.scored.score) best = { i, scored };
  }
  if (best && best.scored.score > 0.6) {
    const card = CARD_BY_ID[s.hand[best.i]];
    if (card.type === 'unit') {
      if (playUnit(state, side, best.i, best.scored.lane)) return { type: 'play', cardId: card.id, lane: best.scored.lane };
    } else if (playSpell(state, side, best.i, best.scored.target)) {
      return { type: 'spell', cardId: card.id, target: best.scored.target };
    }
  }
  // 3) Attacks: efficient trades, then face.
  const ahead = boardValue(state, side) >= boardValue(state, 1 - side);
  for (let lane = 0; lane < LANES; lane++) {
    const u = s.lanes[lane];
    if (!u || !u.ready) continue;
    const t = legalAttackTargets(state, side, lane);
    if (!t.length) continue;
    if (t[0].life !== undefined) {
      attack(state, side, lane);
      return { type: 'attack', lane };
    }
    const defender = foe.lanes[t[0].lane];
    const kills = unitAtk(u) >= defender.hp + defender.shield;
    const survives = unitAtk(defender) < u.hp + u.shield;
    const goodTrade = kills && (survives || ahead || unitValue(defender) >= unitValue(u));
    const desperate = s.life <= 8 && unitAtk(defender) >= 3;
    if (goodTrade || desperate || (tier === 1 && state.rng.next() < 0.3)) {
      attack(state, side, lane);
      return { type: 'attack', lane };
    }
  }
  return null;
}

export function aiTakeTurn(state, side, tier) {
  let guard = 0;
  while (state.winner === null && state.active === side && guard < 40) {
    const step = aiStep(state, side, tier);
    if (!step) break;
    guard += 1;
  }
  if (state.winner === null && state.active === side) endTurn(state);
}

// ---------------- campaign ----------------

export function createCampaign(seed) {
  return {
    seed,
    rivalIndex: 0,
    deck: [...STARTER_DECK],
    wins: 0,
    bestResonance: 0,
    totalTurns: 0,
    finished: false,
  };
}

export function draftChoices(campaign, rng) {
  const elementsInDeck = {};
  for (const id of campaign.deck) elementsInDeck[CARD_BY_ID[id].el] = (elementsInDeck[CARD_BY_ID[id].el] || 0) + 1;
  const pool = [...CARDS];
  rng.shuffle(pool);
  pool.sort((a, b) => (elementsInDeck[b.el] || 0) - (elementsInDeck[a.el] || 0) + (rng.next() - 0.5));
  const chosen = [];
  for (const c of pool) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(c.id)) chosen.push(c.id);
  }
  return chosen;
}

export function applyDraft(campaign, cardId) {
  if (!CARD_BY_ID[cardId]) return false;
  campaign.deck.push(cardId);
  return true;
}

export function advanceCampaign(campaign, duelState) {
  campaign.wins += 1;
  campaign.totalTurns += duelState.turnCount;
  campaign.bestResonance = Math.max(campaign.bestResonance, duelState.sides[0].stats.resonances);
  campaign.rivalIndex += 1;
  if (campaign.rivalIndex >= RIVALS.length) campaign.finished = true;
  return campaign;
}

export function serializeCampaign(campaign) {
  return JSON.stringify(campaign);
}

export function deserializeCampaign(text) {
  try {
    const c = JSON.parse(text);
    if (!c || !Array.isArray(c.deck) || typeof c.rivalIndex !== 'number') return null;
    return c;
  } catch {
    return null;
  }
}

export function stateDigest(state) {
  const parts = [state.round, state.turnCount, state.winner];
  for (const s of state.sides) {
    parts.push(s.life, s.lifeShield, s.hand.join(','), s.deck.length, s.discard.join(','));
    parts.push(s.lanes.map((u) => (u ? u.cardId + ':' + unitAtk(u) + '/' + u.hp + ':' + u.shield : '-')).join(','));
  }
  return parts.join('|');
}
