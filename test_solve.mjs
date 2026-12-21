// test_solve.mjs — proves the escape room is solvable and its locks refuse
// wrong answers, by playing the pure logic modules exactly as a player would.
// Run: node test_solve.mjs

import {
  createGameState, inspectDesk, inspectBookshelf, openKeypadPanel, pressKeypadDigit,
  submitKeypadCode, inspectCabinet, shineTorchOnRug, openDialPanel, turnDialWheel,
  submitDialSequence, searchDrawer, forgeBrassKey, useBrassKeyOnDoor, closePanel,
  tickGameClock,
} from './game/src/state.js';
import { deriveKeypadCodeFromBooks, deriveDialSequenceFromRug } from './game/src/puzzles.js';
import { isHintUnlocked, currentHintText, STALL_MS_BEFORE_HINT } from './game/src/hints.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name}`); }
}

// The clue derivations themselves.
check('keypad code derives from season spines as 7391', deriveKeypadCodeFromBooks() === '7391');
check('dial sequence derives from the rug as STAR MOON EYE',
  deriveDialSequenceFromRug().join(',') === 'STAR,MOON,EYE');

// A wrong keypad code is refused and the lock stays shut.
{
  const s = createGameState();
  inspectDesk(s); closePanel(s);
  openKeypadPanel(s);
  for (const d of ['1', '2', '3', '4']) pressKeypadDigit(s, d);
  const result = submitKeypadCode(s);
  check('wrong keypad code is rejected', result.accepted === false && s.locks.keypad.open === false);
  check('cabinet refuses before Lock 1 opens', inspectCabinet(s).refused === true);
}

// The dial refuses a wrong sequence; the brass lock refuses an empty hand.
{
  const s = createGameState();
  inspectDesk(s); closePanel(s);
  inspectBookshelf(s); closePanel(s);
  openKeypadPanel(s);
  for (const d of ['7', '3', '9', '1']) pressKeypadDigit(s, d);
  submitKeypadCode(s);
  inspectCabinet(s); closePanel(s);
  shineTorchOnRug(s); closePanel(s);
  openDialPanel(s);
  turnDialWheel(s, 0, 1); // SUN -> LEAF: not the rug's order
  const dialResult = submitDialSequence(s);
  check('wrong dial sequence is rejected', dialResult.accepted === false && s.locks.dial.open === false);
  check('drawer refuses before Lock 2 opens', searchDrawer(s).refused === true);
  check('brass lock refuses before the key is found', useBrassKeyOnDoor(s).refused === true);
  check('forging refuses with only one key half', forgeBrassKey(s).refused === true);
}

// The hint stays locked while the player makes progress, and unlocks after a stall.
{
  const s = createGameState();
  check('hint is locked at the start', isHintUnlocked(s) === false && currentHintText(s) === null);
  tickGameClock(s, STALL_MS_BEFORE_HINT - 1000);
  check('hint still locked just before the stall limit', isHintUnlocked(s) === false);
  tickGameClock(s, 2000);
  check('hint unlocks after 45s without progress', isHintUnlocked(s) === true && typeof currentHintText(s) === 'string');
  inspectDesk(s); // progress resets the stall clock
  check('progress locks the hint again', isHintUnlocked(s) === false);
}

// The full solve chain, start to escape, in the order the clues demand.
{
  const s = createGameState();
  inspectDesk(s); closePanel(s);
  check('desk note is in the inventory', s.inventory.includes('desk-note'));
  inspectBookshelf(s); closePanel(s);
  openKeypadPanel(s);
  for (const d of deriveKeypadCodeFromBooks()) pressKeypadDigit(s, d);
  check('derived keypad code opens Lock 1', submitKeypadCode(s).accepted === true);
  inspectCabinet(s); closePanel(s);
  check('cabinet yields torch and key bow', s.inventory.includes('uv-torch') && s.inventory.includes('key-bow'));
  shineTorchOnRug(s); closePanel(s);
  check('torch reveals the rug symbols', s.rugRevealedByUv === true);
  openDialPanel(s);
  // Turn each wheel from its start (SUN, WAVE, LEAF) to the rug's order.
  const target = deriveDialSequenceFromRug();
  const symbols = ['STAR', 'MOON', 'EYE', 'WAVE', 'SUN', 'LEAF'];
  target.forEach((want, wheel) => {
    let guard = 0;
    while (s.locks.dial.wheels[wheel] !== want && guard++ < 12) turnDialWheel(s, wheel, 1);
  });
  check('dial wheels reach the rug order', s.locks.dial.wheels.join(',') === 'STAR,MOON,EYE');
  check('correct dial sequence opens Lock 2', submitDialSequence(s).accepted === true);
  searchDrawer(s); closePanel(s);
  check('drawer yields the key shaft', s.inventory.includes('key-shaft'));
  forgeBrassKey(s); closePanel(s);
  check('two halves forge the brass key', s.inventory.includes('brass-key'));
  const win = useBrassKeyOnDoor(s);
  check('brass key opens Lock 3 and the archivist escapes',
    win.accepted === true && s.escaped === true && s.panel === 'win' && s.stage === 'escaped');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
