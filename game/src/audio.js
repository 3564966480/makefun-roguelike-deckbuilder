// Tiny WebAudio synth: every sound is a few oscillators, no audio files.
// The context is created lazily on the first user gesture, so the game is
// silent (and error-free) until the player clicks or presses a key.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.06); },
  draw() { noise(0.09, 0.05, 0, 2400); },
  play() { tone(420, 0.1, 'triangle', 0.09, 640); noise(0.08, 0.04, 0, 3000); },
  hit() { noise(0.14, 0.16, 0, 900); tone(150, 0.14, 'square', 0.07, 70); },
  heavyHit() { noise(0.22, 0.2, 0, 700); tone(110, 0.24, 'square', 0.1, 45); },
  block() { tone(240, 0.12, 'triangle', 0.1, 180); noise(0.06, 0.05, 0, 4000); },
  burn() { noise(0.3, 0.09, 0, 1600); tone(300, 0.3, 'sawtooth', 0.03, 520); },
  hurt() { tone(220, 0.18, 'sawtooth', 0.08, 110); },
  heal() { tone(523, 0.16, 'sine', 0.08); tone(784, 0.22, 'sine', 0.08, null, 0.1); },
  gold() { tone(1175, 0.09, 'triangle', 0.07); tone(1568, 0.14, 'triangle', 0.07, null, 0.07); },
  power() { tone(392, 0.25, 'triangle', 0.09); tone(587, 0.3, 'triangle', 0.09, null, 0.12); },
  turn() { tone(330, 0.09, 'triangle', 0.06, 440); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.18)); },
  boss() { tone(98, 0.7, 'sawtooth', 0.1, 65); tone(147, 0.7, 'sawtooth', 0.06, 98, 0.05); },
};
