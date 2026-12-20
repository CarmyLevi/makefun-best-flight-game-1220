// Suara synth WebAudio: mesin, ring chime, peringatan terrain, touchdown.
// Tanpa file audio eksternal; aman bila AudioContext tidak tersedia.
let ctx = null, engineOsc = null, engineGain = null;
export function initSound() {
  try {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
    return true;
  } catch (e) { return false; }
}
export function engineSound(throttle, speedKt) {
  if (!ctx || !engineOsc) return;
  engineOsc.frequency.value = 52 + throttle * 88 + speedKt * 0.35;
  engineGain.gain.value = 0.015 + throttle * 0.05;
}
function blip(freq, dur, type, vol, when = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + dur);
}
export function ringSound() { blip(880, 0.16, 'sine', 0.16); blip(1318, 0.22, 'sine', 0.12, 0.07); }
export function warnSound() { blip(196, 0.14, 'square', 0.07); blip(196, 0.14, 'square', 0.07, 0.18); }
export function stallSound() { blip(330, 0.1, 'triangle', 0.1); }
export function landSound(grade) {
  if (grade === 'mulus') { blip(523, 0.2, 'sine', 0.14); blip(659, 0.24, 'sine', 0.12, 0.1); blip(784, 0.3, 'sine', 0.12, 0.2); }
  else if (grade === 'keras') blip(147, 0.3, 'sawtooth', 0.14);
  else blip(82, 0.6, 'sawtooth', 0.18);
}
export function thermalSound() { blip(660, 0.18, 'sine', 0.08); blip(990, 0.24, 'sine', 0.06, 0.09); }
export function countdownBeep(final) { blip(final ? 1046 : 784, final ? 0.3 : 0.12, 'square', 0.06); }
export function medalSound(medal) {
  if (medal === 'EMAS') { blip(784, 0.2, 'sine', 0.14); blip(988, 0.2, 'sine', 0.14, 0.12); blip(1318, 0.34, 'sine', 0.14, 0.24); }
  else if (medal === 'PERAK') { blip(659, 0.2, 'sine', 0.12); blip(880, 0.3, 'sine', 0.12, 0.12); }
  else if (medal === 'PERUNGGU') blip(523, 0.3, 'sine', 0.12);
}
export function stopEngine() { if (engineGain) engineGain.gain.value = 0; }
