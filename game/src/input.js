// FUSEBOX input: keyboard typing, peg clicks, chassis buttons.
import { ui, trySolder, startBoard, replayBoard, restartShift, undo, hint, campaignTotals } from './state.js';
import { render } from './render.js';
import { sfx, setMuted } from './audio.js';

function afterSolder(res) {
  if (!res) { sfx.error(); render(); return; }
  if (!res.ok) { sfx.error(); render(); return; }
  if (res.scorches > 0) sfx.scorch();
  else sfx.solder();
  if (res.relays > 0) setTimeout(() => sfx.relay(), 120);
  if (ui.game.status === 'won') setTimeout(() => sfx.win(), 250);
  if (ui.game.status === 'meltdown' || ui.game.status === 'blackout') setTimeout(() => sfx.lose(), 200);
  render();
}

export function bindInput() {
  document.addEventListener('keydown', (ev) => {
    if (ui.howtoOpen) {
      if (ev.key === 'Escape' || ev.key === 'Enter') { ui.howtoOpen = false; render(); }
      return;
    }
    if (ui.game.status !== 'playing') return;
    if (ev.ctrlKey && (ev.key === 'z' || ev.key === 'Z')) {
      ev.preventDefault();
      if (undo()) sfx.anchor(); else sfx.error();
      render();
    } else if (/^[a-zA-Z]$/.test(ev.key)) {
      if (ui.typed.length < 7) {
        ui.typed += ev.key.toUpperCase();
        sfx.key();
        render();
      }
    } else if (ev.key === 'Backspace') {
      ui.typed = ui.typed.slice(0, -1);
      sfx.key();
      render();
    } else if (ev.key === 'Tab') {
      ev.preventDefault();
      ui.dir = ui.dir === 'H' ? 'V' : 'H';
      sfx.anchor();
      render();
    } else if (ev.key === 'Enter') {
      afterSolder(trySolder());
    } else if (ev.key === 'Escape') {
      ui.typed = '';
      ui.anchor = null;
      render();
    }
  });

  document.getElementById('board').addEventListener('click', (ev) => {
    const btn = ev.target.closest('.peg');
    if (!btn || ui.game.status !== 'playing') return;
    ui.anchor = { c: Number(btn.dataset.c), r: Number(btn.dataset.r) };
    sfx.anchor();
    render();
  });

  document.getElementById('solder-btn').addEventListener('click', () => {
    if (ui.game.status === 'playing') afterSolder(trySolder());
  });
  document.getElementById('hint-btn').addEventListener('click', () => {
    if (ui.game.status !== 'playing') return;
    if (hint()) sfx.anchor(); else sfx.error();
    render();
  });
  document.getElementById('undo-btn').addEventListener('click', () => {
    if (ui.game.status !== 'playing') return;
    if (undo()) sfx.anchor(); else sfx.error();
    render();
  });
  document.getElementById('dir-toggle').addEventListener('click', () => {
    ui.dir = ui.dir === 'H' ? 'V' : 'H';
    sfx.anchor();
    render();
  });
  document.getElementById('howto-btn').addEventListener('click', () => {
    ui.howtoOpen = true;
    render();
  });
  document.getElementById('play-btn').addEventListener('click', () => {
    ui.howtoOpen = false;
    render();
  });
  document.getElementById('next-btn').addEventListener('click', () => {
    if (campaignTotals().complete) restartShift();
    else startBoard(ui.boardIndex + 1);
    render();
  });
  document.getElementById('replay-btn').addEventListener('click', () => {
    replayBoard();
    render();
  });
  document.getElementById('sound-btn').addEventListener('click', (ev) => {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    ev.currentTarget.textContent = ui.muted ? 'SOUND OFF' : 'SOUND ON';
  });
}
