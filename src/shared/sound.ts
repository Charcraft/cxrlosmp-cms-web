import { asset } from './base';
// Sonidos de interfaz. Reutiliza hover.wav y click.wav de la landing y sintetiza
// los del chat (mensaje, escribiendo, abrir) con Web Audio para no cargar archivos extra.
type Sample = 'hover' | 'click';
export type Sound = Sample | 'message' | 'reply' | 'typing' | 'open' | 'back' | 'error' | 'success';

const MUTE_KEY = 'cxrlosmp.muted';
let ctx: AudioContext | null = null;
const buffers = new Map<Sample, AudioBuffer>();
let muted = localStorage.getItem(MUTE_KEY) === '1';
const listeners = new Set<(m: boolean) => void>();

function context(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  for (const name of ['hover', 'click'] as Sample[]) {
    fetch(asset(`audio/${name}.wav`))
      .then((r) => r.arrayBuffer())
      .then((b) => ctx!.decodeAudioData(b))
      .then((buf) => buffers.set(name, buf))
      .catch(() => undefined);
  }
  return ctx;
}

// El navegador exige un gesto del usuario antes de sonar.
['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
  window.addEventListener(ev, () => context()?.resume(), { once: true, passive: true }),
);

function tone(c: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, gain: number, endFreq?: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  osc.connect(g).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + dur + 0.02);
}

function noise(c: AudioContext, dur: number, gain: number, from: number, to: number) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const g = c.createGain();
  src.buffer = buf;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, c.currentTime);
  filter.frequency.exponentialRampToValueAtTime(to, c.currentTime + dur);
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(c.destination);
  src.start();
}

export function play(sound: Sound) {
  if (muted) return;
  const c = context();
  if (!c || c.state !== 'running') return;
  const sample = sound === 'hover' || sound === 'click' ? buffers.get(sound) : undefined;
  if (sample) {
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = sound === 'hover' ? 0.12 : 0.22;
    src.buffer = sample;
    src.connect(g).connect(c.destination);
    src.start();
    return;
  }
  switch (sound) {
    case 'message': // "pop" doble, como el aviso del SNS
      tone(c, 880, 0, 0.07, 'square', 0.05);
      tone(c, 1320, 0.06, 0.1, 'square', 0.05);
      break;
    case 'reply':
      tone(c, 660, 0, 0.06, 'square', 0.05);
      tone(c, 990, 0.05, 0.09, 'triangle', 0.06);
      break;
    case 'typing':
      tone(c, 1500 + Math.random() * 300, 0, 0.025, 'square', 0.015);
      break;
    case 'open':
      noise(c, 0.28, 0.25, 400, 4000);
      tone(c, 220, 0, 0.18, 'sawtooth', 0.04, 880);
      break;
    case 'back':
      noise(c, 0.2, 0.18, 3000, 500);
      break;
    case 'error':
      tone(c, 200, 0, 0.12, 'square', 0.06);
      tone(c, 150, 0.1, 0.16, 'square', 0.06);
      break;
    case 'success':
      tone(c, 523, 0, 0.08, 'square', 0.05);
      tone(c, 784, 0.07, 0.08, 'square', 0.05);
      tone(c, 1046, 0.14, 0.14, 'square', 0.05);
      break;
    default:
      tone(c, 900, 0, 0.05, 'square', 0.04);
  }
}

export const soundState = {
  get muted() {
    return muted;
  },
  toggle() {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    listeners.forEach((l) => l(muted));
    if (!muted) {
      context()?.resume();
      play('click');
    }
    return muted;
  },
  subscribe(fn: (m: boolean) => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
