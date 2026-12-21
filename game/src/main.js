// main.js — boots The Night Archivist: builds the state, wires input and sound,
// runs the render loop, and applies a screenshot scene when the URL asks for one.

import { createGameState, tickGameClock } from './state.js';
import { renderGameFrame } from './render.js';
import { attachGameInput } from './input.js';
import { createAudioEngine } from './audio.js';
import { applyShotScene, shotNameFromLocation } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

const state = createGameState();
const audio = createAudioEngine();

const shotName = shotNameFromLocation(window.location.search);
if (shotName) applyShotScene(state, shotName);

attachGameInput(canvas, state, (soundName) => audio.play(soundName));

let lastFrameAt = performance.now();
function runGameLoop(now) {
  const deltaMs = now - lastFrameAt;
  lastFrameAt = now;
  tickGameClock(state, deltaMs);
  renderGameFrame(ctx, state);
  requestAnimationFrame(runGameLoop);
}
requestAnimationFrame(runGameLoop);
