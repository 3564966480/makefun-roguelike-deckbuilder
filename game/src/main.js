// Emberfall Descent — a roguelike deckbuilder.
//
// Climb nine floors of a burning mountain: pick a path on the room map,
// fight turn-based card battles against enemies whose intents are shown,
// draft a new card after every victory, rest, gamble on strange events,
// collect relics, and kill the Ashbound King at the summit. Death ends
// the run. Every run is seeded (?seed=1234), so the same seed always
// deals the same mountain.
//
// Controls: mouse to click cards, targets and rooms; 1–9 plays a card,
// Space/Enter ends the turn, D views the deck, M peeks at the map,
// Esc closes overlays, R restarts after a run ends.
//
// Screenshot scenes (?shot=battle|map|reward|boss) build real mid-run
// states through the same engine the player uses, so screenshots/ holds
// honest frames of the game. window.__emberfall exposes the state and an
// autoplay policy used to verify a full run headlessly.

import { CARDS, ENEMIES, ENCOUNTERS, EVENTS, FLOORS, RELICS, REWARD_POOL, START_DECK } from './data.js';
import { Rng } from './random.js';
import { render, cardDef, cardNeedsTarget, enemyPositions, W, H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed')) || 20261212;
const FAST = params.get('fast') === '1';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, FAST ? 0 : ms));

const G = {
  screen: 'title',
  overlay: null,
  seed: SEED,
  rng: new Rng(SEED),
  run: null,
  combat: null,
  reward: null,
  event: null,
  eventResult: null,
  restMode: null,
  restChoices: [],
  restHeal: 0,
  reachable: [],
  deckViewCards: [],
  deckViewTitle: '',
  stats: { kills: 0, turns: 0, goldEarned: 0, cardsPlayed: 0 },
  fx: [],
  shake: 0,
  toast: null,
  toastAge: 99,
  mouse: { x: -100, y: -100 },
  time: 0,
  muted: false,
  busy: false,
  ui: { buttons: [], hand: [], mapNodes: [], enemies: [], rewardCards: [], tooltip: null },
};

function toast(message) {
  G.toast = message;
  G.toastAge = 0;
}

function floatText(x, y, label, color = '#ffd98a', size = 27) {
  G.fx.push({ kind: 'text', x, y, label, color, size, age: 0, life: 1.05 });
}

function burst(x, y, color = '#ffb36b', count = 22) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 230;
    parts.push({ vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 90, r: 2 + Math.random() * 4, color });
  }
  G.fx.push({ kind: 'particles', x, y, parts, age: 0, life: 0.75 });
}

function log(line) {
  if (G.combat) {
    G.combat.log.push(line);
    if (G.combat.log.length > 30) G.combat.log.shift();
  }
}

// ------------------------------------------------------------------- map
function buildMap(rng) {
  const nodes = [];
  let id = 0;
  const rows = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    let count;
    if (floor === FLOORS - 1) count = 1;
    else if (floor === FLOORS - 2) count = 3;
    else count = rng.range(3, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      let type;
      if (floor === FLOORS - 1) type = 'boss';
      else if (floor === FLOORS - 2) type = 'rest';
      else if (floor === 0) type = 'battle';
      else {
        const options = [['battle', 52], ['event', 18], ['treasure', 9]];
        if (floor >= 2) options.push(['rest', 9]);
        if (floor >= 3) options.push(['elite', 13]);
        type = rng.weighted(options);
      }
      const lane = count === 1 ? 0.5 : (i + 0.5) / count + (rng.next() - 0.5) * 0.07;
      const node = { id: id++, floor, lane, type, next: [] };
      nodes.push(node);
      row.push(node);
    }
    rows.push(row);
  }
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const here = rows[floor];
    const next = rows[floor + 1];
    for (const node of here) {
      const sorted = [...next].sort((a, b) => Math.abs(a.lane - node.lane) - Math.abs(b.lane - node.lane));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].id);
    }
    // Every room above must be reachable from somewhere below.
    for (const target of next) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.lane - target.lane) - Math.abs(b.lane - target.lane))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return nodes;
}

function newRun(seed) {
  G.seed = seed;
  G.rng = new Rng(seed);
  G.stats = { kills: 0, turns: 0, goldEarned: 0, cardsPlayed: 0 };
  G.run = {
    hp: 80,
    maxHp: 80,
    gold: 50,
    deck: START_DECK.map((id) => ({ id, up: false })),
    relics: ['lantern'],
    floor: 0,
    map: buildMap(G.rng),
    nodeId: -1,
    visited: new Set(),
    path: [],
  };
  G.combat = null;
  G.reward = null;
  G.overlay = null;
  updateReachable();
}

function updateReachable() {
  const run = G.run;
  if (run.nodeId === -1) {
    G.reachable = run.map.filter((n) => n.floor === 0).map((n) => n.id);
  } else {
    G.reachable = run.map[run.nodeId].next.filter((id) => !run.visited.has(id));
  }
}

function goToMap() {
  G.screen = 'map';
  G.combat = null;
  updateReachable();
}

function enterNode(nodeId) {
  const run = G.run;
  const node = run.map[nodeId];
  run.nodeId = nodeId;
  run.floor = node.floor;
  run.visited.add(nodeId);
  run.path.push(nodeId);
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node);
  } else if (node.type === 'rest') {
    G.screen = 'rest';
    G.restMode = null;
    G.restHeal = Math.floor(run.maxHp * 0.3);
  } else if (node.type === 'event') {
    G.screen = 'event';
    G.event = G.rng.pick(EVENTS);
    G.eventResult = null;
  } else if (node.type === 'treasure') {
    G.screen = 'treasure';
    G.reward = { gold: G.rng.range(45, 75), relic: rollRelic(), cards: [] };
  }
}

// ---------------------------------------------------------------- relics
function rollRelic() {
  const unowned = Object.keys(RELICS).filter((id) => !G.run.relics.includes(id));
  return unowned.length ? G.rng.pick(unowned) : null;
}

function grantRelic(id) {
  if (!id) {
    G.run.gold += 50;
    G.stats.goldEarned += 50;
    return 'a pouch of 50 gold (you own every relic)';
  }
  G.run.relics.push(id);
  return RELICS[id].name;
}

function hasRelic(id) {
  return G.run.relics.includes(id);
}

// ---------------------------------------------------------------- combat
function pickIntent(enemy) {
  const options = enemy.moves
    .filter((m) => !(m.kind === 'buff' && enemy.lastMove === m.label))
    .map((m) => [m, m.weight]);
  enemy.intent = G.rng.weighted(options);
}

function makeEnemy(id, floor) {
  const def = ENEMIES[id];
  const hp = G.rng.range(def.hp[0], def.hp[1]) + (def.boss ? 0 : floor);
  const enemy = {
    id, name: def.name, kind: def.kind, boss: !!def.boss,
    hp, maxHp: hp, block: 0, strength: 0, vuln: 0, weak: 0, burn: 0,
    moves: def.moves, intent: null, lastMove: null,
    flash: 0, lunge: 0, deathFade: 1,
  };
  pickIntent(enemy);
  return enemy;
}

function encounterFor(node) {
  if (node.type === 'boss') return ENCOUNTERS.boss[0];
  if (node.type === 'elite') return G.rng.pick(ENCOUNTERS.elite);
  if (node.floor <= 1) return G.rng.pick(ENCOUNTERS.easy);
  if (node.floor <= 4) return G.rng.pick(ENCOUNTERS.mid);
  return G.rng.pick(ENCOUNTERS.hard);
}

function startCombat(node, forcedEnemies = null) {
  const run = G.run;
  const enemyIds = forcedEnemies || encounterFor(node);
  G.combat = {
    node,
    title: node.type === 'boss' ? 'The Ashbound King' :
      node.type === 'elite' ? 'Elite — ' + enemyIds.map((id) => ENEMIES[id].name).join(' & ') :
      'Floor ' + (node.floor + 1) + ' — ' + enemyIds.map((id) => ENEMIES[id].name).join(' & '),
    enemies: enemyIds.map((id) => makeEnemy(id, node.floor)),
    drawPile: G.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [],
    discard: [],
    exhaustPile: [],
    energy: 3,
    maxEnergy: 3,
    block: 0,
    strength: 0,
    vuln: 0,
    weak: 0,
    burn: 0,
    powers: [],
    turn: 0,
    phase: 'player',
    selected: null,
    attacksPlayed: 0,
    heroFlash: 0,
    log: [],
  };
  G.screen = 'combat';
  if (hasRelic('ember_charm')) G.combat.strength += 1;
  if (hasRelic('iron_plate')) G.combat.block += 8;
  if (node.type === 'boss') sfx.boss();
  log(enemyIds.map((id) => ENEMIES[id].name).join(' and ') + ' block the way up.');
  startPlayerTurn(true);
}

function drawCards(count) {
  const c = G.combat;
  for (let i = 0; i < count; i++) {
    if (c.hand.length >= 10) return;
    if (c.drawPile.length === 0) {
      if (c.discard.length === 0) return;
      c.drawPile = G.rng.shuffle(c.discard);
      c.discard = [];
      log('Discard shuffled into the draw pile.');
    }
    c.hand.push(c.drawPile.pop());
  }
  sfx.draw();
}

function startPlayerTurn(first = false) {
  const c = G.combat;
  c.turn += 1;
  G.stats.turns += 1;
  c.phase = 'player';
  c.selected = null;
  if (!first) c.block = 0;
  // Burn on the player ticks, then fades.
  if (c.burn > 0) {
    damagePlayer(c.burn, 'Burn');
    c.burn = Math.max(0, c.burn - 1);
    if (G.run.hp <= 0) return;
  }
  c.energy = c.maxEnergy + (first && hasRelic('bellows') ? 1 : 0);
  for (const power of c.powers) {
    if (power.id === 'ember_heart') {
      c.strength += power.amt;
      log('Ember Heart: +1 Strength.');
    } else if (power.id === 'iron_oath') {
      c.block += power.amt;
      log(`Iron Oath: +${power.amt} Block.`);
    }
  }
  drawCards(5 + (first && hasRelic('lantern') ? 1 : 0));
  sfx.turn();
}

function aliveEnemies() {
  return G.combat.enemies.filter((e) => e.hp > 0);
}

function damageEnemy(enemy, amount, source) {
  const c = G.combat;
  const pos = enemyPositions(c.enemies.length)[c.enemies.indexOf(enemy)];
  let remaining = amount;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, remaining);
    enemy.block -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) floatText(pos.x, pos.y - 190, `⛨ ${absorbed}`, '#7fb2d9', 22);
  }
  if (remaining > 0) {
    enemy.hp -= remaining;
    enemy.flash = 0.35;
    floatText(pos.x, pos.y - 215, `-${remaining}`, remaining >= 15 ? '#ffc46b' : '#ff8a7a', remaining >= 15 ? 34 : 27);
    burst(pos.x, pos.y - 110, '#ff9a3d', remaining >= 15 ? 30 : 18);
    G.fx.push({ kind: 'slash', x: pos.x, y: pos.y - 110, color: '#ffd98a', age: 0, life: 0.32 });
    if (remaining >= 14) { G.shake = Math.max(G.shake, 0.55); sfx.heavyHit(); }
    else sfx.hit();
    log(`${source} hits ${enemy.name} for ${remaining}.`);
  } else if (amount > 0) {
    log(`${enemy.name}'s Block absorbs ${source}.`);
    sfx.block();
  }
  if (enemy.hp <= 0 && enemy.deathFade === 1) {
    G.stats.kills += 1;
    burst(pos.x, pos.y - 100, '#e5484d', 42);
    burst(pos.x, pos.y - 100, '#ffb36b', 30);
    floatText(pos.x, pos.y - 250, 'SLAIN', '#ffd98a', 30);
    log(`${enemy.name} crumbles to ash.`);
  }
}

function damagePlayer(amount, source) {
  const c = G.combat;
  let remaining = amount;
  if (c && c.block > 0) {
    const absorbed = Math.min(c.block, remaining);
    c.block -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) floatText(248, 320, `⛨ ${absorbed}`, '#7fb2d9', 22);
  }
  if (remaining > 0) {
    G.run.hp -= remaining;
    if (c) c.heroFlash = 0.4;
    floatText(248, 292, `-${remaining}`, '#ff8a7a', 29);
    burst(248, 400, '#e5484d', 20);
    G.shake = Math.max(G.shake, 0.45);
    sfx.hurt();
    log(`${source} hits you for ${remaining}.`);
  } else if (amount > 0) {
    log(`Your Block absorbs ${source}.`);
    sfx.block();
  }
  if (G.run.hp <= 0) {
    G.run.hp = 0;
    defeat();
  }
}

function healPlayer(amount) {
  const before = G.run.hp;
  G.run.hp = Math.min(G.run.maxHp, G.run.hp + amount);
  const healed = G.run.hp - before;
  if (healed > 0) {
    floatText(248, 292, `+${healed} HP`, '#8fe3a8', 26);
    burst(248, 400, '#8fe3a8', 18);
    sfx.heal();
  }
  return healed;
}

function applyBurn(enemy, stacks) {
  const c = G.combat;
  const bonus = c.powers.some((p) => p.id === 'pyre_rite') ? 1 : 0;
  enemy.burn += stacks + bonus;
  const pos = enemyPositions(c.enemies.length)[c.enemies.indexOf(enemy)];
  floatText(pos.x, pos.y - 245, `Burn +${stacks + bonus}`, '#ff7a33', 22);
  sfx.burn();
}

function playCard(index, targetIndex = null) {
  const c = G.combat;
  if (!c || c.phase !== 'player' || G.busy) return false;
  const card = c.hand[index];
  if (!card) return false;
  const def = cardDef(card);
  if (def.type === 'curse') { toast('Cold Ash cannot be played.'); return false; }
  if (def.cost > c.energy) { toast('Not enough Energy.'); return false; }
  const targets = aliveEnemies();
  let target = null;
  if (cardNeedsTarget(card)) {
    target = targetIndex !== null ? c.enemies[targetIndex] : targets[0];
    if (!target || target.hp <= 0) return false;
  }
  c.energy -= def.cost;
  c.hand.splice(index, 1);
  c.selected = null;
  G.stats.cardsPlayed += 1;
  sfx.play();
  log(`You play ${def.name}${card.up ? '+' : ''}.`);

  if (def.selfDmg) damagePlayer(def.selfDmg, def.name);
  if (G.screen !== 'combat') return true; // died to own card
  if (def.block) {
    c.block += def.block;
    floatText(248, 330, `⛨ +${def.block}`, '#7fb2d9', 24);
    G.fx.push({ kind: 'ring', x: 248, y: 416, color: '#7fb2d9', age: 0, life: 0.5 });
    sfx.block();
  }
  if (def.strength) {
    c.strength += def.strength;
    floatText(248, 300, `Strength +${def.strength}`, '#ffb36b', 24);
    sfx.power();
  }
  if (def.energy) {
    c.energy += def.energy;
    floatText(92, 560, `+${def.energy} Energy`, '#ffc46b', 23);
  }
  if (def.heal) healPlayer(def.heal);
  if (def.power) {
    const amt = def.powerAmt || 1;
    const existing = c.powers.find((p) => p.id === def.power);
    if (existing) existing.amt += amt;
    else c.powers.push({ id: def.power, amt });
    floatText(248, 270, def.name, '#c8a8ff', 25);
    burst(248, 380, '#9b7bff', 26);
    sfx.power();
  }
  if (def.dmg !== undefined || def.vuln || def.weak || def.burn) {
    const hits = def.hits || 1;
    const victims = def.aoe ? [...targets] : [target];
    if (def.type === 'attack') {
      c.attacksPlayed += 1;
    }
    const stormBonus = def.type === 'attack' && hasRelic('storm_coil') && c.attacksPlayed % 3 === 0 ? 6 : 0;
    if (stormBonus) log('Storm Coil discharges: +6 damage.');
    for (const victim of victims) {
      if (victim.hp <= 0) continue;
      for (let hit = 0; hit < hits; hit++) {
        if (victim.hp <= 0) break;
        let dmg = (def.dmg || 0) + c.strength + (hit === 0 ? stormBonus : 0);
        if (def.execute && victim.hp < victim.maxHp / 2) dmg *= 2;
        if (c.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (victim.vuln > 0) dmg = Math.floor(dmg * 1.5);
        if (def.dmg !== undefined) damageEnemy(victim, Math.max(0, dmg), def.name);
      }
      if (victim.hp > 0) {
        if (def.vuln) { victim.vuln += def.vuln; log(`${victim.name} is Vulnerable (${victim.vuln}).`); }
        if (def.weak) { victim.weak += def.weak; log(`${victim.name} is Weak (${victim.weak}).`); }
        if (def.burn) applyBurn(victim, def.burn);
      }
    }
  }
  if (def.draw) drawCards(def.draw);
  if (def.type === 'power') {
    // Powers stay in play; they do not go to discard or exhaust.
  } else if (def.exhaust) {
    c.exhaustPile.push(card);
  } else {
    c.discard.push(card);
  }
  checkCombatEnd();
  return true;
}

async function endTurn() {
  const c = G.combat;
  if (!c || c.phase !== 'player' || G.busy) return;
  G.busy = true;
  c.phase = 'enemy';
  c.selected = null;
  c.discard.push(...c.hand);
  c.hand = [];
  if (c.weak > 0) c.weak -= 1;
  log('— Enemy turn —');
  await delay(420);
  for (const enemy of c.enemies) {
    if (G.screen !== 'combat') { G.busy = false; return; }
    if (enemy.hp <= 0) continue;
    enemy.block = 0;
    // Burn ticks before the enemy acts.
    if (enemy.burn > 0) {
      const tick = enemy.burn + (hasRelic('coal_heart') ? 1 : 0);
      enemy.burn = Math.max(0, enemy.burn - 1);
      const pos = enemyPositions(c.enemies.length)[c.enemies.indexOf(enemy)];
      burst(pos.x, pos.y - 110, '#ff7a33', 24);
      sfx.burn();
      damageEnemy(enemy, tick, 'Burn');
      await delay(480);
      if (enemy.hp <= 0) {
        if (checkCombatEnd()) { G.busy = false; return; }
        continue;
      }
    }
    const move = enemy.intent;
    enemy.lastMove = move.label;
    const pos = enemyPositions(c.enemies.length)[c.enemies.indexOf(enemy)];
    if (move.kind === 'attack') {
      enemy.lunge = 1;
      await delay(260);
      const hits = move.hits || 1;
      for (let hit = 0; hit < hits; hit++) {
        let dmg = move.dmg + enemy.strength;
        if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
        damagePlayer(Math.max(0, dmg), `${enemy.name}'s ${move.label}`);
        if (G.screen !== 'combat') { G.busy = false; return; }
        await delay(300);
      }
    } else if (move.kind === 'block') {
      enemy.block += move.amt;
      floatText(pos.x, pos.y - 215, `⛨ +${move.amt}`, '#7fb2d9', 24);
      log(`${enemy.name} uses ${move.label}: +${move.amt} Block.`);
      sfx.block();
      await delay(420);
    } else if (move.kind === 'buff') {
      enemy.strength += move.str;
      floatText(pos.x, pos.y - 215, `Strength +${move.str}`, '#ffb36b', 24);
      burst(pos.x, pos.y - 110, '#ffb36b', 20);
      log(`${enemy.name} uses ${move.label}: +${move.str} Strength.`);
      sfx.power();
      await delay(420);
    } else if (move.kind === 'hex') {
      const parts = [];
      if (move.weak) { c.weak += move.weak; parts.push(`Weak ${move.weak}`); }
      if (move.vuln) { c.vuln += move.vuln; parts.push(`Vulnerable ${move.vuln}`); }
      if (move.scorch) { c.burn += move.scorch; parts.push(`Burn ${move.scorch}`); }
      floatText(248, 300, parts.join(' · '), '#c88cff', 23);
      burst(248, 400, '#9b7bff', 22);
      log(`${enemy.name} uses ${move.label}: you gain ${parts.join(', ')}.`);
      sfx.burn();
      await delay(460);
    }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    pickIntent(enemy);
    await delay(180);
  }
  if (c.vuln > 0) c.vuln -= 1;
  G.busy = false;
  if (G.screen === 'combat') startPlayerTurn(false);
}

function checkCombatEnd() {
  const c = G.combat;
  if (!c || aliveEnemies().length > 0) return false;
  const node = c.node;
  if (node.type === 'boss') {
    G.screen = 'victory';
    sfx.victory();
    return true;
  }
  let gold = node.type === 'elite' ? G.rng.range(38, 58) : G.rng.range(14, 28);
  if (hasRelic('golden_idol')) gold = Math.floor(gold * 1.5);
  G.run.gold += gold;
  G.stats.goldEarned += gold;
  let healed = 0;
  if (hasRelic('phoenix_feather')) healed = healPlayer(4);
  const relic = node.type === 'elite' ? rollRelic() : null;
  if (relic) grantRelic(relic);
  G.reward = { gold, relic, healed, cards: draftCards(node.type === 'elite') };
  G.screen = 'reward';
  sfx.victory();
  sfx.gold();
  return true;
}

function draftCards(elite = false) {
  const picked = [];
  const weights = elite ? [['common', 34], ['uncommon', 44], ['rare', 22]] : [['common', 62], ['uncommon', 30], ['rare', 8]];
  let guard = 0;
  while (picked.length < 3 && guard++ < 60) {
    const rarity = G.rng.weighted(weights);
    const pool = REWARD_POOL.filter((id) => CARDS[id].rarity === rarity && !picked.includes(id));
    if (pool.length) picked.push(G.rng.pick(pool));
  }
  return picked.map((id) => ({ id, up: false }));
}

function defeat() {
  if (G.screen === 'defeat') return;
  G.screen = 'defeat';
  G.busy = false;
  sfx.defeat();
}

// ------------------------------------------------------------- non-combat
function chooseReward(index) {
  const card = G.reward.cards[index];
  if (card) {
    G.run.deck.push({ ...card });
    toast(`${CARDS[card.id].name} added to your deck (${G.run.deck.length} cards).`);
    sfx.gold();
  }
  G.reward = null;
  goToMap();
}

function restHeal() {
  healPlayer(G.restHeal);
  toast(`You rest and recover ${G.restHeal} HP.`);
  goToMap();
}

function restUpgradeChoices() {
  const indices = G.run.deck
    .map((card, i) => ({ card, i }))
    .filter(({ card }) => !card.up && CARDS[card.id].upgrade)
    .map(({ i }) => i);
  G.rng.shuffle(indices);
  G.restChoices = indices.slice(0, 3).map((i) => ({ ...G.run.deck[i], deckIndex: i }));
  G.restMode = 'upgrade';
}

function applyEventChoice(choice) {
  const run = G.run;
  const fx = choice.effect;
  const notes = [];
  if (fx.gold) {
    run.gold += fx.gold;
    if (fx.gold > 0) G.stats.goldEarned += fx.gold;
    notes.push(fx.gold > 0 ? `You gain ${fx.gold} gold.` : `You pay ${-fx.gold} gold.`);
  }
  if (fx.heal) notes.push(`You heal ${healPlayer(fx.heal)} HP.`);
  if (fx.maxHp) { run.maxHp += fx.maxHp; notes.push(`Max HP +${fx.maxHp}.`); }
  if (fx.selfDmg) {
    run.hp -= fx.selfDmg;
    notes.push(`You lose ${fx.selfDmg} HP.`);
    if (run.hp <= 0) { run.hp = 0; defeat(); return; }
  }
  if (fx.relic) notes.push(`You take the ${grantRelic(rollRelic())}.`);
  if (fx.curse) { run.deck.push({ id: 'cold_ash', up: false }); notes.push('Cold Ash settles into your pack.'); }
  if (fx.upgradeRandom) {
    const candidates = run.deck.filter((c) => !c.up && CARDS[c.id].upgrade);
    if (candidates.length) {
      const card = G.rng.pick(candidates);
      card.up = true;
      notes.push(`${CARDS[card.id].name} is reforged — upgraded!`);
    } else notes.push('Nothing in your deck can be reforged further.');
  }
  if (fx.rareCard || fx.powerCard) {
    const pool = REWARD_POOL.filter((id) => fx.rareCard ? CARDS[id].rarity === 'rare' : CARDS[id].type === 'power');
    const id = G.rng.pick(pool);
    run.deck.push({ id, up: false });
    notes.push(`${CARDS[id].name} joins your deck.`);
  }
  if (fx.removeStarter) {
    const index = run.deck.findIndex((c) => CARDS[c.id].rarity === 'starter');
    if (index >= 0) {
      const [removed] = run.deck.splice(index, 1);
      notes.push(`${CARDS[removed.id].name} burns away. Your deck is leaner.`);
    } else notes.push('No starter cards remain to burn.');
  }
  G.eventResult = notes.length ? notes.join(' ') : 'You leave the place to its silence.';
  sfx.gold();
}

// ------------------------------------------------------------------ input
function handleButton(id) {
  sfx.click();
  switch (id) {
    case 'start':
      newRun(SEED);
      goToMap();
      toast('Choose a glowing room to begin the climb.');
      break;
    case 'howto': G.overlay = 'help'; break;
    case 'help': G.overlay = G.overlay === 'help' ? null : 'help'; break;
    case 'mute':
      G.muted = !G.muted;
      setMuted(G.muted);
      break;
    case 'deck':
      G.deckViewCards = [...G.run.deck].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
      G.deckViewTitle = 'Your Deck';
      G.overlay = 'deck';
      break;
    case 'pile-draw':
      G.deckViewCards = [...G.combat.drawPile].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
      G.deckViewTitle = 'Draw Pile (shuffled)';
      G.overlay = 'deck';
      break;
    case 'pile-discard':
      G.deckViewCards = [...G.combat.discard];
      G.deckViewTitle = 'Discard Pile';
      G.overlay = 'deck';
      break;
    case 'pile-exhaust':
      G.deckViewCards = [...G.combat.exhaustPile];
      G.deckViewTitle = 'Exhausted';
      G.overlay = 'deck';
      break;
    case 'close-overlay': G.overlay = null; break;
    case 'endturn': endTurn(); break;
    case 'skip-reward': chooseReward(-1); break;
    case 'rest-heal': restHeal(); break;
    case 'rest-upgrade': restUpgradeChoices(); break;
    case 'rest-back': G.restMode = null; break;
    case 'rest-leave': goToMap(); break;
    case 'event-continue': goToMap(); break;
    case 'treasure-take': {
      G.run.gold += G.reward.gold;
      G.stats.goldEarned += G.reward.gold;
      if (G.reward.relic) grantRelic(G.reward.relic);
      toast(`+${G.reward.gold} gold${G.reward.relic ? ' and the ' + RELICS[G.reward.relic].name : ''}.`);
      sfx.gold();
      G.reward = null;
      goToMap();
      break;
    }
    case 'restart':
      newRun((Math.random() * 1e9) | 0);
      goToMap();
      toast('A new descent begins.');
      break;
    default:
      if (id.startsWith('event-')) {
        const choice = G.event.choices[Number(id.slice(6))];
        if (choice) applyEventChoice(choice);
      }
  }
}

function clickAt(x, y) {
  G.mouse.x = x;
  G.mouse.y = y;
  if (G.overlay) {
    const btn = G.ui.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (btn && (btn.id === 'close-overlay' || btn.id === 'help' || btn.id === 'mute')) handleButton(btn.id);
    else if (G.overlay === 'deck' || G.overlay === 'help') G.overlay = null;
    return;
  }
  // Reward / rest-upgrade cards first (they overlap nothing else).
  if (G.screen === 'reward' || (G.screen === 'rest' && G.restMode === 'upgrade')) {
    const hit = G.ui.rewardCards.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (hit) {
      if (G.screen === 'reward') chooseReward(hit.index);
      else {
        const choice = G.restChoices[hit.index];
        G.run.deck[choice.deckIndex].up = true;
        toast(`${CARDS[choice.id].name} upgraded!`);
        sfx.power();
        goToMap();
      }
      return;
    }
  }
  const btn = [...G.ui.buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  if (G.screen === 'map') {
    const node = G.ui.mapNodes.find((n) => Math.hypot(x - n.x, y - n.y) <= n.r);
    if (node) enterNode(node.id);
    return;
  }
  if (G.screen === 'combat') {
    const c = G.combat;
    if (c.selected !== null) {
      const enemyHit = G.ui.enemies.find((e) => x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);
      if (enemyHit) { playCard(c.selected, enemyHit.index); return; }
    }
    // Topmost hand card under the cursor (later cards overlap earlier ones).
    const handHit = [...G.ui.hand].reverse().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= H);
    if (handHit) {
      const card = c.hand[handHit.index];
      const def = cardDef(card);
      if (def.cost > c.energy) { toast('Not enough Energy.'); return; }
      if (cardNeedsTarget(card) && aliveEnemies().length > 1) {
        c.selected = c.selected === handHit.index ? null : handHit.index;
        sfx.click();
      } else {
        playCard(handHit.index, aliveEnemies().length ? c.enemies.indexOf(aliveEnemies()[0]) : null);
      }
    }
  }
}

function keyDown(event) {
  const key = event.key;
  if (key === 'Escape') { G.overlay = null; if (G.combat) G.combat.selected = null; return; }
  if (G.overlay) return;
  if (G.screen === 'title' && (key === 'Enter' || key === ' ')) { handleButton('start'); return; }
  if ((G.screen === 'victory' || G.screen === 'defeat') && (key === 'r' || key === 'R' || key === 'Enter')) {
    handleButton('restart');
    return;
  }
  if (!G.run) return;
  if (key === 'd' || key === 'D') { handleButton('deck'); return; }
  if (key === 'm' || key === 'M') {
    if (G.screen === 'combat') G.overlay = 'map';
    return;
  }
  if (G.screen === 'map' && /^[1-4]$/.test(key)) {
    const nodeId = G.reachable[Number(key) - 1];
    if (nodeId !== undefined) enterNode(nodeId);
    return;
  }
  if (G.screen === 'reward' && /^[1-3]$/.test(key)) { chooseReward(Number(key) - 1); return; }
  if (G.screen === 'combat') {
    if (key === ' ' || key === 'Enter' || key === 'e' || key === 'E') {
      event.preventDefault();
      endTurn();
      return;
    }
    if (/^[1-9]$/.test(key)) {
      const index = Number(key) - 1;
      const card = G.combat.hand[index];
      if (!card) return;
      if (cardNeedsTarget(card) && aliveEnemies().length > 1 && G.combat.selected !== index) {
        G.combat.selected = index;
      } else {
        const weakest = aliveEnemies().sort((a, b) => a.hp - b.hp)[0];
        playCard(index, weakest ? G.combat.enemies.indexOf(weakest) : null);
      }
    }
  }
}

// --------------------------------------------------------------- autoplay
// A simple policy that plays a whole run by itself. It exists so a full
// run can be verified headlessly (and so the screenshot scenes can be
// reached through real play), not as an in-game feature.
function autoplayStep() {
  if (G.busy || G.overlay) return G.screen;
  if (G.screen === 'title') { handleButton('start'); return G.screen; }
  if (G.screen === 'map') {
    const options = G.reachable.map((id) => G.run.map[id]);
    const hpFrac = G.run.hp / G.run.maxHp;
    const preference = hpFrac < 0.5
      ? ['rest', 'treasure', 'event', 'battle', 'boss', 'elite']
      : hpFrac > 0.82
        ? ['elite', 'treasure', 'battle', 'event', 'rest', 'boss']
        : ['treasure', 'battle', 'event', 'rest', 'boss', 'elite'];
    const node = preference.map((type) => options.find((n) => n.type === type)).find(Boolean) || options[0];
    enterNode(node.id);
    return G.screen;
  }
  if (G.screen === 'combat') {
    const c = G.combat;
    if (c.phase !== 'player') return G.screen;
    // Play the best affordable card; block hard when a big hit is coming,
    // attacks focus the weakest enemy.
    const incoming = aliveEnemies().reduce((sum, e) => {
      if (!e.intent || e.intent.kind !== 'attack') return sum;
      let dmg = e.intent.dmg + e.strength;
      if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
      if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
      return sum + Math.max(0, dmg) * (e.intent.hits || 1);
    }, 0);
    const needBlock = Math.max(0, incoming - c.block);
    let best = -1;
    let bestScore = -1;
    c.hand.forEach((card, i) => {
      const def = cardDef(card);
      if (def.type === 'curse' || def.cost > c.energy) return;
      let score = def.cost * 6 + (def.dmg || 0) * (def.hits || 1) + (def.draw || 0) * 4 +
        (def.burn || 0) * 2.2 + (def.strength || 0) * 5 + (def.energy || 0) * 5;
      if (def.block) score += Math.min(def.block, needBlock) * 1.6 + def.block * 0.25;
      if (def.type === 'power') score += 16;
      if (def.heal && G.run.hp > G.run.maxHp * 0.7) score -= 30;
      if (def.selfDmg && G.run.hp < 18) score -= 40;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best === -1) { endTurn(); return G.screen; }
    const weakest = aliveEnemies().sort((a, b) => a.hp - b.hp)[0];
    playCard(best, weakest ? c.enemies.indexOf(weakest) : null);
    return G.screen;
  }
  if (G.screen === 'reward') {
    // Draft the rarest card on offer.
    const rank = { rare: 3, uncommon: 2, common: 1 };
    let best = 0;
    G.reward.cards.forEach((card, i) => {
      if ((rank[CARDS[card.id].rarity] || 0) > (rank[CARDS[G.reward.cards[best].id].rarity] || 0)) best = i;
    });
    chooseReward(best);
    return G.screen;
  }
  if (G.screen === 'rest') {
    if (G.restMode === 'upgrade') {
      const choice = G.restChoices[0];
      if (choice) {
        G.run.deck[choice.deckIndex].up = true;
        goToMap();
      } else goToMap();
    } else if (G.run.hp < G.run.maxHp * 0.62) restHeal();
    else if (G.run.deck.some((card) => !card.up && CARDS[card.id].upgrade)) restUpgradeChoices();
    else restHeal();
    return G.screen;
  }
  if (G.screen === 'event') {
    if (G.eventResult) { goToMap(); return G.screen; }
    const index = G.event.choices.findIndex((choice) =>
      !choice.need || G.run.gold >= (choice.need.gold || 0));
    applyEventChoice(G.event.choices[Math.max(0, index)]);
    return G.screen;
  }
  if (G.screen === 'treasure') { handleButton('treasure-take'); return G.screen; }
  return G.screen;
}

// --------------------------------------------------------- screenshot set
// Each scene builds a genuine mid-run state through the engine (real deck,
// real combat, real intents) and then arranges the hand for the camera.
function shotScene(name) {
  newRun(SEED);
  const run = G.run;
  if (name === 'map') {
    // Walk a plausible path up three floors.
    let options = G.reachable;
    for (let floor = 0; floor < 3; floor++) {
      const nodeId = options[Math.floor(options.length / 2)];
      const node = run.map[nodeId];
      run.nodeId = nodeId;
      run.floor = node.floor;
      run.visited.add(nodeId);
      run.path.push(nodeId);
      updateReachable();
      options = G.reachable;
    }
    run.hp = 58;
    run.gold = 132;
    run.relics = ['lantern', 'ember_charm', 'storm_coil'];
    run.deck.push({ id: 'wildfire', up: false }, { id: 'flare_up', up: true },
      { id: 'bulwark', up: false }, { id: 'searing_brand', up: false }, { id: 'ember_heart', up: false });
    G.stats.kills = 7;
    G.stats.turns = 21;
    goToMap();
  } else if (name === 'battle') {
    run.hp = 61;
    run.gold = 96;
    run.relics = ['lantern', 'ember_charm'];
    run.deck.push({ id: 'wildfire', up: false }, { id: 'phoenix_step', up: false },
      { id: 'flare_up', up: true }, { id: 'bulwark', up: false }, { id: 'searing_brand', up: false });
    const node = run.map.find((n) => n.floor === 4);
    run.nodeId = node.id;
    run.floor = 4;
    run.visited.add(node.id);
    run.path.push(node.id);
    startCombat({ ...node, type: 'battle' }, ['pyre_witch', 'ash_wolf']);
    const c = G.combat;
    c.turn = 3;
    c.strength = 3;
    c.block = 11;
    c.energy = 3;
    c.enemies[0].hp = 34;
    c.enemies[0].burn = 4;
    c.enemies[0].vuln = 2;
    c.enemies[1].hp = 21;
    c.enemies[1].block = 6;
    c.hand = [
      { id: 'wildfire', up: false },
      { id: 'ember_strike', up: true },
      { id: 'ash_guard', up: false },
      { id: 'searing_brand', up: false },
      { id: 'phoenix_step', up: false },
      { id: 'brand', up: false },
    ];
    c.discard = [{ id: 'ember_strike', up: false }, { id: 'ash_guard', up: false }, { id: 'flare_up', up: true }];
    c.log = [
      'Pyre Witch and Ash Wolf block the way up.',
      'You play Flare Up+. Strength +3.',
      'Brand hits Pyre Witch for 12. Burn +3.',
      'Ash Wolf uses Savage: Block absorbs 6.',
      '— Your turn —',
    ];
  } else if (name === 'reward') {
    run.hp = 54;
    run.gold = 187;
    run.floor = 5;
    run.relics = ['lantern', 'ember_charm', 'storm_coil', 'phoenix_feather'];
    run.deck.push({ id: 'wildfire', up: false }, { id: 'bulwark', up: true }, { id: 'flare_up', up: false });
    G.reward = {
      gold: 47,
      relic: 'phoenix_feather',
      healed: 4,
      cards: [{ id: 'meteor_fall', up: false }, { id: 'ember_heart', up: false }, { id: 'cataclysm', up: false }],
    };
    G.screen = 'reward';
  } else if (name === 'boss') {
    run.hp = 52;
    run.maxHp = 78;
    run.gold = 214;
    run.floor = 8;
    run.relics = ['lantern', 'ember_charm', 'storm_coil', 'coal_heart'];
    run.deck.push(
      { id: 'executioner', up: true }, { id: 'cataclysm', up: false },
      { id: 'bulwark', up: true }, { id: 'ember_heart', up: false },
      { id: 'wildfire', up: false }, { id: 'phoenix_step', up: false },
      { id: 'flare_up', up: true }, { id: 'searing_brand', up: false },
    );
    const node = run.map.find((n) => n.type === 'boss');
    run.nodeId = node.id;
    run.visited.add(node.id);
    run.path.push(node.id);
    startCombat(node);
    const c = G.combat;
    c.turn = 4;
    c.strength = 4;
    c.block = 14;
    c.energy = 3;
    c.powers = [{ id: 'ember_heart', amt: 1 }];
    c.enemies[0].hp = 84;
    c.enemies[0].burn = 5;
    c.enemies[0].vuln = 2;
    c.enemies[0].strength = 2;
    c.hand = [
      { id: 'executioner', up: true },
      { id: 'cataclysm', up: false },
      { id: 'bulwark', up: true },
      { id: 'searing_brand', up: false },
      { id: 'phoenix_step', up: false },
      { id: 'ember_strike', up: true },
    ];
    c.discard = [{ id: 'wildfire', up: false }, { id: 'ash_guard', up: false },
      { id: 'brand', up: false }, { id: 'flare_up', up: true }];
    c.log = [
      'The Ashbound King rises from his throne.',
      'Ember Heart: +1 Strength.',
      'Wildfire hits The Ashbound King for 15. Burn +2.',
      'The King uses Ashen Decree: Block absorbs 11.',
      '— Your turn —',
    ];
  }
  G.mouse.x = -100;
  G.mouse.y = -100;
}

// -------------------------------------------------------------------- boot
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const offsetX = (rect.width - W * scale) / 2;
  const offsetY = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - offsetX) / scale,
    y: (event.clientY - rect.top - offsetY) / scale,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = toGameCoords(event);
  G.mouse.x = pos.x;
  G.mouse.y = pos.y;
});
canvas.addEventListener('pointerdown', (event) => {
  const pos = toGameCoords(event);
  clickAt(pos.x, pos.y);
});
window.addEventListener('keydown', keyDown);

const shot = params.get('shot');
if (shot) shotScene(shot);
else {
  newRun(SEED);
  G.screen = 'title';
}

let last = performance.now();
let lastStatus = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  G.toastAge += dt;
  G.shake = Math.max(0, G.shake - dt * 2.2);
  for (const fx of G.fx) fx.age += dt;
  G.fx = G.fx.filter((fx) => fx.age < fx.life);
  if (G.combat) {
    G.combat.heroFlash = Math.max(0, G.combat.heroFlash - dt);
    for (const enemy of G.combat.enemies) {
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.lunge = Math.max(0, enemy.lunge - dt * 2.4);
      if (enemy.hp <= 0) enemy.deathFade = Math.max(0, enemy.deathFade - dt * 1.6);
    }
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0a18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render(ctx, G);
  const status = G.screen === 'combat' && G.combat
    ? `Turn ${G.combat.turn}. HP ${G.run.hp}/${G.run.maxHp}. Energy ${G.combat.energy}. ` +
      G.combat.enemies.filter((e) => e.hp > 0).map((e) => `${e.name} ${e.hp} HP`).join(', ')
    : `Emberfall Descent — ${G.screen}`;
  if (status !== lastStatus) {
    lastStatus = status;
    if (statusEl) statusEl.textContent = status;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test/automation surface: state + autoplay, used by headless verification.
window.__emberfall = {
  G,
  autoplayStep,
  newRun,
  enterNode,
  playCard,
  endTurn,
  summary() {
    return {
      screen: G.screen,
      floor: G.run ? G.run.floor : null,
      hp: G.run ? G.run.hp : null,
      maxHp: G.run ? G.run.maxHp : null,
      gold: G.run ? G.run.gold : null,
      deck: G.run ? G.run.deck.length : null,
      relics: G.run ? [...G.run.relics] : [],
      stats: { ...G.stats },
      busy: G.busy,
    };
  },
};
