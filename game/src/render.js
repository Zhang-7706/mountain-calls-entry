// render.js — everything the player sees: the ASCII map, the side panel naming
// the seed, region, quest, clue and gear, the message log, encounter choices,
// and the run's end. Drawn on one canvas so a screenshot is the game itself.
import { MAP_W, MAP_H, REGIONS, GEAR, outcomeText } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const CELL_W = 13;
const CELL_H = 26;
const MAP_X = 16;
const MAP_Y = 58;
const PANEL_X = MAP_X + MAP_W * CELL_W + 24;
const PANEL_W = 1280 - PANEL_X - 16;

const COLORS = {
  bg: '#10141a',
  panel: '#171d26',
  border: '#3a4556',
  text: '#d7dde6',
  dim: '#8a94a6',
  accent: '#e8b23a',
  danger: '#e05a4e',
  good: '#7dc98a',
  quest: '#7db8e8',
  wall: '#6b7686',
  floor: '#c9cfd8',
  scree: '#7d8592',
  stream: '#5aa3d0',
  bridge: '#c98f4e',
  gate: '#e8b23a',
  tree: '#5f9e6a',
  rock: '#8a8578',
  peak: '#f2f2f2',
  shrine: '#d98ae0',
  player: '#ffd94d',
  enemy: '#e05a4e',
  gear: '#7dc98a',
  fog: '#232a35',
};

const TILE_COLORS = {
  '#': COLORS.wall,
  '.': COLORS.floor,
  ',': COLORS.scree,
  '~': COLORS.stream,
  '=': COLORS.bridge,
  '+': COLORS.gate,
  T: COLORS.tree,
  o: COLORS.rock,
  '^': COLORS.peak,
  '*': COLORS.shrine,
};

function tileChar(world, x, y) {
  const gear = world.gearSpots.find((g) => g.x === x && g.y === y);
  if (gear) return { ch: GEAR[gear.gear].glyph, color: COLORS.gear };
  const enemy = world.enemies.find((e) => e.x === x && e.y === y);
  if (enemy) return { ch: enemy.glyph, color: COLORS.enemy };
  if (x === world.questSpot.x && y === world.questSpot.y && !world.questDone) {
    return { ch: world.quest.id === 'relic' ? '♦' : world.quest.id === 'curse' ? '❄' : '♞', color: COLORS.quest };
  }
  const t = world.grid[y * MAP_W + x];
  return { ch: t, color: TILE_COLORS[t] ?? COLORS.floor };
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawPanel(ctx, world, screen) {
  const x = PANEL_X;
  const w = PANEL_W;
  let y = MAP_Y;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x - 8, MAP_Y - 12, w + 16, 800 - MAP_Y - 24);
  ctx.strokeStyle = COLORS.border;
  ctx.strokeRect(x - 8.5, MAP_Y - 12.5, w + 17, 800 - MAP_Y - 24);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const head = (label, value, color = COLORS.text) => {
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(label, x, y);
    y += 17;
    ctx.fillStyle = color;
    ctx.font = '15px monospace';
    for (const line of wrapText(ctx, value, w)) {
      ctx.fillText(line, x, y);
      y += 19;
    }
    y += 8;
  };

  head('SEED', world.seed);
  head(`REGION ${world.region + 1} / 9`, `${REGIONS[world.region].name} — ${REGIONS[world.region].note}`);
  head('QUEST', world.quest.name, COLORS.quest);
  head('CLUE', world.quest.clue, COLORS.dim);
  const gearText = world.gear.length === 0
    ? 'nothing yet — search the pass'
    : world.gear.map((g) => GEAR[g].name).join(', ') + (world.rations > 0 ? `, Rations x${world.rations}` : '');
  head('GEAR', gearText, COLORS.good);
  head('HEALTH', `${'♥'.repeat(world.player.hp)}${'·'.repeat(world.player.maxHp - world.player.hp)}  ${world.player.hp}/${world.player.maxHp} HP`, world.player.hp <= 3 ? COLORS.danger : COLORS.text);
  head('TURNS', String(world.turns));
  if (world.questDone) head('STATUS', 'Quest done — walk home to Base Camp!', COLORS.good);
  if (world.passChanged) head('THE PASS', 'CHANGED on the way back: rockfall, fog, new path.', COLORS.danger);

  y += 6;
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('— LOG —', x, y);
  y += 20;
  ctx.font = '13px monospace';
  for (const line of world.log.slice(-5)) {
    ctx.fillStyle = COLORS.text;
    for (const part of wrapText(ctx, line, w)) {
      ctx.fillText(part, x, y);
      y += 17;
    }
  }
}

function drawMap(ctx, world) {
  const px = world.player.x;
  const py = world.player.y;
  const fog = world.passChanged;
  ctx.font = '16px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const dx = x - px;
      const dy = y - py;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const inFog = fog && dist > 6;
      const { ch, color } = tileChar(world, x, y);
      const isPlayer = x === px && y === py;
      // Fog hides the far pass: distant tiles read as mist, not as map.
      ctx.fillStyle = inFog ? COLORS.fog : isPlayer ? COLORS.player : color;
      ctx.fillText(isPlayer ? '@' : inFog ? '·' : ch, MAP_X + x * CELL_W, MAP_Y + y * CELL_H);
    }
  }
  // Region borders: faint numbers marking each region's corner.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px monospace';
  for (let r = 0; r < 9; r += 1) {
    const room = world.rooms[r];
    ctx.fillText(String(r + 1), MAP_X + room.x0 * CELL_W, MAP_Y + room.y0 * CELL_H - 12);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 54px monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 640, 120);
  ctx.fillStyle = COLORS.text;
  ctx.font = '22px monospace';
  ctx.fillText('— an original ASCII roguelike —', 640, 190);
  ctx.font = '17px monospace';
  ctx.fillStyle = COLORS.dim;
  const lines = [
    'Nine regions. One adventurer (@). One quest per seed.',
    'Find the true clue, gather gear that gates the danger,',
    'and walk home — the pass will not be the same on the way back.',
    '',
    `Seed ${world.seed}  ·  Quest: ${world.quest.name}`,
    `Clue: ${world.quest.clue}`,
    '',
    'Move: arrows / WASD / HJKL   ·   Eat a ration: E   ·   New seed: N',
    'Press any key to begin the climb.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 250 + i * 30));
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px monospace';
  ctx.fillText('Original game — no external art. Credits: code & design by Zhang Liming, for make.fun.', 640, 250 + lines.length * 30 + 40);
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 12, 16, 0.88)';
  ctx.fillRect(0, 0, 1280, 800);
  // Center the outcome over the map, not the whole window, so it never
  // collides with the side panel's text.
  const cx = MAP_X + (MAP_W * CELL_W) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = world.won ? COLORS.good : COLORS.danger;
  ctx.font = 'bold 44px monospace';
  ctx.fillText(world.won ? 'YOU WALKED HOME' : 'THE MOUNTAIN CLAIMS YOU', cx, 180);
  ctx.fillStyle = COLORS.text;
  ctx.font = '19px monospace';
  const lines = wrapText(ctx, outcomeText(world), 780);
  lines.forEach((line, i) => ctx.fillText(line, cx, 260 + i * 28));
  const y = 260 + lines.length * 28 + 30;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px monospace';
  ctx.fillText(`Seed ${world.seed} · Quest: ${world.quest.name} · Regions seen ${world.visited.size}/9 · Kills ${world.kills} · Turns ${world.turns}`, cx, y);
  ctx.fillText('Press R to climb again with a new seed.', cx, y + 34);
  ctx.fillText('Original game — no external art. Credits: code & design by Zhang Liming, for make.fun.', cx, y + 68);
}

export function draw(ctx, world, screen) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 800);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world);
    return;
  }
  // Header bar.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', MAP_X, 14);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px monospace';
  ctx.fillText('arrows/WASD move · E eat ration · N new seed · R restart', MAP_X + 380, 20);

  drawMap(ctx, world);
  drawPanel(ctx, world, screen);

  if (world.encounter) {
    const e = world.encounter;
    const bx = 160;
    const by = 300;
    const bw = 640;
    const bh = 150;
    ctx.fillStyle = '#1c1410';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = COLORS.danger;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.lineWidth = 1;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${e.name} blocks the trail!`, bx + 24, by + 18);
    ctx.fillStyle = COLORS.text;
    ctx.font = '16px monospace';
    ctx.fillText(e.flavor, bx + 24, by + 52);
    const rationNote = world.rations > 0 ? ` (you carry ${world.rations})` : ' (you carry none)';
    ctx.fillText(`[1] Fight — 55%${world.gear.includes('pick') ? ' +25% with Iron Pick' : ''} to drive it off`, bx + 24, by + 84);
    ctx.fillText('[2] Sneak past — 50%, caught costs 1 HP', bx + 24, by + 108);
    ctx.fillText(`[3] Offer a ration — always works${rationNote}`, bx + 24, by + 132);
  }

  // Footer credits line, visible in every play screenshot.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px monospace';
  ctx.fillText('Original ASCII roguelike — no external art. Credits: code & design by Zhang Liming, for make.fun.', 640, 776);

  if (screen === SCREEN_OVER) drawOver(ctx, world);
}
