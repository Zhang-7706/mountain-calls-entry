// input.js — keyboard turns: one key, one turn. Arrow keys, WASD and HJKL
// move; E eats a ration; R restarts; N reseeds. Encounter choices are 1/2/3.
import { step, eatRation } from './world.js';

const MOVES = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  W: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  S: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  A: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
  D: { dx: 1, dy: 0 },
  h: { dx: -1, dy: 0 },
  H: { dx: -1, dy: 0 },
  j: { dx: 0, dy: 1 },
  J: { dx: 0, dy: 1 },
  k: { dx: 0, dy: -1 },
  K: { dx: 0, dy: -1 },
  l: { dx: 1, dy: 0 },
  L: { dx: 1, dy: 0 },
};

const CHOICES = {
  1: 'fight',
  2: 'sneak',
  3: 'bribe',
};

/**
 * Handle one key press. `hooks` carries what input cannot do itself:
 * onStart() when the title screen is dismissed, onRestart() and onReseed()
 * when the run restarts. Returns true when the screen should redraw.
 */
export function handleKey(world, key, hooks) {
  if (hooks.screen === 'title') {
    hooks.onStart();
    return true;
  }
  if (world.over) {
    if (key === 'r' || key === 'R') hooks.onRestart();
    return true;
  }
  if (world.encounter) {
    const choice = CHOICES[key];
    if (choice) return step(world, { choice });
    return false;
  }
  const move = MOVES[key];
  if (move) return step(world, move);
  if (key === 'e' || key === 'E') return eatRation(world);
  if (key === 'n' || key === 'N') {
    hooks.onReseed();
    return true;
  }
  if (key === 'r' || key === 'R') {
    hooks.onRestart();
    return true;
  }
  return false;
}
