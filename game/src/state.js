// FUSEBOX UI state: wraps the pure rules game with everything the
// workbench screen needs (typed word, anchor peg, direction, badges),
// plus the 3-board campaign ledger, undo history, and solution hints.
import { BOARDS, parOf, starsFor } from './boards.js';
import { newGame, applyPlacement, validatePlacement, scoreOf } from './rules.js';

export const ui = {
  boardIndex: 0,
  game: null,
  typed: '',
  anchor: null, // { c, r }
  dir: 'H',
  badge: null, // { text, kind: 'info' | 'error' | 'good' }
  lastReport: null, // last applyPlacement report (highlights its log row)
  howtoOpen: false,
  muted: false,
  shake: 0,
  history: [], // undo snapshots of the rules game, oldest first
  // Campaign ledger: one result per board once won, else null.
  // result: { words, par, stars, score, volts, heat }
  campaign: BOARDS.map(() => null),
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
  ui.history = [];
}

// Replay the current board from scratch; its campaign result is cleared
// so the ledger never claims a win the player just threw away.
export function replayBoard() {
  ui.campaign[ui.boardIndex] = null;
  startBoard(ui.boardIndex);
}

// Fresh 3-board shift: clear every ledger row and start at board 1.
export function restartShift() {
  ui.campaign = BOARDS.map(() => null);
  startBoard(0);
}

export function preview() {
  if (!ui.anchor || ui.typed.length === 0) return null;
  return validatePlacement(ui.game, ui.typed, ui.anchor.c, ui.anchor.r, ui.dir);
}

function snapshot(game) {
  return {
    pegs: new Map([...game.pegs].map(([k, v]) => [k, { ...v }])),
    relaysLit: new Set(game.relaysLit),
    vowelRelays: game.vowelRelays,
    heat: game.heat,
    volts: game.volts,
    wordsUsed: game.wordsUsed,
    log: [...game.log],
    status: game.status,
    grounded: game.grounded,
  };
}

// Record a win into the campaign ledger. Called exactly once per win,
// from trySolder (live play) or the screenshot stager (played solutions).
export function recordWin() {
  const game = ui.game;
  if (game.status !== 'won') return null;
  const board = BOARDS[ui.boardIndex];
  const result = {
    words: game.wordsUsed,
    par: parOf(board),
    stars: starsFor(board, game.wordsUsed),
    score: scoreOf(game),
    volts: game.volts,
    heat: Math.round(game.heat),
    wordsList: game.log.map((e) => e.word),
  };
  ui.campaign[ui.boardIndex] = result;
  return result;
}

export function campaignTotals() {
  const done = ui.campaign.filter(Boolean);
  return {
    boardsDone: done.length,
    stars: done.reduce((sum, r) => sum + r.stars, 0),
    maxStars: BOARDS.length * 3,
    score: done.reduce((sum, r) => sum + r.score, 0),
    complete: done.length === BOARDS.length,
  };
}

// Screenshot staging helper: applies a placement through the same
// history + win-recording path as live play, so a staged frame shows
// exactly the state a player would reach by soldering those words.
export function stagePlacement(word, c, r, dir) {
  const before = snapshot(ui.game);
  const res = applyPlacement(ui.game, word, c, r, dir);
  if (res.ok) {
    ui.history.push(before);
    ui.lastReport = res;
    if (ui.game.status === 'won') recordWin();
  }
  return res;
}

export function trySolder() {
  if (!ui.anchor) {
    ui.badge = { text: 'CLICK AN ENERGIZED PEG TO ANCHOR THE WORD', kind: 'error' };
    ui.shake += 1;
    return null;
  }
  const before = snapshot(ui.game);
  const res = applyPlacement(ui.game, ui.typed, ui.anchor.c, ui.anchor.r, ui.dir);
  if (!res.ok) {
    ui.badge = { text: res.message, kind: 'error' };
    ui.shake += 1;
    return res;
  }
  ui.history.push(before);
  ui.lastReport = res;
  ui.typed = '';
  ui.anchor = null;
  if (ui.game.status === 'won') {
    recordWin();
    ui.badge = { text: 'CIRCUIT COMPLETE', kind: 'good' };
  } else if (ui.game.status === 'meltdown') ui.badge = { text: 'MELTDOWN - HEAT 100%', kind: 'error' };
  else if (ui.game.status === 'blackout') ui.badge = { text: 'BLACKOUT - WORD SPOOL EMPTY', kind: 'error' };
  else if (res.scorches > 0) ui.badge = { text: 'PEG SCORCHED +' + res.volts + 'V +' + res.heatDelta + '% HEAT', kind: 'error' };
  else if (res.relays > 0) ui.badge = { text: 'RELAY ENERGIZED +' + res.volts + 'V', kind: 'good' };
  else ui.badge = { text: 'SOLDERED +' + res.volts + 'V', kind: 'info' };
  return res;
}

// Take back the last soldered word. Restores the exact pre-solder game
// state (pegs, heat, relays, log), so the wire log and the board can
// never disagree after an undo.
export function undo() {
  if (ui.game.status !== 'playing') return false;
  const snap = ui.history.pop();
  if (!snap) {
    ui.badge = { text: 'NOTHING TO UNDO', kind: 'error' };
    ui.shake += 1;
    return false;
  }
  Object.assign(ui.game, snap);
  ui.typed = '';
  ui.anchor = null;
  ui.lastReport = null;
  ui.badge = { text: 'UNDO — LAST WIRE REMOVED', kind: 'info' };
  return true;
}

// Hint: stage the next word of the board's verified solution that is
// not fully soldered yet. Only verified solution words are ever shown;
// if the player's wires block every remaining solution step, say so
// instead of inventing a move.
export function hint() {
  if (ui.game.status !== 'playing') return false;
  const board = BOARDS[ui.boardIndex];
  for (const [word, c, r, dir] of board.solution) {
    const check = validatePlacement(ui.game, word, c, r, dir);
    if (check.ok) {
      ui.typed = word;
      ui.anchor = { c, r };
      ui.dir = dir;
      ui.badge = { text: 'HINT — SOLDER ' + word + ' TO STAY ON PAR', kind: 'info' };
      return true;
    }
  }
  ui.badge = { text: 'NO PAR LINE FROM HERE — UNDO OR REPLAY', kind: 'error' };
  ui.shake += 1;
  return false;
}
