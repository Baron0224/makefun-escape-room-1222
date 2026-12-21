// shots.js — staged screenshot scenes for shots.json. Each scene drives the real
// state actions (the same functions a player's clicks call) into a genuine mid-game
// moment, then freezes the clock so the render is stable. Nothing is faked:
// every lock shown open was opened by entering its real answer, and Lock 2 is
// opened the intended way — the rug's ring begun at the spring moon.

import {
  inspectDesk, inspectBookshelf, inspectPainting, openKeypadPanel, pressKeypadDigit,
  submitKeypadCode, inspectCabinet, shineTorchOnRug, openDialPanel, turnDialWheel,
  submitDialSequence, searchDrawer, forgeBrassKey, useBrassKeyOnDoor, closePanel,
} from './state.js';

function solveKeypadLock(state) {
  inspectDesk(state); // take the desk note (season order, verse, crossed-out decoy)
  closePanel(state);
  inspectBookshelf(state); // read the season spines: digits and stamps
  closePanel(state);
  inspectPainting(state); // the ring of three, no beginning marked
  closePanel(state);
  openKeypadPanel(state);
  for (const digit of ['7', '3', '9', '1']) pressKeypadDigit(state, digit);
  submitKeypadCode(state);
}

function reachDialStage(state) {
  solveKeypadLock(state);
  inspectCabinet(state); // take UV torch + key bow
  closePanel(state);
  shineTorchOnRug(state); // reveal the ring: STAR → MOON → EYE → STAR
  closePanel(state);
}

function setDialWheels(state, target) {
  target.forEach((want, wheel) => {
    let guard = 0;
    while (state.locks.dial.wheels[wheel] !== want && guard++ < 12) turnDialWheel(state, wheel, 1);
  });
}

// Animations are frozen with the clock, so settle them at their targets:
// cabinet swung open, rug glowing, door light spilling.
function settleAnimations(state) {
  state.anim.cabinetSlide = state.locks.keypad.open ? 1 : 0;
  state.anim.drawerSlide = state.locks.dial.open ? 1 : 0;
  state.anim.uvGlow = state.rugRevealedByUv ? 1 : 0;
  state.anim.doorLight = state.escaped ? 1 : 0;
  state.anim.wheelSpin = [0, 0, 0];
  state.anim.shakeMs = 0;
  state.anim.redFlashMs = 0;
}

export function applyShotScene(state, shotName) {
  state.shotFrozen = true;
  if (shotName === 'cover') {
    // The whole room mid-game: Lock 1 open, cabinet searched, the rug glowing
    // with its ring, journal holding both dial clues, dial lock hovered.
    reachDialStage(state);
    state.elapsedMs = 134000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 16;
    state.wrongAttempts = 1; // one decoy tried, refused, learned from
    state.hoverHotspotId = 'lock-dial';
    state.message = 'The rug glows with a ring. The journal holds both clues — the dial is waiting.';
  } else if (shotName === 'dial') {
    // The dial panel mid-solve: two wheels set from the two clues, one to go,
    // and the journal strip holding the ring and the spring stamp side by side.
    reachDialStage(state);
    openDialPanel(state);
    setDialWheels(state, ['MOON', 'EYE', 'SUN']); // begun at spring; SUN still to turn
    state.elapsedMs = 196000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 21;
    state.wrongAttempts = 1;
    state.message = 'MOON, EYE… the ring, begun at spring. One wheel to go.';
  } else if (shotName === 'uv') {
    // The UV reveal moment: the inspect panel names the ring while the rug
    // itself glows violet beneath it.
    solveKeypadLock(state);
    inspectCabinet(state);
    closePanel(state);
    shineTorchOnRug(state); // panel stays open: the reveal, mid-read
    state.elapsedMs = 152000;
    state.lastProgressMs = state.elapsedMs;
    state.clicks = 12;
  } else if (shotName === 'win') {
    // The rated escape: solved the intended way, with one hint and two wrong
    // attempts on the record, morning light spilling through the open door.
    reachDialStage(state);
    openDialPanel(state);
    setDialWheels(state, ['MOON', 'EYE', 'STAR']); // ring + spring stamp
    submitDialSequence(state);
    searchDrawer(state);
    closePanel(state);
    forgeBrassKey(state);
    closePanel(state);
    state.elapsedMs = 287000;
    state.hintsUsed = 1;
    state.wrongAttempts = 2;
    state.clicks = 34;
    useBrassKeyOnDoor(state); // rating is computed from the stats above
    state.lastProgressMs = state.elapsedMs;
  }
  settleAnimations(state);
  return state;
}

export function shotNameFromLocation(locationSearch) {
  const params = new URLSearchParams(locationSearch);
  return params.get('shot');
}
