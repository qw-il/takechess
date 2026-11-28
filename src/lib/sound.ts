/**
 * Synthesized sound kit (WebAudio, no asset files).
 *
 * Board sounds are modelled as a weighted wooden piece landing on a board:
 *   body  – a short pitched "thock" (sine with a fast pitch drop)
 *   wood  – a resonant partial that gives the hollow, woody colour
 *   click – a band-passed noise transient (the felt/edge contact)
 * Everything runs through a gentle compressor and a small synthetic room
 * reverb, and each hit is slightly randomized so repeated moves never sound
 * machine-gunned.
 */
import { useStore } from '../state/store';

let ctx: AudioContext | null = null;
let dry: GainNode | null = null;
let wet: GainNode | null = null;
let noise: AudioBuffer | null = null;
const MASTER_GAIN = 1.1;

function makeImpulse(c: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function ac(): AudioContext | null {
  const st = useStore.getState().settings;
  if (!st.sound) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)({ latencyHint: 'interactive' });
      // Plain gain staging (predictable loudness) with a limiter only as a safety net.
      const master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.08;
      master.connect(limiter).connect(ctx.destination);
      const comp = master;
      dry = ctx.createGain();
      dry.connect(comp);
      const verb = ctx.createConvolver();
      verb.buffer = makeImpulse(ctx, 0.9, 3.2);
      wet = ctx.createGain();
      wet.gain.value = 0.22;
      wet.connect(verb).connect(comp);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (dry) dry.gain.value = Math.max(0, Math.min(1, st.volume ?? 0.8));
    return ctx;
  } catch {
    return null;
  }
}

/** Unlock audio on the first user gesture so the very first move isn't silent or late. */
export function primeAudio() {
  const once = () => {
    ac();
    window.removeEventListener('pointerdown', once);
    window.removeEventListener('keydown', once);
  };
  window.addEventListener('pointerdown', once);
  window.addEventListener('keydown', once);
}

/** Route a node to the dry bus and (scaled) to the reverb. */
function out(node: AudioNode, reverb = 0.25) {
  node.connect(dry!);
  if (reverb > 0) {
    const send = ctx!.createGain();
    send.gain.value = reverb;
    node.connect(send).connect(wet!);
  }
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noiseHit(c: AudioContext, t: number, type: BiquadFilterType, freq: number, q: number, peak: number, decay: number, reverb = 0.2) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = rand(0.9, 1.1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  env(g, t, peak, 0.001, decay);
  src.connect(f).connect(g);
  out(g, reverb);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.05);
}

function tone(c: AudioContext, t: number, freq: number, peak: number, attack: number, decay: number, type: OscillatorType = 'sine', reverb = 0.3, glideTo?: number) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + attack + decay * 0.6);
  const g = c.createGain();
  env(g, t, peak, attack, decay);
  o.connect(g);
  out(g, reverb);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

/** One wooden piece landing on the board. */
function thock(c: AudioContext, t: number, opts: { pitch?: number; weight?: number; bright?: number } = {}) {
  const pitch = (opts.pitch ?? 1) * rand(0.95, 1.06);
  const w = (opts.weight ?? 1) * rand(0.9, 1.05);
  const bright = (opts.bright ?? 1) * rand(0.92, 1.08);
  // body
  tone(c, t, 210 * pitch, 0.5 * w, 0.002, 0.11, 'sine', 0.18, 95 * pitch);
  // hollow wood resonance
  tone(c, t, 620 * pitch, 0.16 * w, 0.001, 0.05, 'triangle', 0.25);
  tone(c, t, 1240 * pitch * rand(0.98, 1.03), 0.05 * w, 0.001, 0.03, 'sine', 0.2);
  // contact click
  noiseHit(c, t, 'bandpass', 2300 * bright, 1.4, 0.32 * w, 0.028, 0.25);
  // tiny high "tick" for crispness
  noiseHit(c, t, 'highpass', 6500 * bright, 0.7, 0.07 * w, 0.01, 0.1);
}

function marimba(c: AudioContext, t: number, freq: number, peak: number, reverb = 0.45) {
  tone(c, t, freq, peak, 0.004, 0.45, 'sine', reverb);
  tone(c, t, freq * 4, peak * 0.18, 0.002, 0.08, 'sine', reverb);
  tone(c, t, freq * 10, peak * 0.05, 0.001, 0.03, 'sine', reverb * 0.5);
}

function play(fn: (c: AudioContext, t: number) => void) {
  const c = ac();
  if (!c || !dry) return;
  fn(c, c.currentTime + 0.005);
}

export const sfx = {
  move() {
    play((c, t) => thock(c, t));
  },
  capture() {
    play((c, t) => {
      // the attacker lands hard on the captured piece
      thock(c, t, { pitch: 0.85, weight: 1.25, bright: 1.1 });
      thock(c, t + rand(0.022, 0.034), { pitch: 1.35, weight: 0.55, bright: 1.5 });
      tone(c, t, 70, 0.35, 0.003, 0.16, 'sine', 0.15, 48); // low thump
      noiseHit(c, t + 0.01, 'bandpass', 4200, 2, 0.08, 0.06, 0.4); // clatter
    });
  },
  castle() {
    play((c, t) => {
      thock(c, t, { pitch: 0.95 });
      thock(c, t + 0.11, { pitch: 1.12, weight: 0.85 });
    });
  },
  check() {
    play((c, t) => {
      thock(c, t, { weight: 1.05 });
      // clear bell-like ping
      tone(c, t + 0.02, 1318.5, 0.11, 0.003, 0.5, 'sine', 0.6);
      tone(c, t + 0.02, 1318.5 * 2.76, 0.03, 0.002, 0.22, 'sine', 0.6);
    });
  },
  promote() {
    play((c, t) => {
      thock(c, t);
      [784, 988, 1175, 1568].forEach((f, i) => marimba(c, t + 0.05 + i * 0.055, f, 0.14, 0.6));
    });
  },
  /** Pick the right sound for a chess.js move. */
  forMove(m: { san: string; captured?: string; promotion?: string }) {
    if (m.san.includes('#')) return sfx.check();
    if (m.promotion) return sfx.promote();
    if (m.san.includes('+')) return sfx.check();
    if (m.san.startsWith('O-O')) return sfx.castle();
    if (m.captured) return sfx.capture();
    return sfx.move();
  },
  shatter() {
    play((c, t) => {
      tone(c, t, 95, 0.7, 0.004, 0.7, 'sine', 0.3, 38); // deep boom
      noiseHit(c, t, 'lowpass', 900, 0.8, 0.6, 0.45, 0.5); // crumble
      for (let i = 0; i < 14; i++) {
        const dt = rand(0.02, 0.6);
        noiseHit(c, t + dt, 'bandpass', rand(2500, 7500), rand(4, 9), rand(0.05, 0.16), rand(0.02, 0.06), 0.6); // stone shards
        if (i % 3 === 0) thock(c, t + dt + 0.05, { pitch: rand(1.4, 2.2), weight: rand(0.15, 0.3), bright: 1.6 });
      }
    });
  },
  good() {
    play((c, t) => {
      marimba(c, t, 659.25, 0.18);
      marimba(c, t + 0.08, 987.77, 0.16);
    });
  },
  brilliant() {
    play((c, t) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => marimba(c, t + i * 0.065, f, 0.17, 0.6));
      tone(c, t + 0.26, 2093, 0.035, 0.05, 0.9, 'sine', 0.9); // shimmer tail
    });
  },
  bad() {
    play((c, t) => {
      tone(c, t, 233.08, 0.26, 0.01, 0.22, 'triangle', 0.35);
      tone(c, t + 0.13, 196, 0.26, 0.01, 0.36, 'triangle', 0.35);
    });
  },
  notify() {
    play((c, t) => marimba(c, t, 880, 0.14));
  },
  gameEnd(result: 'win' | 'loss' | 'draw' = 'draw') {
    play((c, t) => {
      const notes = result === 'win' ? [523.25, 659.25, 783.99, 1046.5] : result === 'loss' ? [392, 329.63, 261.63] : [440, 523.25, 440];
      notes.forEach((f, i) => marimba(c, t + i * 0.12, f, 0.18, 0.6));
    });
  },
};
