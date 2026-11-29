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

/* ───────── Themes ───────── */

export type SoundTheme = 'wood' | 'felt' | 'marble' | 'arcade' | 'soft';

export const SOUND_THEMES: { id: SoundTheme; name: string; desc: string }[] = [
  { id: 'wood', name: 'Wooden board', desc: 'Weighted wooden pieces on a wooden board — warm “thock”.' },
  { id: 'felt', name: 'Tournament felt', desc: 'Felt-bottomed pieces on a vinyl club board — soft, low and quiet.' },
  { id: 'marble', name: 'Marble & glass', desc: 'Stone pieces on a marble board — bright clicks with a glassy ring.' },
  { id: 'arcade', name: 'Retro arcade', desc: '8-bit blips and chiptune jingles.' },
  { id: 'soft', name: 'Soft bubbles', desc: 'Minimal, gentle pops — easy on the ears for long sessions.' },
];

/** Forced theme for previews (Settings “listen” buttons). */
let themeOverride: SoundTheme | null = null;
function theme(): SoundTheme {
  return themeOverride ?? (useStore.getState().settings.soundTheme as SoundTheme | undefined) ?? 'wood';
}

type HitOpts = { pitch?: number; weight?: number; bright?: number };

function feltHit(c: AudioContext, t: number, o: HitOpts = {}) {
  const pitch = (o.pitch ?? 1) * rand(0.95, 1.05);
  const w = (o.weight ?? 1) * rand(0.9, 1.05);
  tone(c, t, 150 * pitch, 0.55 * w, 0.004, 0.09, 'sine', 0.06, 80 * pitch);
  noiseHit(c, t, 'lowpass', 900 * (o.bright ?? 1), 0.7, 0.42 * w, 0.045, 0.05);
  noiseHit(c, t, 'bandpass', 1500, 0.9, 0.08 * w, 0.02, 0.04);
}

function marbleHit(c: AudioContext, t: number, o: HitOpts = {}) {
  const pitch = (o.pitch ?? 1) * rand(0.96, 1.05);
  const w = (o.weight ?? 1) * rand(0.9, 1.05);
  const b = (o.bright ?? 1) * rand(0.95, 1.08);
  // hard stone click
  noiseHit(c, t, 'bandpass', 4200 * b, 2.2, 0.5 * w, 0.02, 0.4);
  noiseHit(c, t, 'highpass', 8000 * b, 0.8, 0.1 * w, 0.008, 0.3);
  // glassy inharmonic ring
  tone(c, t, 1180 * pitch, 0.11 * w, 0.001, 0.32, 'sine', 0.7);
  tone(c, t, 1180 * 2.76 * pitch, 0.04 * w, 0.001, 0.18, 'sine', 0.7);
  tone(c, t, 1180 * 5.4 * pitch, 0.02 * w, 0.001, 0.1, 'sine', 0.7);
  // small body
  tone(c, t, 320 * pitch, 0.3 * w, 0.001, 0.05, 'sine', 0.3, 200 * pitch);
}

function arcadeHit(c: AudioContext, t: number, o: HitOpts = {}) {
  const pitch = o.pitch ?? 1;
  const w = o.weight ?? 1;
  tone(c, t, 520 * pitch, 0.32 * w, 0.001, 0.05, 'square', 0.05, 260 * pitch);
  tone(c, t + 0.035, 780 * pitch, 0.24 * w, 0.001, 0.04, 'square', 0.05);
}

function softHit(c: AudioContext, t: number, o: HitOpts = {}) {
  const pitch = (o.pitch ?? 1) * rand(0.97, 1.04);
  const w = (o.weight ?? 1) * rand(0.92, 1.03);
  // water-drop pop: sine with a quick upward glide
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(380 * pitch, t);
  osc.frequency.exponentialRampToValueAtTime(760 * pitch, t + 0.05);
  const g = c.createGain();
  env(g, t, 0.32 * w, 0.004, 0.09);
  osc.connect(g);
  out(g, 0.35);
  osc.start(t);
  osc.stop(t + 0.15);
}

/** A piece landing, in the current theme. */
function piece(c: AudioContext, t: number, o: HitOpts = {}) {
  switch (theme()) {
    case 'felt':
      return feltHit(c, t, o);
    case 'marble':
      return marbleHit(c, t, o);
    case 'arcade':
      return arcadeHit(c, t, o);
    case 'soft':
      return softHit(c, t, o);
    default:
      return thock(c, t, o);
  }
}

/** A melodic note for chimes and jingles, in the current theme. */
function note(c: AudioContext, t: number, freq: number, peak: number, reverb = 0.45) {
  switch (theme()) {
    case 'marble':
      tone(c, t, freq * 2, peak * 0.8, 0.002, 0.9, 'sine', 0.8);
      tone(c, t, freq * 2 * 2.76, peak * 0.2, 0.001, 0.4, 'sine', 0.8);
      return;
    case 'arcade':
      tone(c, t, freq, peak * 1.2, 0.002, 0.11, 'square', 0.1);
      return;
    case 'soft':
      tone(c, t, freq, peak * 0.9, 0.02, 0.5, 'sine', 0.5);
      return;
    case 'felt':
      tone(c, t, freq, peak * 0.85, 0.006, 0.35, 'triangle', 0.2);
      return;
    default:
      return marimba(c, t, freq, peak, reverb);
  }
}

function play(fn: (c: AudioContext, t: number) => void) {
  const c = ac();
  if (!c || !dry) return;
  fn(c, c.currentTime + 0.005);
}

export const sfx = {
  move() {
    play((c, t) => piece(c, t));
  },
  capture() {
    play((c, t) => {
      // the attacker lands hard on the captured piece
      piece(c, t, { pitch: 0.85, weight: 1.25, bright: 1.1 });
      piece(c, t + rand(0.022, 0.034), { pitch: 1.35, weight: 0.55, bright: 1.5 });
      if (theme() === 'arcade') {
        noiseHit(c, t, 'bandpass', 1800, 1, 0.45, 0.12, 0.05); // 8-bit crunch
        tone(c, t, 300, 0.26, 0.001, 0.12, 'square', 0.05, 90);
      } else if (theme() !== 'soft') {
        tone(c, t, 70, theme() === 'felt' ? 0.45 : 0.35, 0.003, 0.16, 'sine', 0.15, 48); // low thump
        noiseHit(c, t + 0.01, 'bandpass', theme() === 'marble' ? 6000 : 4200, 2, 0.08, 0.06, 0.4); // clatter
      }
    });
  },
  castle() {
    play((c, t) => {
      piece(c, t, { pitch: 0.95 });
      piece(c, t + 0.11, { pitch: 1.12, weight: 0.85 });
    });
  },
  check() {
    play((c, t) => {
      piece(c, t, { weight: 1.05 });
      // check signal
      if (theme() === 'arcade') {
        tone(c, t + 0.03, 988, 0.22, 0.001, 0.07, 'square', 0.1);
        tone(c, t + 0.11, 1318.5, 0.22, 0.001, 0.09, 'square', 0.1);
      } else if (theme() === 'soft') {
        note(c, t + 0.03, 1046.5, 0.12);
      } else {
        tone(c, t + 0.02, 1318.5, theme() === 'felt' ? 0.07 : 0.11, 0.003, 0.5, 'sine', 0.6);
        tone(c, t + 0.02, 1318.5 * 2.76, 0.03, 0.002, 0.22, 'sine', 0.6);
      }
    });
  },
  promote() {
    play((c, t) => {
      piece(c, t);
      [784, 988, 1175, 1568].forEach((f, i) => note(c, t + 0.05 + i * 0.055, f, 0.14, 0.6));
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
        if (i % 3 === 0) piece(c, t + dt + 0.05, { pitch: rand(1.4, 2.2), weight: rand(0.15, 0.3), bright: 1.6 });
      }
    });
  },
  good() {
    play((c, t) => {
      note(c, t, 659.25, 0.18);
      note(c, t + 0.08, 987.77, 0.16);
    });
  },
  brilliant() {
    play((c, t) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(c, t + i * 0.065, f, 0.17, 0.6));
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
    play((c, t) => note(c, t, 880, 0.14));
  },
  gameEnd(result: 'win' | 'loss' | 'draw' = 'draw') {
    play((c, t) => {
      const notes = result === 'win' ? [523.25, 659.25, 783.99, 1046.5] : result === 'loss' ? [392, 329.63, 261.63] : [440, 523.25, 440];
      notes.forEach((f, i) => note(c, t + i * 0.12, f, 0.18, 0.6));
    });
  },
};

/** Play a short demo of a theme without changing the setting. */
export function previewTheme(t: SoundTheme) {
  const steps: [number, () => void][] = [
    [0, () => sfx.move()],
    [380, () => sfx.move()],
    [760, () => sfx.capture()],
    [1250, () => sfx.castle()],
    [1800, () => sfx.check()],
    [2500, () => sfx.good()],
  ];
  for (const [ms, fn] of steps)
    setTimeout(() => {
      themeOverride = t;
      fn();
      themeOverride = null;
    }, ms);
}
