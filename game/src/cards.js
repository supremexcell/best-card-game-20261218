// cards.js — the EMBERFALL DUELS card pool and rival roster.
// 48 original cards: 32 units and 16 spells across four elements
// (Flame, Tide, Stone, Gale). Keywords: Guard, Swift, Pierce,
// Lifedrain, Thorns, Shield. Spell effects: damage, heal, draw,
// shieldAll, weaken, burn, buff, sweep, drain, shieldLife, return,
// rally. Nine campaign rivals with escalating decks, AI tiers and
// passives, ending with Aurelia Voss, the First Ember.

export const ELEMENTS = {
  flame: { name: 'Flame', color: '#e4572e', deep: '#7a2410', glyph: 'flame' },
  tide: { name: 'Tide', color: '#2e86e4', deep: '#123a6e', glyph: 'drop' },
  stone: { name: 'Stone', color: '#b08d57', deep: '#5c4525', glyph: 'rock' },
  gale: { name: 'Gale', color: '#3fbf8f', deep: '#17573e', glyph: 'wind' },
};

export const KEYWORD_TEXT = {
  guard: 'Guard',
  swift: 'Swift',
  pierce: 'Pierce',
  lifedrain: 'Lifedrain',
  thorns: 'Thorns',
  shield: 'Shield',
};

function U(id, name, el, cost, atk, hp, kw, text) {
  return { id, name, el, cost, type: 'unit', atk, hp, kw: kw || [], text };
}
function S(id, name, el, cost, effect, amt, target, text) {
  return { id, name, el, cost, type: 'spell', effect, amt, target, kw: [], text };
}

export const CARDS = [
  // ---- Flame units: aggression, Pierce, burn ----
  U('ember-sprite', 'Ember Sprite', 'flame', 1, 2, 1, ['swift'], 'Swift. A spark with somewhere to be.'),
  U('cinder-hound', 'Cinder Hound', 'flame', 2, 3, 2, [], 'Bites first, asks never.'),
  U('ash-lancer', 'Ash Lancer', 'flame', 3, 4, 3, ['pierce'], 'Pierce. Its lance finds the gap.'),
  U('pyre-warden', 'Pyre Warden', 'flame', 3, 2, 5, ['guard', 'thorns'], 'Guard, Thorns. Touch it and burn.'),
  U('magma-brute', 'Magma Brute', 'flame', 5, 6, 5, [], 'Slow, hot, final.'),
  U('flame-herald', 'Flame Herald', 'flame', 4, 4, 4, ['lifedrain'], 'Lifedrain. Every blow feeds the fire.'),
  U('soot-imp', 'Soot Imp', 'flame', 1, 1, 2, ['thorns'], 'Thorns. Small. Spiteful.'),
  U('wildfire-colossus', 'Wildfire Colossus', 'flame', 6, 7, 4, ['pierce', 'thorns'], 'Pierce, Thorns. The forest walks, burning.'),
  // ---- Tide units: Lifedrain, Shield, control ----
  U('mist-rogue', 'Mist Rogue', 'tide', 2, 3, 2, ['swift'], 'Swift. Gone before the ripple settles.'),
  U('reef-guardian', 'Reef Guardian', 'tide', 3, 2, 6, ['guard'], 'Guard. The reef does not move.'),
  U('deep-singer', 'Deep Singer', 'tide', 3, 3, 4, ['lifedrain'], 'Lifedrain. Her song mends the singer.'),
  U('foam-rider', 'Foam Rider', 'tide', 4, 4, 4, ['shield'], 'Shield 2. Crests over every blow.'),
  U('abyss-leviathan', 'Abyss Leviathan', 'tide', 6, 6, 8, [], 'The deep, standing up.'),
  U('brook-archer', 'Brook Archer', 'tide', 2, 2, 3, ['pierce'], 'Pierce. Water finds the seam.'),
  U('pearl-warden', 'Pearl Warden', 'tide', 4, 3, 5, ['guard', 'shield'], 'Guard, Shield 2. A door of pearl.'),
  U('tide-oracle', 'Tide Oracle', 'tide', 3, 2, 4, ['lifedrain', 'shield'], 'Lifedrain, Shield 2. She reads the drowning years.'),
  // ---- Stone units: Guard, Shield, Thorns, bulk ----
  U('pebble-golem', 'Pebble Golem', 'stone', 1, 1, 3, ['guard'], 'Guard. Mostly pebble. Entirely in the way.'),
  U('granite-sentry', 'Granite Sentry', 'stone', 3, 2, 6, ['guard', 'shield'], 'Guard, Shield 2. It has one job.'),
  U('quarry-beast', 'Quarry Beast', 'stone', 4, 5, 5, [], 'It lifts. It drops. It wins.'),
  U('thornback', 'Thornback', 'stone', 3, 3, 4, ['thorns'], 'Thorns. Hug at your own risk.'),
  U('mountain-keeper', 'Mountain Keeper', 'stone', 6, 5, 9, ['guard'], 'Guard. The mountain keeps its own.'),
  U('slate-striker', 'Slate Striker', 'stone', 2, 3, 3, ['shield'], 'Shield 2. Edges first.'),
  U('cave-bruiser', 'Cave Bruiser', 'stone', 5, 5, 6, ['thorns'], 'Thorns. The cave bruises back.'),
  U('obsidian-warden', 'Obsidian Warden', 'stone', 5, 3, 7, ['guard', 'shield'], 'Guard, Shield 2. Black glass, unbroken.'),
  // ---- Gale units: Swift, Pierce, tempo ----
  U('zephyr-dancer', 'Zephyr Dancer', 'gale', 1, 2, 1, ['swift'], 'Swift. Already behind you.'),
  U('gust-rider', 'Gust Rider', 'gale', 2, 2, 2, ['swift', 'pierce'], 'Swift, Pierce. Rides the seam of the wind.'),
  U('sky-lancer', 'Sky Lancer', 'gale', 3, 4, 2, ['swift'], 'Swift. Falls upward, lance first.'),
  U('storm-herald', 'Storm Herald', 'gale', 4, 4, 4, ['pierce'], 'Pierce. The thunder arrives early.'),
  U('cloud-warden', 'Cloud Warden', 'gale', 3, 2, 5, ['guard'], 'Guard. A wall made of weather.'),
  U('tempest-drake', 'Tempest Drake', 'gale', 6, 7, 6, ['swift'], 'Swift. The sky, weaponized.'),
  U('breeze-scout', 'Breeze Scout', 'gale', 1, 1, 1, ['swift', 'lifedrain'], 'Swift, Lifedrain. Reports back, refreshed.'),
  U('cyclone-duelist', 'Cyclone Duelist', 'gale', 3, 3, 3, ['swift', 'lifedrain'], 'Swift, Lifedrain. Every cut comes back as breath.'),
  // ---- Spells: twelve distinct effects ----
  S('kindle-bolt', 'Kindle Bolt', 'flame', 2, 'damage', 3, 'any', 'Deal 3 damage to a unit or a duelist.'),
  S('ember-rain', 'Ember Rain', 'flame', 3, 'sweep', 2, 'none', 'Deal 2 damage to every rival unit.'),
  S('slow-burn', 'Slow Burn', 'flame', 2, 'burn', 2, 'unit', 'A unit burns for 2 at each of its turns, twice.'),
  S('inferno-surge', 'Inferno Surge', 'flame', 4, 'sweep', 3, 'none', 'Deal 3 damage to every rival unit.'),
  S('tide-mend', 'Tide Mend', 'tide', 2, 'heal', 5, 'none', 'Restore 5 life.'),
  S('deep-current', 'Deep Current', 'tide', 2, 'draw', 2, 'none', 'Draw 2 cards.'),
  S('siphon-wave', 'Siphon Wave', 'tide', 3, 'drain', 3, 'any', 'Deal 3 damage. Restore life equal to it.'),
  S('undertow', 'Undertow', 'tide', 2, 'return', 0, 'unit', 'Return a rival unit to its owner hand.'),
  S('stone-bulwark', 'Stone Bulwark', 'stone', 2, 'shieldAll', 2, 'none', 'Your units gain Shield 2.'),
  S('earthen-ward', 'Earthen Ward', 'stone', 1, 'shieldLife', 4, 'none', 'Your life gains Shield 4.'),
  S('grinding-weight', 'Grinding Weight', 'stone', 2, 'weaken', 2, 'unit', 'A unit loses 2 ATK (minimum 0).'),
  S('quake-slam', 'Quake Slam', 'stone', 3, 'damage', 4, 'unit', 'Deal 4 damage to a unit.'),
  S('tailwind', 'Tailwind', 'gale', 2, 'buff', 2, 'unit', 'A unit gains +2/+2.'),
  S('gale-gust', 'Gale Gust', 'gale', 1, 'damage', 2, 'any', 'Deal 2 damage to a unit or a duelist.'),
  S('second-wind', 'Second Wind', 'gale', 3, 'draw', 1, 'none', 'Draw 1 card. Your units gain Swift this turn.'),
  S('crosswind', 'Crosswind', 'gale', 2, 'rally', 1, 'none', 'Your units gain +1 ATK this turn.'),
];

export const CARD_BY_ID = {};
for (const c of CARDS) CARD_BY_ID[c.id] = c;

export const SPELL_EFFECTS = [...new Set(CARDS.filter((c) => c.type === 'spell').map((c) => c.effect))];

// Starter deck the player brings to rival 1: 24 cards, two copies of
// twelve originals spread over all four elements.
export const STARTER_DECK = [
  'ember-sprite', 'ember-sprite', 'cinder-hound', 'cinder-hound',
  'ash-lancer', 'pyre-warden', 'kindle-bolt', 'kindle-bolt',
  'mist-rogue', 'mist-rogue', 'reef-guardian', 'deep-singer',
  'brook-archer', 'tide-mend', 'deep-current',
  'pebble-golem', 'pebble-golem', 'granite-sentry', 'thornback',
  'stone-bulwark', 'zephyr-dancer', 'zephyr-dancer', 'gust-rider', 'sky-lancer',
];

export const RIVALS = [
  { id: 'r1', name: 'Pippa Emberwick', epithet: 'the Spark Collector', initials: 'PE', tier: 1, passive: 'shieldStart', passiveText: 'Starts with Shield 3 on her life.', taunt: 'Ha! Your embers went out first.', deck: { flame: 5, gale: 3, tide: 2, stone: 2 } },
  { id: 'r2', name: 'Bram Undertow', epithet: 'the Patient Tide', initials: 'BU', tier: 1, passive: 'drawFirst', passiveText: 'Opens with 5 cards.', taunt: 'The tide always collects.', deck: { tide: 5, stone: 3, flame: 2, gale: 2 } },
  { id: 'r3', name: 'Sella Granite', epithet: 'the Unmoved', initials: 'SG', tier: 2, passive: 'guardStart', passiveText: 'Starts with a Pebble Golem in the middle lane.', taunt: 'You broke against the stone.', deck: { stone: 6, tide: 3, flame: 2, gale: 1 } },
  { id: 'r4', name: 'Kite Verano', epithet: 'the First Gust', initials: 'KV', tier: 2, passive: 'swiftFirst', passiveText: 'The first unit he plays each turn gains Swift.', taunt: 'Too slow. The wind was already there.', deck: { gale: 6, flame: 3, tide: 2, stone: 1 } },
  { id: 'r5', name: 'Maren Solace', epithet: 'the Kind Current', initials: 'MS', tier: 2, passive: 'healPerRound', passiveText: 'Restores 1 life at the start of her turn.', taunt: 'Rest now. The current is kind.', deck: { tide: 6, stone: 3, gale: 2, flame: 1 } },
  { id: 'r6', name: 'Dario Flint', epithet: 'the Cheap Trick', initials: 'DF', tier: 3, passive: 'cheapSpell', passiveText: 'His first spell each turn costs 1 less Ember.', taunt: 'Every trick was cheaper than yours.', deck: { flame: 5, gale: 4, stone: 2, tide: 1 } },
  { id: 'r7', name: 'Odile Rampart', epithet: 'the Deep Purse', initials: 'OR', tier: 3, passive: 'emberPlus', passiveText: 'Her Ember grows one step ahead of yours.', taunt: 'I simply had more to spend.', deck: { stone: 5, flame: 4, tide: 2, gale: 1 } },
  { id: 'r8', name: 'The Emberfall Warden', epithet: 'keeper of the last fire', initials: 'EW', tier: 3, passive: 'atkPlus', passiveText: 'Units she plays enter with +1 ATK.', taunt: 'The last fire is mine to keep.', deck: { flame: 4, tide: 3, stone: 3, gale: 2 } },
  { id: 'r9', name: 'Aurelia Voss', epithet: 'the First Ember', initials: 'AV', tier: 3, passive: 'kindleAura', passiveText: 'At the start of her turn, your first unit takes 1 burn damage.', taunt: 'I lit the first fire. I will watch the last one die.', deck: { flame: 3, tide: 3, stone: 3, gale: 3 } },
];

// Build a 24-card deck from element weights: two copies of twelve
// distinct picks, chosen by the seeded stream.
export function buildDeckFromWeights(weights, rng) {
  const picks = [];
  const byEl = {};
  for (const el of Object.keys(ELEMENTS)) byEl[el] = CARDS.filter((c) => c.el === el);
  for (const el of Object.keys(weights)) {
    const pool = rng.shuffle([...byEl[el]]);
    for (let i = 0; i < weights[el] && i < pool.length; i++) picks.push(pool[i].id);
  }
  while (picks.length < 12) picks.push(rng.pick(CARDS).id);
  const deck = [];
  for (const id of picks.slice(0, 12)) deck.push(id, id);
  return rng.shuffle(deck);
}
