// world.js — the mountain pass itself: nine connected regions, one quest per
// seed, gear that gates danger, encounters with a real choice, and a pass that
// changes on the way back. Pure state and rules; nothing here touches the DOM.

import { makeRng } from './random.js';

export const MAP_W = 64;
export const MAP_H = 26;

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sun Relic',
    goal: 'the Sun Relic',
    clue: 'Old marker: "Where the cold wind turns, the sun still sleeps."',
    hint: 'The relic sleeps past the Wind Gap, where the cold wind turns.',
    doneText: 'You lift the Sun Relic. Warm light spills across the snow.',
  },
  {
    id: 'curse',
    name: 'Break the Frost Curse',
    goal: 'the Frost Curse',
    clue: 'Old marker: "Only thawed water breaks what the frost has bound."',
    hint: 'The curse is bound at the summit spring. Thaw it and walk home.',
    doneText: 'The spring thaws. The Frost Curse cracks and melts away.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Stone Beast',
    goal: 'the Stone Beast',
    clue: 'Old marker: "It fears the dark hollow and the light you carry."',
    hint: 'The beast dens at the summit. Bring light — it fears the lantern.',
    doneText: 'The Stone Beast shrieks, turns, and flees down the far slope.',
  },
];

export const REGIONS = [
  { name: 'Base Camp', note: 'tents, smoke, a last warm fire' },
  { name: 'Pine Slope', note: 'tall pines, soft needles underfoot' },
  { name: 'Goat Trail', note: 'narrow ledges, loose scree' },
  { name: 'Frozen Tarn', note: 'a lake locked under black ice' },
  { name: 'Wind Gap', note: 'a howling cut through the ridge' },
  { name: 'Dark Hollow', note: 'no light reaches the floor' },
  { name: 'Old Shrine', note: 'prayer flags, faded and torn' },
  { name: 'Crumbling Stair', note: 'steps that fall away behind you' },
  { name: 'The Summit', note: 'the whole world below, and the quest' },
];

// Gear that gates danger: without it the gate will not open.
export const GEAR = {
  rope: { glyph: 'R', name: 'Climbing Rope', desc: 'cross the broken bridge' },
  cloak: { glyph: 'C', name: 'Warm Cloak', desc: 'pass the Frozen Tarn alive' },
  lantern: { glyph: 'L', name: 'Storm Lantern', desc: 'light the Dark Hollow' },
  pick: { glyph: 'P', name: 'Iron Pick', desc: 'break the rockfall, fight better' },
  rations: { glyph: 'r', name: 'Rations', desc: 'offer to a beast, or eat to heal' },
};

// Gates between regions: { from region index, to region index, gear needed, label }.
const GATES = [
  { from: 3, to: 4, gear: 'cloak', label: 'FROZEN GATE — needs the Warm Cloak' },
  { from: 5, to: 6, gear: 'lantern', label: 'DARK GATE — needs the Storm Lantern' },
];

const ENEMY_KINDS = [
  { glyph: 'g', name: 'Mountain Goat', hp: 3, strength: 2, flavor: 'It lowers its horns and blocks the trail.' },
  { glyph: 'c', name: 'Ridge Crow', hp: 2, strength: 1, flavor: 'It circles, cawing, guarding its nest.' },
  { glyph: 'w', name: 'Wind Spirit', hp: 4, strength: 3, flavor: 'The wind itself coils up and bars the way.' },
];

const T = {
  WALL: '#',
  FLOOR: '.',
  SCREE: ',',
  STREAM: '~',
  BRIDGE: '=',
  GATE: '+',
  TREE: 'T',
  ROCK: 'o',
  PEAK: '^',
  SHRINE: '*',
};

function idx(x, y) {
  return y * MAP_W + x;
}

function carveRoom(grid, rng, cx, cy, w, h) {
  const x0 = Math.max(1, cx - Math.floor(w / 2) + rng.int(-1, 1));
  const y0 = Math.max(1, cy - Math.floor(h / 2) + rng.int(-1, 1));
  const x1 = Math.min(MAP_W - 2, x0 + w - 1);
  const y1 = Math.min(MAP_H - 2, y0 + h - 1);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      grid[idx(x, y)] = rng.chance(0.12) ? T.SCREE : T.FLOOR;
    }
  }
  return { x0, y0, x1, y1, cx: Math.floor((x0 + x1) / 2), cy: Math.floor((y0 + y1) / 2) };
}

function carveCorridor(grid, ax, ay, bx, by) {
  // Clears rock and trees as well as wall: a corridor the pass opens on the
  // way back must be walkable even where the mountain scattered rubble.
  let x = ax;
  let y = ay;
  const stepX = bx > ax ? 1 : -1;
  const stepY = by > ay ? 1 : -1;
  while (x !== bx) {
    if (grid[idx(x, y)] !== T.FLOOR) grid[idx(x, y)] = T.FLOOR;
    x += stepX;
  }
  while (y !== by) {
    if (grid[idx(x, y)] !== T.FLOOR) grid[idx(x, y)] = T.FLOOR;
    y += stepY;
  }
  if (grid[idx(bx, by)] !== T.FLOOR) grid[idx(bx, by)] = T.FLOOR;
}

function scatter(grid, rng, room, glyph, count, avoid) {
  const placed = [];
  let tries = 0;
  while (placed.length < count && tries < 200) {
    tries += 1;
    // One tile inside the room's edge: a corridor enters through the boundary
    // ring, and a tree or rock there would seal the only way in or out.
    const x = rng.int(room.x0 + 1, room.x1 - 1);
    const y = rng.int(room.y0 + 1, room.y1 - 1);
    if (grid[idx(x, y)] !== T.FLOOR && grid[idx(x, y)] !== T.SCREE) continue;
    if (avoid.some((p) => p.x === x && p.y === y)) continue;
    if (placed.some((p) => p.x === x && p.y === y)) continue;
    placed.push({ x, y });
  }
  return placed;
}

export function createWorld(seedText) {
  const rng = makeRng(seedText);
  const quest = QUESTS[rng.int(0, QUESTS.length - 1)];
  const grid = new Array(MAP_W * MAP_H).fill(T.WALL);

  // Nine regions on a 3x3 lattice, each a room; corridors chain them 1..9
  // with two cross-links so the pass is a loop, not a single line.
  const cellW = Math.floor(MAP_W / 3);
  const cellH = Math.floor(MAP_H / 3);
  const rooms = [];
  for (let r = 0; r < 9; r += 1) {
    const col = r % 3;
    const row = Math.floor(r / 3);
    const cx = col * cellW + Math.floor(cellW / 2);
    const cy = row * cellH + Math.floor(cellH / 2);
    rooms.push(carveRoom(grid, rng, cx, cy, rng.int(12, 16), rng.int(5, 6)));
  }
  const links = [[0, 1], [1, 2], [2, 5], [8, 7], [7, 6], [6, 3], [3, 4], [4, 5], [0, 3]];
  for (const [a, b] of links) carveCorridor(grid, rooms[a].cx, rooms[a].cy, rooms[b].cx, rooms[b].cy);

  const start = { x: rooms[0].cx, y: rooms[0].cy };
  const questSpot = { x: rooms[8].cx, y: rooms[8].cy - 1 };

  // A stream cuts across the Wind Gap's room, with one bridge over it; it
  // never cuts the corridors, so the pass stays walkable without a rope.
  const streamY = rooms[4].cy + 1;
  for (let x = rooms[4].x0; x <= rooms[4].x1; x += 1) {
    if (grid[idx(x, streamY)] === T.FLOOR) grid[idx(x, streamY)] = T.STREAM;
  }
  const bridgeX = rooms[4].cx;
  grid[idx(bridgeX, streamY)] = T.BRIDGE;
  grid[idx(bridgeX + 1, streamY)] = T.BRIDGE;
  for (let i = 0; i < 26; i += 1) {
    // Rubble never lands on the start or the quest's ground: the run must
    // always be finishable on foot.
    const spots = scatter(grid, rng, rooms[rng.int(0, 8)], null, 1, [start, questSpot]);
    for (const p of spots) grid[idx(p.x, p.y)] = rng.chance(0.5) ? T.TREE : T.ROCK;
  }
  grid[idx(rooms[8].cx, rooms[8].cy)] = T.PEAK;
  grid[idx(rooms[6].cx, rooms[6].cy)] = T.SHRINE;

  // Gates: the corridor midpoint between two regions, locked until the gear is carried.
  const gates = [];
  for (const g of GATES) {
    const a = rooms[g.from];
    const b = rooms[g.to];
    const gx = Math.floor((a.cx + b.cx) / 2);
    const gy = Math.floor((a.cy + b.cy) / 2);
    grid[idx(gx, gy)] = T.GATE;
    gates.push({ x: gx, y: gy, ...g, open: false });
  }

  // Gear is hidden in the pass, always before the gate that needs it.
  const gearSpots = [];
  const gearPlan = [
    { gear: 'rope', region: 1 },
    { gear: 'cloak', region: 2 },
    { gear: 'lantern', region: 4 },
    { gear: 'pick', region: 5 },
    { gear: 'rations', region: 0 },
    { gear: 'rations', region: 3 },
    { gear: 'rations', region: 6 },
  ];
  for (const plan of gearPlan) {
    const spots = scatter(grid, rng, rooms[plan.region], null, 1, [start, questSpot]);
    if (spots.length > 0) gearSpots.push({ ...spots[0], gear: plan.gear });
  }

  // Ordinary encounters: one creature per middle region, plus two wanderers.
  const enemies = [];
  for (const region of [1, 2, 3, 4, 5, 6, 7]) {
    const kind = ENEMY_KINDS[rng.int(0, ENEMY_KINDS.length - 1)];
    const spots = scatter(grid, rng, rooms[region], null, 1, [start, questSpot]);
    if (spots.length > 0) enemies.push({ ...spots[0], ...kind, region });
  }

  return {
    seed: String(seedText),
    rng,
    quest,
    grid,
    rooms,
    gates,
    gearSpots,
    enemies,
    start,
    questSpot,
    player: { x: start.x, y: start.y, hp: 10, maxHp: 10 },
    gear: [],
    rations: 0,
    region: 0,
    turns: 0,
    kills: 0,
    questDone: false,
    returning: false,
    passChanged: false,
    over: false,
    won: false,
    deathCause: '',
    encounter: null,
    log: [
      `Seed ${seedText} — the mountain calls.`,
      `Quest: ${quest.name}.`,
      'Find the clue, gather gear, reach The Summit.',
    ],
    visited: new Set([0]),
  };
}

export function regionAt(world, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < world.rooms.length; i += 1) {
    const r = world.rooms[i];
    const d = (r.cx - x) * (r.cx - x) + (r.cy - y) * (r.cy - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return T.WALL;
  return world.grid[idx(x, y)];
}

function say(world, text) {
  world.log.push(text);
  if (world.log.length > 5) world.log.shift();
}

function hasGear(world, gear) {
  return world.gear.includes(gear);
}

function gateAt(world, x, y) {
  return world.gates.find((g) => g.x === x && g.y === y) ?? null;
}

function enemyAt(world, x, y) {
  return world.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

function gearSpotAt(world, x, y) {
  return world.gearSpots.find((g) => g.x === x && g.y === y) ?? null;
}

function hurt(world, amount, cause) {
  world.player.hp -= amount;
  if (world.player.hp <= 0) {
    world.player.hp = 0;
    world.over = true;
    world.won = false;
    world.deathCause = cause;
    say(world, `You fall. ${cause}`);
  }
}

function changeThePass(world) {
  // The return journey: a rockfall seals the old stair, a side path opens,
  // fog rolls in, and the creatures stir and move.
  world.passChanged = true;
  const stair = world.rooms[7];
  const fx = Math.floor((stair.cx + world.rooms[8].cx) / 2);
  const fy = stair.cy;
  for (let y = fy - 1; y <= fy + 1; y += 1) {
    if (world.grid[idx(fx, y)] === T.FLOOR) world.grid[idx(fx, y)] = T.ROCK;
  }
  // A new goat path opens along the south edge between regions 7 and 8.
  carveCorridor(world.grid, world.rooms[7].cx, world.rooms[7].y1, world.rooms[8].cx, world.rooms[8].y1);
  for (const e of world.enemies) {
    const spots = scatter(world.grid, world.rng, world.rooms[e.region], null, 1, [
      { x: world.player.x, y: world.player.y },
    ]);
    if (spots.length > 0) {
      e.x = spots[0].x;
      e.y = spots[0].y;
    }
  }
  say(world, 'THE PASS HAS CHANGED — rockfall seals the stair, fog rolls in.');
  say(world, 'A new goat path opens along the south edge. Find your way home.');
}

// One keyboard turn: dx/dy of -1/0/1, or an encounter choice 'fight' | 'sneak' | 'bribe'.
// Returns true when the turn was spent.
export function step(world, action) {
  if (world.over) return false;
  if (world.encounter) return resolveEncounter(world, action);

  const dx = action.dx ?? 0;
  const dy = action.dy ?? 0;
  if (dx === 0 && dy === 0) return false;
  if (dx !== 0 && dy !== 0) return false;
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  const tile = tileAt(world, nx, ny);

  if (tile === T.WALL || tile === T.TREE || tile === T.ROCK) {
    say(world, 'The mountain does not move. A wall of rock.');
    return false;
  }
  if (tile === T.STREAM) {
    if (hasGear(world, 'rope')) {
      say(world, 'You rope across the cold stream.');
    } else {
      say(world, 'The stream is too wide and cold — you need a rope.');
      return false;
    }
  }
  const gate = gateAt(world, nx, ny);
  if (gate && !gate.open) {
    if (hasGear(world, gate.gear)) {
      gate.open = true;
      say(world, `The ${GEAR[gate.gear].name} opens the way. ${gate.label}`);
    } else {
      say(world, `Blocked. ${gate.label}`);
      return false;
    }
  }
  const enemy = enemyAt(world, nx, ny);
  if (enemy) {
    world.encounter = enemy;
    say(world, `${enemy.name} — ${enemy.flavor}`);
    say(world, 'Choose: [1] Fight  [2] Sneak past  [3] Offer a ration');
    return false;
  }

  world.player.x = nx;
  world.player.y = ny;
  world.turns += 1;
  const region = regionAt(world, nx, ny);
  if (region !== world.region) {
    world.region = region;
    world.visited.add(region);
    say(world, `Region ${region + 1}/9 — ${REGIONS[region].name}. ${REGIONS[region].note}`);
    if (region === 2) say(world, `Clue found: ${world.quest.clue}`);
    if (region === 4 && !hasGear(world, 'cloak')) {
      say(world, 'Bitter cold bites through your clothes. Find a cloak.');
      hurt(world, 1, 'Frozen on the Wind Gap without a cloak.');
      if (world.over) return true;
    }
  }

  const spot = gearSpotAt(world, nx, ny);
  if (spot) {
    world.gearSpots = world.gearSpots.filter((g) => g !== spot);
    if (spot.gear === 'rations') {
      world.rations += 1;
      say(world, 'Found Rations. (+1 ration — offer it, or eat it with [E])');
    } else {
      world.gear.push(spot.gear);
      say(world, `Found the ${GEAR[spot.gear].name}! ${GEAR[spot.gear].desc}.`);
    }
  }

  if (!world.questDone && nx === world.questSpot.x && ny === world.questSpot.y) {
    world.questDone = true;
    world.returning = true;
    say(world, world.quest.doneText);
    say(world, 'Quest complete. Now walk home — the pass will not be the same.');
    changeThePass(world);
    return true;
  }

  if (world.returning && world.questDone && region === 0 && world.player.x === world.start.x && world.player.y === world.start.y) {
    world.over = true;
    world.won = true;
    say(world, 'You are home. The fire is warm. The mountain lets you go.');
    return true;
  }
  return true;
}

function resolveEncounter(world, action) {
  const enemy = world.encounter;
  if (!enemy) return false;
  const choice = action.choice ?? '';
  if (choice === 'fight') {
    world.turns += 1;
    const bonus = hasGear(world, 'pick') ? 0.25 : 0;
    const win = world.rng.chance(0.55 + bonus);
    if (win) {
      world.enemies = world.enemies.filter((e) => e !== enemy);
      world.kills += 1;
      say(world, `You drive off the ${enemy.name} — the trail is yours.`);
    } else {
      hurt(world, enemy.strength, `Slain by a ${enemy.name} on the trail.`);
      if (!world.over) say(world, `The ${enemy.name} wounds you (-${enemy.strength} HP). It still blocks the way.`);
    }
    world.encounter = null;
    return true;
  }
  if (choice === 'sneak') {
    world.turns += 1;
    if (world.rng.chance(0.5)) {
      world.enemies = world.enemies.filter((e) => e !== enemy);
      say(world, `You slip past the ${enemy.name} without a sound.`);
    } else {
      hurt(world, 1, `Caught by a ${enemy.name} while sneaking.`);
      if (!world.over) say(world, `The ${enemy.name} spots you! (-1 HP) It still blocks the way.`);
    }
    world.encounter = null;
    return true;
  }
  if (choice === 'bribe') {
    if (world.rations < 1) {
      say(world, 'You have no rations to offer.');
      return false;
    }
    world.turns += 1;
    world.rations -= 1;
    world.enemies = world.enemies.filter((e) => e !== enemy);
    say(world, `The ${enemy.name} takes the ration and ambles away. Peace, bought cheap.`);
    world.encounter = null;
    return true;
  }
  return false;
}

export function eatRation(world) {
  if (world.over || world.encounter) return false;
  if (world.rations < 1) {
    say(world, 'No rations left to eat.');
    return false;
  }
  world.rations -= 1;
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + 3);
  world.turns += 1;
  say(world, 'You eat a ration. (+3 HP)');
  return true;
}

export function outcomeText(world) {
  if (!world.over) return 'The run goes on.';
  if (world.won) {
    return `VICTORY — ${world.quest.name}, done in ${world.turns} turns. ` +
      `${world.kills} creature${world.kills === 1 ? '' : 's'} driven off, ` +
      `${world.visited.size} of 9 regions seen, and you walked home alive.`;
  }
  return `THE MOUNTAIN CLAIMS YOU — ${world.deathCause} ` +
    `After ${world.turns} turns, in region ${world.region + 1} (${REGIONS[world.region].name}), ` +
    `quest "${world.quest.name}" unfinished.`;
}
