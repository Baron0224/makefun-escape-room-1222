// shots.js — staged screenshot scenes for shots.json. Each scene drives the real
// state actions (the same functions a player's clicks call) into a genuine mid-game
// moment, then freezes the clock so the render is stable. Nothing is faked:
// every lock shown open was opened by entering its real answer.

import {
  inspectDesk, inspectBookshelf, openKeypadPanel, pressKeypadDigit, submitKeypadCode,
  inspectCabinet, shineTorchOnRug, openDialPanel, turnDialWheel, submitDialSequence,
  searchDrawer, forgeBrassKey, useBrassKeyOnDoor, closePanel, countClick,
} from './state.js';

function solveKeypadLock(state) {
  inspectDesk(state); // take the desk note
  closePanel(state);
  inspectBookshelf(state); // read the season spines
  closePanel(state);
  openKeypadPanel(state);
  for (const digit of ['7', '3', '9', '1']) pressKeypadDigit(state, digit);
  submitKeypadCode(state);
}

function reachDialStage(state) {
  solveKeypadLock(state);
  inspectCabinet(state); // take UV torch + key bow
  closePanel(state);
  shineTorchOnRug(state); // reveal STAR MOON EYE
  closePanel(state);
}

function setDialWheels(state, turnsPerWheel) {
  turnsPerWheel.forEach((turns, wheel) => {
    for (let i = 0; i < turns; i++) turnDialWheel(state, wheel, 1);
  });
}

export function applyShotScene(state, shotName) {
  state.shotFrozen = true;
  if (shotName === 'cover') {
    reachDialStage(state);
    state.elapsedMs = 134000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 14;
    state.hoverHotspotId = 'bookshelf';
    state.message = 'The rug glows: STAR, MOON, EYE. Lock 1 is open — the dial is waiting.';
  } else if (shotName === 'keypad') {
    inspectDesk(state);
    closePanel(state);
    inspectBookshelf(state);
    closePanel(state);
    openKeypadPanel(state);
    pressKeypadDigit(state, '7');
    pressKeypadDigit(state, '3');
    state.elapsedMs = 48000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 6;
    state.message = 'Spring 7, summer 3… the spines, read in season order.';
  } else if (shotName === 'dial') {
    reachDialStage(state);
    openDialPanel(state);
    setDialWheels(state, [2, 4, 0]); // SUN→STAR, WAVE→MOON, LEAF stays: one wheel to go
    state.elapsedMs = 196000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 19;
    state.message = 'STAR, MOON… one wheel still disagrees with the rug.';
  } else if (shotName === 'win') {
    reachDialStage(state);
    openDialPanel(state);
    setDialWheels(state, [2, 4, 3]); // SUN→STAR, WAVE→MOON, LEAF→EYE
    submitDialSequence(state);
    searchDrawer(state);
    closePanel(state);
    forgeBrassKey(state);
    closePanel(state);
    useBrassKeyOnDoor(state);
    state.elapsedMs = 287000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 27;
  }
  return state;
}

export function shotNameFromLocation(locationSearch) {
  const params = new URLSearchParams(locationSearch);
  return params.get('shot');
}
