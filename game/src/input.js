// input.js — mouse and keyboard: hover highlights with a pointer cursor, clicks that
// land on hotspots, panels, the clue journal, and inventory slots, and keys for the
// keypad, dial, journal, and hints.

import { hotspotAtPoint, pointInsideRect } from './room.js';
import {
  JOURNAL_BUTTON, JOURNAL_CLOSE_BUTTON, HINT_BUTTON, RESTART_BUTTON,
  PANEL_CLOSE_BUTTON, INSPECT_CLOSE_BUTTON,
  KEYPAD_SUBMIT_BUTTON, KEYPAD_CLEAR_BUTTON, DIAL_TRY_BUTTON, PLAY_AGAIN_BUTTON,
  keypadDigitButtonRect, dialWheelRect, inventorySlotRect,
} from './render.js';
import {
  inspectDesk, inspectBookshelf, inspectPainting, inspectClock, inspectCabinet,
  inspectRug, openKeypadPanel, openDialPanel, useBrassKeyOnDoor, pressKeypadDigit,
  clearKeypadEntry, submitKeypadCode, turnDialWheel, submitDialSequence,
  selectInventoryItem, useSelectedItemOnHotspot, closePanel, restartGame, countClick,
  openJournalPanel, recordHintUsed,
} from './state.js';
import { currentHintText, isHintUnlocked, secondsUntilHintUnlocks } from './hints.js';

const HOTSPOT_ACTIONS = {
  bookshelf: inspectBookshelf,
  painting: inspectPainting,
  clock: inspectClock,
  cabinet: inspectCabinet,
  desk: inspectDesk,
  rug: inspectRug,
  'lock-keypad': openKeypadPanel,
  'lock-dial': openDialPanel,
  'lock-brass': useBrassKeyOnDoor,
};

export function canvasPointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 720,
  };
}

export function attachGameInput(canvas, state, playSound) {
  function act(result) {
    if (result && result.sound) playSound(result.sound);
  }

  function showHintIfUnlocked() {
    countClick(state);
    if (isHintUnlocked(state)) {
      recordHintUsed(state); // the escape rating counts every hint taken
      state.panel = 'inspect';
      state.inspectTitle = 'A QUIET HINT';
      state.inspectText = currentHintText(state);
      state.message = 'The room, having stalled with you, offers a hint.';
      playSound('chime');
    } else {
      state.message = `No hint yet — the room helps only after a stall (${secondsUntilHintUnlocks(state)}s to go).`;
      playSound('clunk');
    }
  }

  function handlePanelClick(x, y) {
    if (state.panel === 'inspect') {
      if (pointInsideRect(x, y, INSPECT_CLOSE_BUTTON)) { closePanel(state); playSound('click'); }
      return;
    }
    if (state.panel === 'keypad') {
      for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
        if (pointInsideRect(x, y, keypadDigitButtonRect(digit))) { act(pressKeypadDigit(state, digit)); return; }
      }
      if (pointInsideRect(x, y, KEYPAD_CLEAR_BUTTON)) { act(clearKeypadEntry(state)); return; }
      if (pointInsideRect(x, y, KEYPAD_SUBMIT_BUTTON)) { act(submitKeypadCode(state)); return; }
      if (pointInsideRect(x, y, PANEL_CLOSE_BUTTON)) { closePanel(state); playSound('click'); }
      return;
    }
    if (state.panel === 'dial') {
      for (let i = 0; i < 3; i++) {
        if (pointInsideRect(x, y, dialWheelRect(i))) { act(turnDialWheel(state, i, 1)); return; }
      }
      if (pointInsideRect(x, y, DIAL_TRY_BUTTON)) { act(submitDialSequence(state)); return; }
      if (pointInsideRect(x, y, PANEL_CLOSE_BUTTON)) { closePanel(state); playSound('click'); }
      return;
    }
    if (state.panel === 'journal') {
      if (pointInsideRect(x, y, JOURNAL_CLOSE_BUTTON)) { closePanel(state); playSound('click'); }
      return;
    }
    if (state.panel === 'win') {
      if (pointInsideRect(x, y, PLAY_AGAIN_BUTTON)) { restartGame(state); playSound('click'); }
    }
  }

  function handleRoomClick(x, y) {
    if (pointInsideRect(x, y, JOURNAL_BUTTON)) { act(openJournalPanel(state)); return; }
    if (pointInsideRect(x, y, HINT_BUTTON)) { showHintIfUnlocked(); return; }
    if (pointInsideRect(x, y, RESTART_BUTTON)) { restartGame(state); playSound('click'); return; }
    for (let i = 0; i < state.inventory.length; i++) {
      if (pointInsideRect(x, y, inventorySlotRect(i))) {
        act(selectInventoryItem(state, state.inventory[i]));
        return;
      }
    }
    const spot = hotspotAtPoint(x, y);
    if (!spot) return;
    const used = useSelectedItemOnHotspot(state, spot.id);
    if (used) { act(used); return; }
    const action = HOTSPOT_ACTIONS[spot.id];
    if (action) act(action(state));
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = canvasPointFromEvent(canvas, event);
    const spot = state.panel ? null : hotspotAtPoint(x, y);
    state.hoverHotspotId = spot ? spot.id : null;
    const overButton = pointInsideRect(x, y, JOURNAL_BUTTON)
      || pointInsideRect(x, y, HINT_BUTTON) || pointInsideRect(x, y, RESTART_BUTTON);
    canvas.style.cursor = spot || overButton || state.panel ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = canvasPointFromEvent(canvas, event);
    if (state.panel) handlePanelClick(x, y);
    else handleRoomClick(x, y);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { closePanel(state); return; }
    if (state.panel === 'keypad') {
      if (/^[0-9]$/.test(event.key)) { act(pressKeypadDigit(state, event.key)); return; }
      if (event.key === 'Enter') { act(submitKeypadCode(state)); return; }
      if (event.key === 'Backspace') { act(clearKeypadEntry(state)); return; }
    }
    if (state.panel === 'dial') {
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        act(turnDialWheel(state, Number(event.key) - 1, event.shiftKey ? -1 : 1));
        return;
      }
      if (event.key === 'Enter') { act(submitDialSequence(state)); return; }
    }
    if ((event.key === 'h' || event.key === 'H') && !state.panel) showHintIfUnlocked();
    if (event.key === 'j' || event.key === 'J') {
      if (state.panel === 'journal') closePanel(state);
      else if (!state.panel) act(openJournalPanel(state));
      return;
    }
    if ((event.key === 'r' || event.key === 'R') && state.panel === 'win') restartGame(state);
  });
}
