// Rival ghost & duel: pesawat hantu terbang di rute yang sama dengan jadwal
// deterministik; scoreboard duel membandingkan ring + waktu pemain vs rival.
import { makeRng, rngRange } from './random.js';

export const RIVAL_NAMES = ['Sriti Turbo', 'Ace Ombak', 'Kala Ghost', 'Nuri Cepat'];
export function makeRival(route, rings, seed) {
  const rng = makeRng(seed ^ 0xace1);
  const name = RIVAL_NAMES[route.n % RIVAL_NAMES.length];
  // Jadwal rival: waktu tiba di tiap ring (detik), sedikit lebih lambat/cepat.
  const pace = rngRange(rng, 0.92, 1.1);
  let t = 18;
  const splits = rings.map((r, i) => { t += rngRange(rng, 26, 40) * pace; return { ring: i + 1, t: Math.round(t), x: r.x, y: r.y, alt: r.alt }; });
  return { name, splits, finishT: Math.round(t + 34 * pace), color: '#ff7ab0' };
}
// Posisi rival pada waktu t (interpolasi antar split) untuk render + minimap.
export function rivalAt(rival, t) {
  if (!rival) return null;
  const s = rival.splits;
  if (t <= s[0].t) { const f = t / s[0].t; return { x: s[0].x * f, y: s[0].y * f, alt: s[0].alt * f, ring: 0, done: false }; }
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i].t) {
      const f = (t - s[i - 1].t) / (s[i].t - s[i - 1].t);
      return { x: s[i - 1].x + (s[i].x - s[i - 1].x) * f, y: s[i - 1].y + (s[i].y - s[i - 1].y) * f, alt: s[i - 1].alt + (s[i].alt - s[i - 1].alt) * f, ring: i, done: false };
    }
  }
  const last = s[s.length - 1];
  return { x: last.x, y: last.y, alt: last.alt, ring: s.length, done: t >= rival.finishT };
}
// Kemajuan rival 0..1 untuk bar scoreboard duel.
export function rivalProgress(rival, t) {
  if (!rival) return 0;
  const rs = rivalAt(rival, t);
  return rs.done ? 1 : rs.ring / Math.max(1, rival.splits.length);
}
export function playerProgress(ringsDone, ringsTotal) {
  return ringsTotal > 0 ? ringsDone / ringsTotal : 0;
}
// Duel: pemain menang bila ring sama/lebih banyak dan waktu lebih cepat.
export function duelResult(simResult) {
  const rival = simResult.world.rival;
  if (!rival) return { won: false, playerScore: 0, rivalScore: 0, delta: 0 };
  const playerScore = simResult.ringsDone * 200 + Math.max(0, rival.finishT - simResult.timeUsed) * 4;
  const rivalScore = rival.splits.length * 200 + Math.max(0, simResult.timeUsed - rival.finishT) * 4;
  return { won: playerScore >= rivalScore, playerScore, rivalScore, delta: playerScore - rivalScore, rivalName: rival.name, rivalFinishT: rival.finishT };
}
export function duelScoreboard(simResult, tNow) {
  const rival = simResult.world ? simResult.world.rival : null;
  if (!rival) return null;
  const rs = rivalAt(rival, tNow ?? simResult.timeUsed);
  return [
    { name: 'KAMU', rings: simResult.ringsDone, time: simResult.timeUsed },
    { name: rival.name.toUpperCase(), rings: rs.ring, time: rival.finishT },
  ];
}
