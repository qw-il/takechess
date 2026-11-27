/** Tiny synthesized sound kit (WebAudio, no asset files). */
import { useStore } from '../state/store';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!useStore.getState().settings.sound) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  return buf;
}

function knock(c: AudioContext, t: number, freq: number, gain: number, dur = 0.08) {
  // Wooden "tock": filtered noise burst + short sine thump.
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq * 4;
  bp.Q.value = 3;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t);

  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
  const og = c.createGain();
  og.gain.setValueAtTime(gain * 0.8, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.2);
  o.connect(og).connect(c.destination);
  o.start(t);
  o.stop(t + dur * 1.3);
}

function tone(c: AudioContext, t: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  move() {
    const c = ac();
    if (c) knock(c, c.currentTime, 220, 0.5);
  },
  capture() {
    const c = ac();
    if (!c) return;
    knock(c, c.currentTime, 160, 0.7, 0.1);
    knock(c, c.currentTime + 0.045, 280, 0.35, 0.06);
  },
  check() {
    const c = ac();
    if (!c) return;
    knock(c, c.currentTime, 220, 0.4);
    tone(c, c.currentTime + 0.02, 880, 0.18, 0.12, 'triangle');
    tone(c, c.currentTime + 0.1, 1175, 0.2, 0.1, 'triangle');
  },
  shatter() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.9);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(6000, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.9);
    const g = c.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(lp).connect(g).connect(c.destination);
    src.start(t);
    for (let i = 0; i < 9; i++) knock(c, t + 0.05 + Math.random() * 0.5, 300 + Math.random() * 900, 0.25 * Math.random() + 0.08, 0.05);
    tone(c, t, 70, 0.6, 0.5, 'sine');
  },
  good() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => tone(c, t + i * 0.06, f, 0.3, 0.08, 'triangle'));
  },
  brilliant() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => tone(c, t + i * 0.07, f, 0.4, 0.08, 'sine'));
  },
  bad() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    tone(c, t, 196, 0.22, 0.12, 'sawtooth');
    tone(c, t + 0.12, 155.56, 0.3, 0.1, 'sawtooth');
  },
  notify() {
    const c = ac();
    if (c) tone(c, c.currentTime, 740, 0.15, 0.08, 'triangle');
  },
  gameEnd() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    [392, 523.25].forEach((f, i) => tone(c, t + i * 0.12, f, 0.5, 0.1, 'triangle'));
  },
};
