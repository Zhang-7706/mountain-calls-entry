// main.js — the entry point: builds a seeded world, draws it, and turns key
// presses into turns. ?seed=N picks the mountain; ?shot=start|play|return|end
// stages a screenshot scene instead of waiting for a key.
import { createWorld } from './world.js';
import { draw, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { handleKey } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') ?? '1';
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;
const ctx = canvas.getContext('2d');

let world = createWorld(seed);
let screen = SCREEN_TITLE;

function redraw() {
  draw(ctx, world, screen);
}

function restart(newSeed) {
  world = createWorld(newSeed ?? seed);
  screen = SCREEN_TITLE;
  redraw();
}

const hooks = {
  get screen() {
    return screen;
  },
  onStart() {
    screen = SCREEN_PLAY;
  },
  onRestart() {
    restart();
  },
  onReseed() {
    const next = String(Math.floor(Math.random() * 90000) + 10000);
    restart(next);
  },
};

if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  if (screen === SCREEN_OVER) {
    // The end shot still shows the map behind its outcome panel.
  }
  redraw();
} else {
  redraw();
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (handleKey(world, event.key, hooks)) {
      if (world.over) screen = SCREEN_OVER;
      redraw();
    }
  });
}
