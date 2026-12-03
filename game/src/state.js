// FUSEBOX UI state: wraps the pure rules game with everything the
// workbench screen needs (typed word, anchor peg, direction, badges).
import { BOARDS } from './boards.js';
import { newGame, applyPlacement, validatePlacement } from './rules.js';

export const ui = {
  boardIndex: 0,
  game: null,
  typed: '',
  anchor: null, // { c, r }
  dir: 'H',
  badge: null, // { text, kind: 'info' | 'error' | 'good' }
  lastReport: null, // last applyPlacement report (for floating readout)
  howtoOpen: false,
  muted: false,
  shake: 0,
};

export function startBoard(index) {
  ui.boardIndex = ((index % BOARDS.length) + BOARDS.length) % BOARDS.length;
  ui.game = newGame(BOARDS[ui.boardIndex]);
  ui.typed = '';
  ui.anchor = null;
  ui.dir = 'H';
  ui.badge = { text: 'TYPE A WORD, CLICK A LIVE PEG, PRESS ENTER TO SOLDER', kind: 'info' };
  ui.lastReport = null;
  ui.howtoOpen = false;
}

export function preview() {
  if (!ui.anchor || ui.typed.length === 0) return null;
  return validatePlacement(ui.game, ui.typed, ui.anchor.c, ui.anchor.r, ui.dir);
}

export function trySolder() {
  if (!ui.anchor) {
    ui.badge = { text: 'CLICK AN ENERGIZED PEG TO ANCHOR THE WORD', kind: 'error' };
    ui.shake += 1;
    return null;
  }
  const res = applyPlacement(ui.game, ui.typed, ui.anchor.c, ui.anchor.r, ui.dir);
  if (!res.ok) {
    ui.badge = { text: res.message, kind: 'error' };
    ui.shake += 1;
    return res;
  }
  ui.lastReport = res;
  ui.typed = '';
  ui.anchor = null;
  if (ui.game.status === 'won') ui.badge = { text: 'CIRCUIT COMPLETE', kind: 'good' };
  else if (ui.game.status === 'meltdown') ui.badge = { text: 'MELTDOWN - HEAT 100%', kind: 'error' };
  else if (ui.game.status === 'blackout') ui.badge = { text: 'BLACKOUT - WORD SPOOL EMPTY', kind: 'error' };
  else if (res.scorches > 0) ui.badge = { text: 'PEG SCORCHED +' + res.volts + 'V +' + res.heatDelta + '% HEAT', kind: 'error' };
  else if (res.relays > 0) ui.badge = { text: 'RELAY ENERGIZED +' + res.volts + 'V', kind: 'good' };
  else ui.badge = { text: 'SOLDERED +' + res.volts + 'V', kind: 'info' };
  return res;
}
