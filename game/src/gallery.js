// gallery.js — the EMBERFALL DUELS card gallery and rival ladder.
// Every one of the 48 cards gets a gallery entry: name, element,
// Ember cost, attack/health or spell effect, keywords and a flavor
// line. The nine-rival ladder lists each rival with their passive.
// The title screen's Card Gallery renders these entries as real
// card faces grouped by element, so the full pool is browsable in
// game, and this module keeps the complete roster readable in one
// place for anyone studying the source.

import { CARDS, RIVALS, ELEMENTS, KEYWORD_TEXT } from './cards.js';

// Flavor lines: one per card, written for the gallery. Unit card
// faces carry their own short line; these are the gallery's longer
// companion notes on where each card comes from in the Emberfall.
export const FLAVOR = {
  'ember-sprite': 'Born where the last campfire argues with the dark.',
  'cinder-hound': 'It fetches. Mostly trouble.',
  'ash-lancer': 'The ash remembers every charge.',
  'pyre-warden': 'Guards the pyre so the pyre need not guard itself.',
  'magma-brute': 'Geology, but angry.',
  'flame-herald': 'Announces the fire by becoming part of it.',
  'soot-imp': 'Chimneys fear it. So should you.',
  'wildfire-colossus': 'When the whole forest stands up at once, run uphill.',
  'mist-rogue': 'The fog keeps her secrets and her knives.',
  'reef-guardian': 'Ships have broken on less.',
  'deep-singer': 'Her lullabies have drowned sailors smiling.',
  'foam-rider': 'Arrives with the wave, leaves before it breaks.',
  'abyss-leviathan': 'The charts just say: here be opinions.',
  'brook-archer': 'Every arrow lands downstream of a mistake.',
  'pearl-warden': 'A thousand grains of sand, promoted.',
  'tide-oracle': 'She foretells the tide. The tide obliges.',
  'pebble-golem': 'Start small. Stay in the way.',
  'granite-sentry': 'Has not blinked since the mountain was young.',
  'quarry-beast': 'The quarry feeds it. The quarry regrets it.',
  'thornback': 'Evolution tried softness once. Once.',
  'mountain-keeper': 'Keeps the passes, the peaks, and the grudges.',
  'slate-striker': 'Reads the battlefield like a roof reads rain.',
  'cave-bruiser': 'The echo hits back a half-second later.',
  'obsidian-warden': 'Forged in a volcano, polished by centuries of no.',
  'zephyr-dancer': 'Choreographed by weather.',
  'gust-rider': 'Holds on with both hands and no regrets.',
  'sky-lancer': 'Gravity filed a complaint. Denied.',
  'storm-herald': 'Thunder is just applause arriving late.',
  'cloud-warden': 'Soft to look at. Solid to hit.',
  'tempest-drake': 'The storm learned to aim.',
  'breeze-scout': 'First in, first out, still breathing easy.',
  'cyclone-duelist': 'Fences with the wind and wins on points.',
  'kindle-bolt': 'A small fire, thrown with conviction.',
  'ember-rain': 'The sky, briefly, is a forge.',
  'slow-burn': 'Patience, weaponized.',
  'inferno-surge': 'The moment the whole valley agrees to burn.',
  'tide-mend': 'Salt water and time, applied generously.',
  'deep-current': 'What the surface forgets, the deep delivers.',
  'siphon-wave': 'The sea gives. The sea also takes. Both at once.',
  'undertow': 'The water remembers where everything belongs: back.',
  'stone-bulwark': 'A wall is just a promise the ground keeps.',
  'earthen-ward': 'Stand on the earth. Let it stand for you.',
  'grinding-weight': 'Even mountains get tired eventually.',
  'quake-slam': 'The ground objects. Loudly.',
  'tailwind': 'A push from behind, from the sky itself.',
  'gale-gust': 'Doors slam. Duels turn.',
  'second-wind': 'Breathe in. The duel is not done with you.',
  'crosswind': 'Every blade leans the same way, briefly.',
};

const EFFECT_LABEL = {
  damage: 'damage',
  sweep: 'sweep damage',
  burn: 'burn over time',
  heal: 'healing',
  draw: 'card draw',
  drain: 'drain',
  return: 'return to hand',
  shieldAll: 'shield for all units',
  shieldLife: 'shield for your life',
  weaken: 'weaken',
  buff: 'buff',
  rally: 'rally attack',
};

export function galleryEntry(card) {
  const keywords = card.kw.map((k) => KEYWORD_TEXT[k]);
  return {
    id: card.id,
    name: card.name,
    element: ELEMENTS[card.el].name,
    el: card.el,
    cost: card.cost,
    type: card.type,
    stats: card.type === 'unit' ? card.atk + ' ATK / ' + card.hp + ' HP' : 'Spell: ' + (EFFECT_LABEL[card.effect] || card.effect),
    keywords,
    rules: card.text,
    flavor: FLAVOR[card.id] || '',
  };
}

export const CARD_GALLERY = CARDS.map(galleryEntry);

export function galleryByElement() {
  const groups = { flame: [], tide: [], stone: [], gale: [] };
  for (const entry of CARD_GALLERY) groups[entry.el].push(entry);
  return groups;
}

export const RIVAL_LADDER = RIVALS.map((r, i) => ({
  rung: i + 1,
  name: r.name,
  epithet: r.epithet,
  initials: r.initials,
  tier: r.tier,
  tierName: r.tier === 1 ? 'Novice' : r.tier === 2 ? 'Adept' : 'Master',
  passive: r.passive,
  passiveText: r.passiveText,
  taunt: r.taunt,
  finalBoss: i === RIVALS.length - 1,
}));

export function gallerySummary() {
  const units = CARD_GALLERY.filter((e) => e.type === 'unit').length;
  const spells = CARD_GALLERY.filter((e) => e.type === 'spell').length;
  return {
    totalCards: CARD_GALLERY.length,
    units,
    spells,
    elements: Object.keys(ELEMENTS).length,
    rivals: RIVAL_LADDER.length,
  };
}
