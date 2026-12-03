// FUSEBOX sound: tiny Web Audio synth (relay clicks, solder zap, sparks).
// No audio files, no network. Context is created on first user gesture.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise(dur, gain, freq) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export function setMuted(value) {
  muted = value;
}

export const sfx = {
  key() { tone(880, 0.03, 'square', 0.04); },
  anchor() { tone(520, 0.05, 'square', 0.06); },
  solder() { noise(0.12, 0.12, 3200); tone(220, 0.14, 'sawtooth', 0.05, 90); },
  relay() { tone(1180, 0.09, 'sine', 0.09); setTimeout(() => tone(1560, 0.12, 'sine', 0.08), 70); },
  error() { tone(140, 0.16, 'square', 0.08, 90); noise(0.08, 0.06, 900); },
  scorch() { noise(0.2, 0.14, 2400); tone(320, 0.2, 'sawtooth', 0.06, 60); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 90)); },
  lose() { tone(300, 0.5, 'sawtooth', 0.08, 50); },
};
