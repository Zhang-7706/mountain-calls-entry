// shots.js — the screenshot scenes behind ?shot=start|play|return|end.
// Each one plays the real rules forward from a fresh seeded world, steered by
// a small autopilot that walks the real corridors (BFS), picks up real gear
// and answers real encounters, so every frame is what a short game really
// looks like and the same seed always gives the same frame.
import { MAP_W, MAP_H, step, tileAt } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const BLOCKED = new Set(['#', 'T', 'o']);

function walkable(world, x, y) {
  const t = tileAt(world, x, y);
  if (BLOCKED.has(t)) return false;
  if (t === '~' && !world.gear.includes('rope')) return false;
  const gate = world.gates.find((g) => g.x === x && g.y === y);
  if (gate && !gate.open && !world.gear.includes(gate.gear)) return false;
  return true;
}

/** BFS from (sx,sy) to (tx,ty); returns the list of steps, or null. */
function findPath(world, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const key = (x, y) => y * MAP_W + x;
  const queue = [[sx, sy]];
  prev.set(key(sx, sy), null);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (prev.has(key(nx, ny))) continue;
      if (!walkable(world, nx, ny) && !(nx === tx && ny === ty)) continue;
      prev.set(key(nx, ny), [x, y]);
      if (nx === tx && ny === ty) {
        const path = [];
        let cur = [tx, ty];
        while (cur) {
          path.unshift(cur);
          cur = prev.get(key(cur[0], cur[1]));
        }
        return path.slice(1);
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

function followPath(world, path) {
  for (const [tx, ty] of path) {
    if (world.over) return 'over';
    if (world.encounter) return 'encounter';
    const beforeX = world.player.x;
    const beforeY = world.player.y;
    const dx = Math.sign(tx - world.player.x);
    const dy = Math.sign(ty - world.player.y);
    step(world, { dx, dy });
    if (world.encounter) return 'encounter';
    if (world.over) return 'over';
    if (world.player.x === beforeX && world.player.y === beforeY) return 'blocked';
  }
  return 'ok';
}

function nearestReachable(world, spots) {
  let best = null;
  let bestPath = null;
  for (const s of spots) {
    const path = findPath(world, world.player.x, world.player.y, s.x, s.y);
    if (path && (bestPath === null || path.length < bestPath.length)) {
      best = s;
      bestPath = path;
    }
  }
  return best === null ? null : { spot: best, path: bestPath };
}

function resolveOpenEncounter(world) {
  if (!world.encounter) return;
  if (world.rations > 0) step(world, { choice: 'bribe' });
  else step(world, { choice: 'fight' });
}

/** Walk to a target, collecting every reachable gear spot on the way. An
 * encounter met on the road is answered (bribe when a ration is carried,
 * else fight) and the walk resumes; the road never ends at a blocked trail. */
function travelTo(world, tx, ty) {
  for (let guard = 0; guard < 6000; guard += 1) {
    if (world.over) return 'over';
    if (world.encounter) {
      resolveOpenEncounter(world);
      continue;
    }
    // Gear first: the pass gates danger behind it.
    const gear = nearestReachable(world, world.gearSpots);
    if (gear) {
      const r = followPath(world, gear.path);
      if (r === 'over') return 'over';
      if (r === 'blocked') return 'stuck';
      continue;
    }
    const path = findPath(world, world.player.x, world.player.y, tx, ty);
    if (!path) return 'stuck';
    if (path.length === 0) return 'arrived';
    const r = followPath(world, path);
    if (r === 'over') return 'over';
    if (r === 'blocked') return 'stuck';
    if (r === 'encounter') continue;
    return 'arrived';
  }
  return 'stuck';
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a fresh pass. play: mid-pass, an ordinary encounter
 * open with its real choice. return: the quest done, walking home through
 * the changed pass. end: the run finished, its outcome on screen.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Walk toward the summit; stop at the first ordinary encounter once we
    // are properly into the pass, and leave its choice menu open.
    for (let guard = 0; guard < 6000; guard += 1) {
      if (world.over) break;
      if (world.encounter) {
        if (world.turns >= 12) return { screen: SCREEN_PLAY };
        resolveOpenEncounter(world);
        continue;
      }
      const gear = nearestReachable(world, world.gearSpots);
      if (gear && world.turns < 40) {
        const r = followPath(world, gear.path);
        if (r === 'over') break;
        if (r === 'blocked') break;
        continue;
      }
      // Head for the nearest enemy and walk into it.
      const foe = nearestReachable(world, world.enemies);
      if (foe && world.turns >= 12) {
        const r = followPath(world, foe.path);
        if (r === 'encounter') return { screen: SCREEN_PLAY };
        if (r === 'over') break;
        if (r === 'blocked') break;
        continue;
      }
      const path = findPath(world, world.player.x, world.player.y, world.questSpot.x, world.questSpot.y);
      if (!path) break;
      const r = followPath(world, path);
      if (r === 'over') break;
      if (r === 'blocked') break;
      if (r === 'encounter' && world.turns >= 12) return { screen: SCREEN_PLAY };
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    travelTo(world, world.questSpot.x, world.questSpot.y);
    if (world.over) return { screen: SCREEN_OVER };
    // Walk home a dozen turns through the changed pass: fog, rockfall, new path.
    for (let i = 0; i < 14 && !world.over && !world.encounter; i += 1) {
      const path = findPath(world, world.player.x, world.player.y, world.start.x, world.start.y);
      if (!path || path.length === 0) break;
      followPath(world, path.slice(0, 1));
      resolveOpenEncounter(world);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    travelTo(world, world.questSpot.x, world.questSpot.y);
    if (!world.over) travelTo(world, world.start.x, world.start.y);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}
