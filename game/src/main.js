// FUSEBOX boot: picks a board from the seed, binds input, and applies
// deterministic screenshot states when ?shot= is present.
import { ui, startBoard } from './state.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { applyPlacement } from './rules.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

startBoard(Number.isFinite(seed) ? seed - 1 : 0);
bindInput();

function solder(word, c, r, dir) {
  return applyPlacement(ui.game, word, c, r, dir);
}

if (shot === 'cover') {
  // Mid-game peak: two glowing words, 2 relays lit, RUST previewed into relay 3.
  startBoard(0);
  solder('NUCLEAR', 0, 1, 'H');
  solder('OCEAN', 2, 0, 'V');
  ui.lastReport = null;
  ui.typed = 'RUST';
  ui.anchor = { c: 6, r: 1 };
  ui.dir = 'V';
  ui.badge = { text: 'ONE RELAY LEFT — SOLDER RUST TO CLOSE THE CIRCUIT', kind: 'good' };
} else if (shot === 'howto') {
  startBoard(0);
  ui.howtoOpen = true;
} else if (shot === 'feedback') {
  // RHYTHMS just soldered: two scorched pegs, heat needle in the warning zone.
  startBoard(0);
  const res = solder('RHYTHMS', 0, 2, 'H');
  ui.lastReport = res;
  ui.badge = { text: 'PEG SCORCHED +7V +66% HEAT', kind: 'error' };
} else if (shot === 'win') {
  startBoard(0);
  solder('NUCLEAR', 0, 1, 'H');
  solder('OCEAN', 2, 0, 'V');
  const res = solder('RUST', 6, 1, 'V');
  ui.lastReport = res;
  ui.badge = { text: 'CIRCUIT COMPLETE', kind: 'good' };
}

render();

// Deterministic handle for headless playtests.
window.__fusebox = { ui, startBoard, render };
