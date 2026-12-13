// Emberfall Descent — all of the game's content tables: cards, enemies,
// relics and events. Everything here is original: names, numbers and art
// keys invented for this game. The engine in main.js reads these tables;
// render.js draws each card's `art` key and each enemy's `kind` as vector
// shapes, so the game ships no image files at all.
//
// Card fields the engine understands (all optional except id/name/cost/type):
//   dmg, hits      damage per hit and how many hits (default 1)
//   aoe            damage/status applies to every enemy
//   block          gain Block
//   draw           draw cards      energy  gain Energy this turn
//   strength       gain Strength   vuln    apply Vulnerable (turns)
//   weak           apply Weak (turns)
//   burn           apply Burn (stacks; ticks at the enemy's turn start)
//   heal           restore HP      gold    gain gold
//   exhaust        card leaves the combat after use
//   power          a lasting effect, named by `power` (see POWERS below)
//   selfDmg        lose HP to play it
//   upgrade        field overrides when the card is upgraded at a rest site

export const CARDS = {
  // ---- starting deck ----
  ember_strike: { name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', art: 'blade', dmg: 7,
    text: 'Deal 7 damage.', upgrade: { dmg: 10, text: 'Deal 10 damage.' } },
  ash_guard: { name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter', art: 'shield', block: 6,
    text: 'Gain 6 Block.', upgrade: { block: 9, text: 'Gain 9 Block.' } },
  // ---- common attacks ----
  twin_sparks: { name: 'Twin Sparks', cost: 1, type: 'attack', rarity: 'common', art: 'sparks', dmg: 4, hits: 2,
    text: 'Deal 4 damage twice.', upgrade: { dmg: 5, text: 'Deal 5 damage twice.' } },
  cinder_arc: { name: 'Cinder Arc', cost: 1, type: 'attack', rarity: 'common', art: 'arc', dmg: 5, aoe: true,
    text: 'Deal 5 damage to ALL enemies.', upgrade: { dmg: 7, text: 'Deal 7 damage to ALL enemies.' } },
  brand: { name: 'Brand', cost: 1, type: 'attack', rarity: 'common', art: 'brand', dmg: 6, burn: 3,
    text: 'Deal 6 damage. Apply 3 Burn.', upgrade: { dmg: 8, burn: 4, text: 'Deal 8 damage. Apply 4 Burn.' } },
  heavy_swing: { name: 'Heavy Swing', cost: 2, type: 'attack', rarity: 'common', art: 'hammer', dmg: 15,
    text: 'Deal 15 damage.', upgrade: { dmg: 20, text: 'Deal 20 damage.' } },
  probing_cut: { name: 'Probing Cut', cost: 0, type: 'attack', rarity: 'common', art: 'dagger', dmg: 4, draw: 1,
    text: 'Deal 4 damage. Draw 1 card.', upgrade: { dmg: 6, text: 'Deal 6 damage. Draw 1 card.' } },
  // ---- common skills ----
  stone_skin: { name: 'Stone Skin', cost: 2, type: 'skill', rarity: 'common', art: 'stone', block: 13,
    text: 'Gain 13 Block.', upgrade: { block: 17, text: 'Gain 17 Block.' } },
  quick_breath: { name: 'Quick Breath', cost: 0, type: 'skill', rarity: 'common', art: 'wind', draw: 2, exhaust: true,
    text: 'Draw 2 cards. Exhaust.', upgrade: { draw: 3, text: 'Draw 3 cards. Exhaust.' } },
  smokescreen: { name: 'Smokescreen', cost: 1, type: 'skill', rarity: 'common', art: 'smoke', block: 5, weak: 2,
    text: 'Gain 5 Block. Apply 2 Weak.', upgrade: { block: 7, weak: 3, text: 'Gain 7 Block. Apply 3 Weak.' } },
  expose: { name: 'Expose', cost: 1, type: 'skill', rarity: 'common', art: 'eye', vuln: 2,
    text: 'Apply 2 Vulnerable.', upgrade: { vuln: 3, cost: 0, text: 'Apply 3 Vulnerable.' } },
  kindling: { name: 'Kindling', cost: 0, type: 'skill', rarity: 'common', art: 'kindling', energy: 1, exhaust: true,
    text: 'Gain 1 Energy. Exhaust.', upgrade: { energy: 2, text: 'Gain 2 Energy. Exhaust.' } },
  // ---- uncommon ----
  flare_up: { name: 'Flare Up', cost: 1, type: 'skill', rarity: 'uncommon', art: 'flare', strength: 2, exhaust: true,
    text: 'Gain 2 Strength. Exhaust.', upgrade: { strength: 3, text: 'Gain 3 Strength. Exhaust.' } },
  wildfire: { name: 'Wildfire', cost: 2, type: 'attack', rarity: 'uncommon', art: 'wildfire', dmg: 8, aoe: true, burn: 2,
    text: 'Deal 8 damage to ALL enemies. Apply 2 Burn.',
    upgrade: { dmg: 10, burn: 3, text: 'Deal 10 damage to ALL enemies. Apply 3 Burn.' } },
  riposte: { name: 'Riposte', cost: 1, type: 'attack', rarity: 'uncommon', art: 'riposte', dmg: 8, block: 6,
    text: 'Deal 8 damage. Gain 6 Block.', upgrade: { dmg: 11, block: 8, text: 'Deal 11 damage. Gain 8 Block.' } },
  blood_price: { name: 'Blood Price', cost: 0, type: 'skill', rarity: 'uncommon', art: 'blood', selfDmg: 3, energy: 2, draw: 1, exhaust: true,
    text: 'Lose 3 HP. Gain 2 Energy. Draw 1 card. Exhaust.',
    upgrade: { selfDmg: 2, draw: 2, text: 'Lose 2 HP. Gain 2 Energy. Draw 2 cards. Exhaust.' } },
  bulwark: { name: 'Bulwark', cost: 2, type: 'skill', rarity: 'uncommon', art: 'bulwark', block: 10, draw: 1,
    text: 'Gain 10 Block. Draw 1 card.', upgrade: { block: 14, text: 'Gain 14 Block. Draw 1 card.' } },
  searing_brand: { name: 'Searing Brand', cost: 1, type: 'attack', rarity: 'uncommon', art: 'sear', dmg: 5, vuln: 1, burn: 2,
    text: 'Deal 5 damage. Apply 1 Vuln and 2 Burn.',
    upgrade: { dmg: 7, vuln: 2, text: 'Deal 7 damage. Apply 2 Vuln and 2 Burn.' } },
  second_wind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', art: 'wind2', heal: 6, exhaust: true,
    text: 'Heal 6 HP. Exhaust.', upgrade: { heal: 9, text: 'Heal 9 HP. Exhaust.' } },
  // ---- powers ----
  ember_heart: { name: 'Ember Heart', cost: 1, type: 'power', rarity: 'uncommon', art: 'heart', power: 'ember_heart',
    text: 'At the start of your turn, gain 1 Strength.',
    upgrade: { cost: 0, text: 'At the start of your turn, gain 1 Strength.' } },
  iron_oath: { name: 'Iron Oath', cost: 2, type: 'power', rarity: 'uncommon', art: 'oath', power: 'iron_oath',
    text: 'At the start of your turn, gain 5 Block.',
    upgrade: { powerAmt: 7, text: 'At the start of your turn, gain 7 Block.' } },
  pyre_rite: { name: 'Pyre Rite', cost: 1, type: 'power', rarity: 'rare', art: 'pyre', power: 'pyre_rite',
    text: 'Whenever you apply Burn, apply 1 more.',
    upgrade: { cost: 0, text: 'Whenever you apply Burn, apply 1 more.' } },
  // ---- rare ----
  meteor_fall: { name: 'Meteor Fall', cost: 3, type: 'attack', rarity: 'rare', art: 'meteor', dmg: 22, aoe: true, exhaust: true,
    text: 'Deal 22 damage to ALL enemies. Exhaust.',
    upgrade: { dmg: 30, text: 'Deal 30 damage to ALL enemies. Exhaust.' } },
  phoenix_step: { name: 'Phoenix Step', cost: 1, type: 'skill', rarity: 'rare', art: 'phoenix', block: 8, draw: 2, energy: 1,
    text: 'Gain 8 Block. Draw 2. Gain 1 Energy.',
    upgrade: { block: 11, draw: 3, text: 'Gain 11 Block. Draw 3. Gain 1 Energy.' } },
  executioner: { name: "Executioner's Arc", cost: 2, type: 'attack', rarity: 'rare', art: 'axe', dmg: 12, execute: true,
    text: 'Deal 12 damage. Double vs enemies below half HP.',
    upgrade: { dmg: 16, text: 'Deal 16 damage. Double vs enemies below half HP.' } },
  cataclysm: { name: 'Cataclysm', cost: 2, type: 'attack', rarity: 'rare', art: 'cataclysm', dmg: 6, hits: 3,
    text: 'Deal 6 damage 3 times.', upgrade: { dmg: 8, text: 'Deal 8 damage 3 times.' } },
  // ---- curse from events ----
  cold_ash: { name: 'Cold Ash', cost: 99, type: 'curse', rarity: 'curse', art: 'ash',
    text: 'Unplayable. A weight in the pack.' },
};

export const REWARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter' && CARDS[id].rarity !== 'curse');

// Enemy moves: attack (dmg x hits), block, buff (gain Strength),
// hex (apply Weak/Vulnerable to the player), burnSelf is never used —
// enemies that want to hurt you over time apply `scorch` (Burn on you,
// ticking at your turn start).
export const ENEMIES = {
  cinder_imp: { name: 'Cinder Imp', kind: 'imp', hp: [24, 30], moves: [
    { kind: 'attack', dmg: 6, weight: 3, label: 'Scratch' },
    { kind: 'attack', dmg: 3, hits: 2, weight: 2, label: 'Flurry' },
    { kind: 'hex', weak: 1, weight: 1, label: 'Ash in the Eyes' },
  ] },
  hollow_sentry: { name: 'Hollow Sentry', kind: 'sentry', hp: [34, 42], moves: [
    { kind: 'attack', dmg: 9, weight: 3, label: 'Rusty Halberd' },
    { kind: 'block', amt: 9, weight: 2, label: 'Raise Shield' },
    { kind: 'buff', str: 2, weight: 1, label: 'Wind Up' },
  ] },
  ash_wolf: { name: 'Ash Wolf', kind: 'wolf', hp: [28, 34], moves: [
    { kind: 'attack', dmg: 7, weight: 3, label: 'Bite' },
    { kind: 'attack', dmg: 4, hits: 2, weight: 2, label: 'Savage' },
    { kind: 'buff', str: 1, weight: 1, label: 'Howl' },
  ] },
  ember_acolyte: { name: 'Ember Acolyte', kind: 'acolyte', hp: [30, 38], moves: [
    { kind: 'attack', dmg: 8, weight: 2, label: 'Cinder Bolt' },
    { kind: 'hex', scorch: 2, weight: 2, label: 'Scorch' },
    { kind: 'block', amt: 7, weight: 1, label: 'Ward' },
  ] },
  slag_golem: { name: 'Slag Golem', kind: 'golem', hp: [52, 62], moves: [
    { kind: 'attack', dmg: 12, weight: 3, label: 'Slag Fist' },
    { kind: 'block', amt: 12, weight: 2, label: 'Harden' },
    { kind: 'attack', dmg: 6, hits: 2, weight: 1, label: 'Twin Slam' },
  ] },
  pyre_witch: { name: 'Pyre Witch', kind: 'witch', hp: [44, 52], moves: [
    { kind: 'attack', dmg: 10, weight: 2, label: 'Flame Lash' },
    { kind: 'hex', vuln: 2, weight: 2, label: 'Mark of the Pyre' },
    { kind: 'buff', str: 2, weight: 1, label: 'Feed the Fire' },
  ] },
  furnace_knight: { name: 'Furnace Knight', kind: 'knight', hp: [68, 78], moves: [
    { kind: 'attack', dmg: 13, weight: 3, label: 'Molten Blade' },
    { kind: 'attack', dmg: 5, hits: 3, weight: 2, label: 'Ember Onslaught' },
    { kind: 'block', amt: 14, weight: 1, label: 'Furnace Guard' },
    { kind: 'buff', str: 2, weight: 1, label: 'Stoke' },
  ] },
  ashbound_king: { name: 'The Ashbound King', kind: 'king', hp: [128, 128], boss: true, moves: [
    { kind: 'attack', dmg: 14, weight: 3, label: 'Crownfall' },
    { kind: 'attack', dmg: 6, hits: 3, weight: 2, label: 'Ashen Decree' },
    { kind: 'hex', weak: 2, vuln: 1, weight: 1, label: 'Kneel' },
    { kind: 'buff', str: 2, weight: 1, label: 'The Throne Burns' },
    { kind: 'block', amt: 16, weight: 1, label: 'Wall of Cinders' },
  ] },
};

// Encounter tables by depth: early floors are gentle, elites hit hard.
export const ENCOUNTERS = {
  easy: [['cinder_imp'], ['ash_wolf'], ['cinder_imp', 'cinder_imp'], ['hollow_sentry']],
  mid: [['ash_wolf', 'cinder_imp'], ['ember_acolyte'], ['hollow_sentry', 'cinder_imp'], ['slag_golem'], ['ash_wolf', 'ash_wolf']],
  hard: [['pyre_witch'], ['slag_golem', 'ember_acolyte'], ['hollow_sentry', 'ember_acolyte'], ['ash_wolf', 'pyre_witch']],
  elite: [['furnace_knight'], ['pyre_witch', 'ash_wolf'], ['slag_golem', 'slag_golem']],
  boss: [['ashbound_king']],
};

export const RELICS = {
  lantern: { name: 'Wayfarer Lantern', art: 'lantern', text: 'Draw 1 extra card on the first turn of each combat.' },
  ember_charm: { name: 'Ember Charm', art: 'charm', text: 'Start each combat with 1 Strength.' },
  iron_plate: { name: 'Iron Plate', art: 'plate', text: 'Start each combat with 8 Block.' },
  phoenix_feather: { name: 'Phoenix Feather', art: 'feather', text: 'Heal 4 HP after each combat.' },
  bellows: { name: 'War Bellows', art: 'bellows', text: 'Gain 1 extra Energy on the first turn of each combat.' },
  coal_heart: { name: 'Coal Heart', art: 'coal', text: 'Your Burn deals 1 extra damage each tick.' },
  golden_idol: { name: 'Golden Idol', art: 'idol', text: 'Gain 50% more gold from combats.' },
  storm_coil: { name: 'Storm Coil', art: 'coil', text: 'Every 3rd attack you play deals 6 extra damage.' },
};

export const EVENTS = [
  { id: 'shrine', title: 'The Sunken Shrine', art: 'shrine',
    body: 'A shrine of black glass stands in a pool of still, warm water. Coins glint below the surface, and something older glints back.',
    choices: [
      { label: 'Offer 40 gold', hint: 'Heal 18 HP', need: { gold: 40 }, effect: { gold: -40, heal: 18 } },
      { label: 'Reach into the water', hint: 'Gain a relic, take Cold Ash', effect: { relic: true, curse: true } },
      { label: 'Walk away', hint: 'Nothing happens', effect: {} },
    ] },
  { id: 'forge', title: 'The Abandoned Forge', art: 'forge',
    body: 'The bellows still sigh on their own. One card could be reforged here — or the coals could simply warm you.',
    choices: [
      { label: 'Reforge a card', hint: 'Upgrade a random card', effect: { upgradeRandom: true } },
      { label: 'Rest by the coals', hint: 'Heal 10 HP', effect: { heal: 10 } },
      { label: 'Search the ash', hint: 'Gain 45 gold, lose 4 HP', effect: { gold: 45, selfDmg: 4 } },
    ] },
  { id: 'pilgrim', title: 'The Ash Pilgrim', art: 'pilgrim',
    body: 'A pilgrim with a lantern of green fire offers a trade, smiling with too many teeth. "Light for light, traveller."',
    choices: [
      { label: 'Trade 8 HP', hint: 'Gain a rare card', effect: { selfDmg: 8, rareCard: true } },
      { label: 'Buy a blessing', hint: 'Pay 60 gold, gain 6 max HP', need: { gold: 60 }, effect: { gold: -60, maxHp: 6, heal: 6 } },
      { label: 'Decline politely', hint: 'Nothing happens', effect: {} },
    ] },
  { id: 'library', title: 'The Burned Library', art: 'library',
    body: 'Shelves of cinder-books. One page survived intact, humming with a spell that wants to be read aloud.',
    choices: [
      { label: 'Read the page', hint: 'Add a random power card', effect: { powerCard: true } },
      { label: 'Take the gilded covers', hint: 'Gain 70 gold', effect: { gold: 70 } },
      { label: 'Burn the rest', hint: 'Remove a random starter card', effect: { removeStarter: true } },
    ] },
];

export const START_DECK = [
  'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike',
  'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard',
  'brand',
];

export const FLOORS = 9; // rows 0..8, row 8 is the boss
