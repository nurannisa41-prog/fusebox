// FUSEBOX rendering: paints the workbench (bezel, PCB pegboard, heat
// meter, wire log, input tray, overlays) from UI state. DOM + CSS only,
// so every letter stays crisp at screenshot thumbnail size.
import { COLS, ROWS, MAX_WORDS, isVowel, key } from './config.js';
import { scoreOf, scoreBreakdown, cellsOf } from './rules.js';
import { ui, preview } from './state.js';

const $ = (id) => document.getElementById(id);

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
  const sparked = ui.lastReport && ui.lastReport.cells
    && ui.lastReport.cells.some((x) => x.c === c && x.r === r)
    && peg && peg.scorched;
  const inner = isFuse
    ? '<span class="fuse-mark">✕</span>'
    : peg
      ? `<span class="letter">${peg.letter}</span>${sparked ? '<span class="sparks"></span>' : ''}`
      : ghost || '<span class="pin"></span>';
  const relayTag = isRelay ? `<span class="relay-tag">${relayLit ? 'RELAY ✓' : 'RELAY'}</span>` : '';
  return `<button type="button" class="${classes.join(' ')}" data-c="${c}" data-r="${r}" aria-label="peg ${c + 1} ${r + 1}">${inner}${relayTag}</button>`;
}

function renderBoard() {
  const game = ui.game;
  let html = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) html += pegHTML(c, r);
  }
  $('board').innerHTML = html;
  $('ground-terminal').classList.toggle('grounded', game.grounded);
  $('ground-label').textContent = game.grounded ? 'GROUND − CONNECTED' : 'GROUND −';
}

function renderHUD() {
  const game = ui.game;
  $('board-name').textContent = game.board.name;
  $('words-left').textContent = `WORDS LEFT ${MAX_WORDS - game.wordsUsed}/${MAX_WORDS}`;
  $('volts').textContent = `${game.volts}V`;
  $('score').textContent = game.status === 'won' ? `${scoreOf(game)} PTS` : '— PTS';
  const leds = document.querySelectorAll('.led');
  leds.forEach((led, i) => {
    led.classList.toggle('lit', game.relaysLit.has(i));
  });
  $('relay-count').textContent = `RELAYS ${game.relaysLit.size}/3`;
  // Heat meter needle: -70deg (0%) .. +70deg (100%)
  const angle = -70 + (Math.min(game.heat, 100) / 100) * 140;
  $('needle').style.transform = `rotate(${angle}deg)`;
  $('heat-value').textContent = `${Math.round(game.heat)}% HEAT`;
  $('heat-value').classList.toggle('danger', game.heat >= 60);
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

function renderLog() {
  const game = ui.game;
  if (game.log.length === 0) {
    $('wire-log').innerHTML = '<div class="log-empty">NO WIRES SOLDERED YET.<br>YOUR FIRST WORD MUST START<br>IN THE LIVE COLUMN.</div>';
    return;
  }
  $('wire-log').innerHTML = game.log.map((e, i) => {
    const pills = e.word.split('').map((ch) => `<span class="pill ${isVowel(ch) ? 'vowel' : 'consonant'}">${ch}</span>`).join('');
    const heat = `${e.heatDelta >= 0 ? '+' : ''}${e.heatDelta}% HEAT`;
    const extra = e.scorches ? ` · ${e.scorches} SCORCHED` : '';
    const relay = e.relays ? ' · RELAY ✓' : '';
    return `<div class="log-row"><span class="log-num">${i + 1}</span><span class="pills">${pills}</span><span class="log-meta">+${e.volts}V · ${heat}${extra}${relay}</span></div>`;
  }).join('');
}

function renderBadge() {
  const badge = $('badge');
  if (ui.badge) {
    badge.textContent = ui.badge.text;
    badge.className = 'badge show ' + ui.badge.kind;
  } else {
    badge.className = 'badge';
  }
  // Floating readout over the last soldered word.
  const floater = $('floater');
  if (ui.lastReport && ui.lastReport.cells && ui.lastReport.cells.length) {
    const cells = ui.lastReport.cells;
    const mid = cells[Math.floor(cells.length / 2)];
    const boardEl = $('board');
    const cellW = boardEl.clientWidth / COLS;
    const cellH = boardEl.clientHeight / ROWS;
    floater.style.left = `${(mid.c + 0.5) * cellW}px`;
    floater.style.top = `${mid.r * cellH - 6}px`;
    const heat = `${ui.lastReport.heatDelta >= 0 ? '+' : ''}${ui.lastReport.heatDelta}% HEAT`;
    const scorch = ui.lastReport.scorches ? ` · ${ui.lastReport.scorches} PEGS SCORCHED` : '';
    floater.textContent = `+${ui.lastReport.volts}V · ${heat}${scorch}`;
    floater.className = 'floater show' + (ui.lastReport.scorches ? ' hot' : '');
  } else {
    floater.className = 'floater';
  }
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
  if (game.status === 'won') {
    $('end-title').textContent = '⚡ CIRCUIT COMPLETE ⚡';
    $('end-title').className = 'end-title win';
    $('end-sub').textContent = `LIVE → GROUND THROUGH ALL 3 RELAYS IN ${game.wordsUsed} WORDS`;
    $('end-rows').innerHTML = scoreBreakdown(game)
      .map(([label, value]) => `<div class="end-row"><span>${label}</span><span>${value >= 0 ? '+' : ''}${value}</span></div>`)
      .join('') + `<div class="end-row total"><span>TOTAL</span><span>${scoreOf(game)} PTS</span></div>`;
  } else {
    $('end-title').textContent = game.status === 'meltdown' ? '🔥 MELTDOWN 🔥' : '🌑 BLACKOUT 🌑';
    $('end-title').className = 'end-title lose';
    $('end-sub').textContent = game.status === 'meltdown'
      ? 'BOARD HEAT HIT 100% — TOO MANY CONSONANTS IN A ROW'
      : 'THE 6-WORD SPOOL RAN OUT BEFORE GROUND';
    $('end-rows').innerHTML = `<div class="end-row"><span>RELAYS LIT</span><span>${game.relaysLit.size}/3</span></div>`
      + `<div class="end-row"><span>GROUND REACHED</span><span>${game.grounded ? 'YES' : 'NO'}</span></div>`
      + `<div class="end-row"><span>HEAT</span><span>${Math.round(game.heat)}%</span></div>`;
  }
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
