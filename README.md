# EMBERFALL DUELS: 48 Cards, 4 Elements, 9 Rivals & Resonance Combos

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/supremexcell/best-card-game-20261218/rank.svg)](https://make.fun/c/best-card-game-20261218-0000/leaderboard)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/supremexcell/best-card-game-20261218/reward.svg)](https://make.fun/c/best-card-game-20261218-0000/leaderboard)

An original card battler that plays offline in a desktop browser
from its own files: no network, no build step, no external assets.
Forty-eight cards across four elements — Flame, Tide, Stone and
Gale — fight over three lanes, and chaining two cards of one
element in a turn ignites a Resonance combo.

v3 restores the original card-table presentation — plain keyword
text on each card face, the five-unit cover board — after a
denser redesign read worse at thumbnail size, and keeps all 48
cards, nine rivals and the Card Gallery.

## How it plays

- **Three lanes, 30 life.** A unit fights the unit across its lane,
  or strikes the rival's life through an empty lane. Combat damage
  is simultaneous, so every trade is a decision.
- **Six keywords.** Guard steps in from a neighbouring lane, Swift
  attacks at once, Pierce spills excess damage to life, Lifedrain
  heals you, Thorns bites attackers, Shield absorbs damage first.
  Sixteen spells add damage, healing, card draw, shields,
  weakening, burning, buffs, board sweeps, a unit-bouncing
  Undertow and a line-wide Crosswind rally.
- **Resonance combos.** Play two cards of one element in a turn:
  Flame grants +1 ATK, Tide draws a card, Stone shields your life,
  Gale gives every unit Swift. Element pips on the table track your
  progress toward each Resonance.
- **Ember curve.** Ember refills each turn and grows +1 per round
  (max 8). Mulligan your opening hand once; an empty deck deals
  escalating fatigue.
- **Nine-rival campaign.** Beat Pippa Emberwick, Bram Undertow,
  Sella Granite, Kite Verano, Maren Solace, Dario Flint, Odile
  Rampart, the Emberfall Warden and Aurelia Voss, the First Ember
  — each with their own deck, AI tier and passive. After every
  win, draft 1 of 3 cards into your growing deck. Progress saves
  in your browser. The Card Gallery browses all 48 cards.
- **An AI that thinks.** Rivals check lethal first, trade
  efficiently, play Guard when behind, aim spells at high-value
  targets and plan Resonances. Novice, Adept and Master tiers in
  Quick Duel.
- **Deterministic duels.** Every shuffle and AI choice flows from a
  seeded RNG: `?seed=N` replays the same duel, and the headless
  playtest proves it across 186 assertions.

## Controls

- Mouse: click a card, then a lane or a target; click a ready unit,
  then its highlighted target; End Turn button.
- Keyboard: 1–7 selects a hand card, Q/W/E picks a lane, Space ends
  the turn, Enter confirms an attack, Esc cancels, M mutes.

## Run it

```
node serve.ts          # then open http://localhost:8094
node playtest.mjs      # headless verification of the whole engine
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in dossier
```

## Structure

- `game/src/random.js` — mulberry32 seeded RNG
- `game/src/cards.js` — 48-card pool, four elements, 9 rivals
- `game/src/gallery.js` — card gallery roster with flavor lines,
  nine-rival ladder
- `game/src/duel.js` — DOM-free engine: combat, keywords, spells,
  Resonance, fatigue, AI tiers, campaign draft, scoring
- `game/src/audio.js` — WebAudio synth: snaps, hits, heals, stingers
- `game/src/render.js` — DOM card table, screens, juice
- `game/src/main.js` — input, screen flow, AI sequencing, saves
- `playtest.mjs` — 186-assertion headless verification

Built for the make.fun [best card game bounty](https://make.fun/c/best-card-game-20261218-0000).
