// FUSEBOX boot: picks a board from the seed, binds input, and applies
// deterministic screenshot states when ?shot= is present.
import { ui, startBoard, restartShift, stagePlacement } from './state.js';
import { BOARDS } from './boards.js';
import { render } from './render.js';
import { bindInput } from './input.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

startBoard(Number.isFinite(seed) ? seed - 1 : 0);
bindInput();

if (shot === 'cover') {
  // Mid-game peak on BOARD 01: two wires soldered, 2 relays lit, and
  // RUST typed + anchored as a live ghost preview into relay 3 — a word
  // in progress, never a start screen.
  startBoard(0);
  stagePlacement('NUCLEAR', 0, 1, 'H');
  stagePlacement('OCEAN', 2, 0, 'V');
  ui.typed = 'RUST';
  ui.anchor = { c: 6, r: 1 };
  ui.dir = 'V';
  ui.badge = { text: 'ONE RELAY LEFT — SOLDER RUST TO CLOSE THE CIRCUIT', kind: 'good' };
} else if (shot === 'howto') {
  startBoard(0);
  ui.howtoOpen = true;
} else if (shot === 'feedback') {
  // BOARD 02 at the danger moment: GLYPH just scorched a peg and drove
  // heat to 90%; EATER is staged as the winning ghost preview.
  startBoard(1);
  stagePlacement('POWER', 0, 0, 'H');
  stagePlacement('RUSTY', 4, 0, 'V');
  stagePlacement('GLYPH', 2, 4, 'H');
  ui.typed = 'EATER';
  ui.anchor = { c: 2, r: 3 };
  ui.dir = 'H';
  ui.badge = { text: 'PEG SCORCHED +5V +42% HEAT — HEAT 90% · ONE RELAY LEFT', kind: 'error' };
} else if (shot === 'win') {
  // Full shift played through the verified solutions: the campaign
  // ledger grades all 3 boards (par stars + points) from real games.
  restartShift();
  for (let i = 0; i < BOARDS.length; i++) {
    startBoard(i);
    for (const [word, c, r, dir] of BOARDS[i].solution) {
      stagePlacement(word, c, r, dir);
    }
  }
  ui.badge = { text: 'CIRCUIT COMPLETE', kind: 'good' };
}

render();

// Deterministic handle for headless playtests.
window.__fusebox = { ui, startBoard, render };
