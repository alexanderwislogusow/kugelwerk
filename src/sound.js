import { store } from './store.js';
let ctx;
export function wake() { if (store.sound) { ctx ??= new (window.AudioContext ?? window.webkitAudioContext)(); ctx.resume?.(); } }
function tone(f, at, len, vol, type = 'sine', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const ok = () => store.sound && ctx?.state === 'running';
export const click = () => ok() && tone(900, 0, 0.05, 0.08, 'triangle', 500);
export const snap = () => ok() && (tone(320, 0, 0.07, 0.16, 'square', 180), tone(1400, 0.03, 0.05, 0.05));
export const hooray = () => ok() && [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.35, 0.12, 'triangle'));
export function tile(kind) {
  if (!ok()) return;
  if (/Cannon/.test(kind)) tone(180, 0, 0.25, 0.25, 'sawtooth', 50);
  else if (/Loop|Screw/.test(kind)) tone(300, 0, 0.5, 0.05, 'sine', 900);
  else if (/Hammer/.test(kind)) tone(240, 0, 0.12, 0.2, 'square', 90);
  else if (/Goal|Finish/.test(kind)) { tone(1047, 0, 0.3, 0.1); tone(1568, 0.08, 0.4, 0.08); }
  else tone(1700 + Math.random() * 500, 0, 0.035, 0.035, 'triangle', 1100);
}
