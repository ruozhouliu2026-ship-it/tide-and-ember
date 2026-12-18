// Synthesized sound: no audio files, just WebAudio oscillators and noise.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.max(1, a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const g = a.createGain(); g.gain.value = gain;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.05); },
  draw() { noise(0.12, 0.03); tone(520, 0.08, 'sine', 0.03, 780); },
  play() { tone(196, 0.18, 'triangle', 0.14, 392); noise(0.1, 0.04); },
  spell() { tone(880, 0.25, 'sine', 0.1, 1760); tone(1320, 0.3, 'sine', 0.06, 2200, 0.05); },
  hit() { noise(0.16, 0.14); tone(110, 0.16, 'square', 0.08, 55); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.09, 110); },
  freeze() { tone(1560, 0.3, 'sine', 0.07, 2340); },
  turn() { tone(392, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, null, i * 0.13)); },
  loss() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.16)); },
  error() { tone(160, 0.12, 'square', 0.05, 120); },
};
