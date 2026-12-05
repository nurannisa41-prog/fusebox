// FUSEBOX rendering: paints the workbench (bezel, PCB pegboard, heat
// bar, wire log, input tray, ledger pages) from UI state. DOM + CSS
// only, so every letter stays crisp at screenshot thumbnail size.
import { COLS, ROWS, MAX_WORDS, isVowel, key } from './config.js';
import { BOARDS, parOf } from './boards.js';
import { scoreOf, scoreBreakdown, cellsOf } from './rules.js';
import { ui, preview, campaignTotals } from './state.js';

const $ = (id) => document.getElementById(id);

// Copper trace segments per peg, rebuilt each render from the wire log:
// each soldered word is a physical copper run through its cells, with
// stubs to the LIVE rail (first column) and GROUND rail (last column).
let traceDirs = new Map();
function buildTraces(game) {
  traceDirs = new Map();
  const add = (c, r, d) => {
    const k = key(c, r);
    if (!traceDirs.has(k)) traceDirs.set(k, new Set());
    traceDirs.get(k).add(d);
  };
  for (const e of game.log) {
    if (!e.cells) continue;
    e.cells.forEach((cell, i) => {
      if (i > 0) {
        const p = e.cells[i - 1];
        add(cell.c, cell.r, p.c < cell.c ? 'l' : p.c > cell.c ? 'r' : p.r < cell.r ? 'u' : 'd');
        add(p.c, p.r, p.c < cell.c ? 'r' : p.c > cell.c ? 'l' : p.r < cell.r ? 'd' : 'u');
      }
      if (cell.c === 0) add(cell.c, cell.r, 'l');
      if (cell.c === COLS - 1) add(cell.c, cell.r, 'r');
    });
  }
}

function pegHTML(c, r) {
  const game = ui.game;
  const k = key(c, r);
  const peg = game.pegs.get(k);
  const isRelay = game.board.relays.some(([rc, rr]) => rc === c && rr === r);
  const relayIdx = game.board.relays.findIndex(([rc, rr]) => rc === c && rr === r);
  const relayLit = relayIdx >= 0 && game.relaysLit.has(relayIdx);
  const isFuse = game.board.fuses.some(([fc, fr]) => fc === c && fr === r);
  const classes = ['peg'];
  if (isRelay) classes.push('relay');
  if (relayLit) classes.push('relay-lit');
  if (isFuse) classes.push('fuse');
  if (peg) {
    classes.push('soldered');
    classes.push(isVowel(peg.letter) ? 'vowel' : 'consonant');
    if (peg.scorched) classes.push('scorched');
  }
  if (ui.anchor && ui.anchor.c === c && ui.anchor.r === r) classes.push('anchor');
  // Preview ghost
  let ghost = '';
  const pv = preview();
  if (pv && ui.typed.length > 0) {
    const cells = cellsOf(ui.typed, ui.anchor.c, ui.anchor.r, ui.dir);
    const cell = cells.find((x) => x.c === c && x.r === r);
    if (cell) {
      classes.push(pv.ok ? 'ghost-ok' : 'ghost-bad');
      if (!peg) ghost = `<span class="ghost-letter">${cell.letter}</span>`;
    }
  }
  const dirs = traceDirs.get(k);
  const traces = dirs
    ? [...dirs].map((d) => `<span class="trace t-${d}"></span>`).join('') + '<span class="trace-c"></span>'
    : '';
  const inner = isFuse
    ? '<span class="fuse-mark">✕</span>'
    : peg
      ? `${traces}<span class="letter">${peg.letter}</span>`
      : ghost || '<span class="pin"></span>';
  const relayTag = isRelay ? `<span class="relay-tag">${relayLit ? 'RELAY ✓' : 'RELAY'}</span>` : '';
  return `<button type="button" class="${classes.join(' ')}" data-c="${c}" data-r="${r}" aria-label="peg ${c + 1} ${r + 1}">${inner}${relayTag}</button>`;
}

function renderBoard() {
  const game = ui.game;
  document.body.dataset.board = String(game.board.id);
  // Heat-danger state: at 80%+ the whole board frame alerts red, so the
  // danger moment reads at thumbnail scale, not just on the heat bar.
  document.body.classList.toggle('danger', game.heat >= 80);
  buildTraces(game);
  let html = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) html += pegHTML(c, r);
  }
  $('board').innerHTML = html;
  // GROUND reads CONNECTED only when the circuit is complete (wire on the
  // ground rail AND all 3 relays lit). A wire that reached the rail early
  // shows amber STANDBY, so the terminal never contradicts the relay LEDs.
  const complete = game.grounded && game.relaysLit.size === game.board.relays.length;
  const term = $('ground-terminal');
  term.classList.toggle('grounded', complete);
  term.classList.toggle('standby', game.grounded && !complete);
  $('ground-label').textContent = complete
    ? 'GROUND − CONNECTED'
    : game.grounded ? 'GROUND − STANDBY' : 'GROUND −';
}

function starsHTML(stars) {
  let html = '';
  for (let i = 0; i < 3; i++) {
    html += i < stars ? '★' : '<span class="dim">☆</span>';
  }
  return html;
}

function renderHUD() {
  const game = ui.game;
  $('board-name').textContent = game.board.name;
  document.querySelectorAll('.board-chip').forEach((chip, i) => {
    chip.classList.toggle('active', i === ui.boardIndex);
    const result = ui.campaign[i];
    const base = `0${i + 1} ${BOARDS[i].name.split('· ')[1]}`;
    chip.innerHTML = result
      ? `${base} <span class="chip-stars">${'★'.repeat(result.stars)}</span>`
      : base;
  });
  $('words-left').textContent = `${MAX_WORDS - game.wordsUsed}/${MAX_WORDS}`;
  const par = parOf(game.board);
  $('par-value').textContent = `PAR ${par}`;
  // Star pace: what the grade would be if the circuit closed this word.
  const paceStars = game.wordsUsed < par ? 3 : game.wordsUsed < par + 1 ? 2 : 1;
  $('par-stars').innerHTML = game.status === 'playing'
    ? `${starsHTML(paceStars)} PACE`
    : `${starsHTML(ui.campaign[ui.boardIndex]?.stars ?? 0)} EARNED`;
  $('volts').textContent = `${game.volts}V`;
  $('score').textContent = game.status === 'won' ? `${scoreOf(game)} PTS` : '— PTS';
  const leds = document.querySelectorAll('.led');
  leds.forEach((led, i) => {
    led.classList.toggle('lit', game.relaysLit.has(i));
  });
  $('relay-count').textContent = `RELAYS ${game.relaysLit.size}/3`;
  const heat = Math.round(game.heat);
  $('heat-value').textContent = `${heat}%`;
  $('heat-value').classList.toggle('danger', game.heat >= 60);
  $('heat-fill').style.height = `${Math.min(game.heat, 100)}%`;
}

function renderTray() {
  const slots = [];
  for (let i = 0; i < 7; i++) {
    const ch = ui.typed[i] || '';
    const cls = ch ? (isVowel(ch) ? 'slot vowel' : 'slot consonant') : 'slot';
    slots.push(`<span class="${cls}">${ch || '·'}</span>`);
  }
  $('tray-slots').innerHTML = slots.join('');
  $('dir-toggle').textContent = ui.dir === 'H' ? 'ACROSS →' : 'DOWN ↓';
  const pv = preview();
  const hint = $('preview-hint');
  if (!ui.typed) hint.textContent = 'TYPE A 4-7 LETTER WORD';
  else if (!ui.anchor) hint.textContent = 'CLICK AN ENERGIZED PEG TO ANCHOR';
  else if (pv && pv.ok) hint.textContent = 'READY — ENTER TO SOLDER';
  else if (pv) hint.textContent = pv.message;
  hint.className = 'preview-hint' + (pv && pv.ok ? ' ok' : pv ? ' bad' : '');
}

function wordPills(word) {
  return `<span class="ledger-word">${word.split('').map((ch) => `<span class="pill ${isVowel(ch) ? 'vowel' : 'consonant'}">${ch}</span>`).join('')}</span>`;
}

function renderLog() {
  const game = ui.game;
  if (game.log.length === 0) {
    $('wire-log').innerHTML = '<div class="log-empty">NO WIRES SOLDERED YET.<br>YOUR FIRST WORD MUST START<br>IN THE LIVE COLUMN.</div>';
    return;
  }
  const last = game.log.length - 1;
  $('wire-log').innerHTML = game.log.map((e, i) => {
    const pills = e.word.split('').map((ch) => `<span class="pill ${isVowel(ch) ? 'vowel' : 'consonant'}">${ch}</span>`).join('');
    const heat = `${e.heatDelta >= 0 ? '+' : ''}${e.heatDelta}% HEAT`;
    const extra = e.scorches ? ` · ${e.scorches} SCORCHED` : '';
    const relay = e.relays ? ' · RELAY ✓' : '';
    const cls = i === last && ui.lastReport ? 'log-row latest' : 'log-row';
    return `<div class="${cls}"><span class="log-num">${i + 1}</span><span class="pills">${pills}</span><span class="log-meta">+${e.volts}V · ${heat}${extra}${relay}</span></div>`;
  }).join('');
}

function renderBadge() {
  const badge = $('badge');
  if (ui.badge) {
    badge.textContent = ui.badge.text;
    badge.className = 'badge ' + ui.badge.kind;
  } else {
    badge.textContent = 'SOLDER WORDS TO CLOSE THE CIRCUIT';
    badge.className = 'badge info';
  }
}

function ledgerHTML() {
  const totals = campaignTotals();
  const rows = BOARDS.map((board, i) => {
    const result = ui.campaign[i];
    if (!result) {
      return `<div class="ledger-row pending"><span class="ledger-board">${board.name}</span><span class="ledger-words"></span><span class="ledger-meta">PAR ${parOf(board)} · NOT WIRED YET</span><span class="ledger-stars">${starsHTML(0)}</span><span class="ledger-pts">— PTS</span></div>`;
    }
    const words = result.wordsList.map(wordPills).join('');
    return `<div class="ledger-row done"><span class="ledger-board">${board.name}</span><span class="ledger-words">${words}</span><span class="ledger-meta">${result.words}/${result.par} WORDS · ${result.heat}% HEAT</span><span class="ledger-stars">${starsHTML(result.stars)}</span><span class="ledger-pts">${result.score} PTS</span></div>`;
  }).join('');
  const total = `<div class="ledger-total"><span>SHIFT TOTAL</span><span>${totals.stars}/${totals.maxStars} ★</span><span>${totals.score} PTS</span></div>`;
  return rows + total;
}

function renderOverlays() {
  $('howto-overlay').classList.toggle('open', ui.howtoOpen);
  const end = $('end-overlay');
  const game = ui.game;
  if (game.status === 'playing') {
    end.classList.remove('open');
    return;
  }
  end.classList.add('open');
  const page = end.querySelector('.end-page');
  const totals = campaignTotals();
  if (game.status === 'won') {
    page.classList.remove('lose-page');
    const result = ui.campaign[ui.boardIndex];
    $('end-title').textContent = totals.complete ? '⚡ SHIFT COMPLETE ⚡' : '⚡ CIRCUIT COMPLETE ⚡';
    $('end-title').className = 'end-title win';
    $('end-sub').textContent = totals.complete
      ? `ALL 3 BOARDS WIRED — ${totals.stars}/${totals.maxStars} STARS · ${totals.score} PTS`
      : `LIVE → GROUND THROUGH ALL 3 RELAYS IN ${game.wordsUsed} WORDS · PAR ${parOf(game.board)} · ${result ? result.stars : 0} STARS`;
    $('end-rows').innerHTML = scoreBreakdown(game)
      .map(([label, value]) => `<div class="end-row"><span>${label}</span><span>${value >= 0 ? '+' : ''}${value}</span></div>`)
      .join('') + `<div class="end-row total"><span>TOTAL</span><span>${scoreOf(game)} PTS</span></div>`;
    $('next-btn').textContent = totals.complete ? 'REPLAY SHIFT ↺' : 'NEXT BOARD →';
  } else {
    page.classList.add('lose-page');
    $('end-title').textContent = game.status === 'meltdown' ? '🔥 MELTDOWN 🔥' : '🌑 BLACKOUT 🌑';
    $('end-title').className = 'end-title lose';
    $('end-sub').textContent = game.status === 'meltdown'
      ? 'BOARD HEAT HIT 100% — TOO MANY CONSONANTS IN A ROW'
      : 'THE 6-WORD SPOOL RAN OUT BEFORE GROUND';
    $('end-rows').innerHTML = `<div class="end-row"><span>RELAYS LIT</span><span>${game.relaysLit.size}/3</span></div>`
      + `<div class="end-row"><span>GROUND REACHED</span><span>${game.grounded ? 'YES' : 'NO'}</span></div>`
      + `<div class="end-row"><span>HEAT</span><span>${Math.round(game.heat)}%</span></div>`;
    $('next-btn').textContent = 'NEXT BOARD →';
  }
  $('ledger-rows').innerHTML = ledgerHTML();
}

export function render() {
  renderBoard();
  renderHUD();
  renderTray();
  renderLog();
  renderBadge();
  renderOverlays();
  document.body.classList.toggle('shake', ui.shake > 0 && ui.shake % 2 === 1);
}
