// Cuaca LANGIT FAJAR: angin dasar, gust crosswind berkala, front badai yang
// bergerak melintasi peta, dan kolom termal pagi yang memberi lift sungguhan.
import { makeRng, rngRange, clamp } from './random.js';

// Angin dasar per rute: arah (rad, arah tiup menuju) + kecepatan m/s.
export function makeWind(seed, baseKt) {
  const rng = makeRng(seed ^ 0x9e37);
  return { dir: rngRange(rng, 0, Math.PI * 2), speed: baseKt * 0.514, gustPhase: rngRange(rng, 0, 9) };
}
// Gust: hembusan crosswind sinusoidal + lonjakan berkala; deterministik dari t.
export function gustAt(wind, t) {
  const base = Math.sin(t * 0.9 + wind.gustPhase) * 2.2 + Math.sin(t * 2.7 + wind.gustPhase * 2) * 1.1;
  const surge = Math.max(0, Math.sin(t * 0.23 + wind.gustPhase)) ** 3 * 5.5;
  return base + surge; // m/s, positif = dorongan searah angin
}
export function windVector(wind, t) {
  const s = wind.speed + gustAt(wind, t);
  return { x: Math.cos(wind.dir) * s, y: Math.sin(wind.dir) * s, speed: s };
}
// Komponen crosswind terhadap heading pesawat (untuk grading landing).
export function crosswindKt(wind, t, heading) {
  const w = windVector(wind, t);
  const cross = -Math.sin(heading) * w.x + Math.cos(heading) * w.y;
  return cross / 0.514;
}

// Front badai: garis sel badai yang bergerak tegak lurus arah geraknya.
export function makeStormFront(seed, count, cx, cy) {
  const rng = makeRng(seed ^ 0x51f7);
  const dir = rngRange(rng, 0, Math.PI * 2);
  const cells = [];
  for (let i = 0; i < count; i++) {
    cells.push({
      off: (i - (count - 1) / 2) * 1500 + rngRange(rng, -260, 260),
      r: rngRange(rng, 850, 1250),
      strength: rngRange(rng, 0.7, 1.3),
    });
  }
  return { cx, cy, dir, speed: rngRange(rng, 6, 11), cells, t: 0 };
}
export function stormCellsAt(front, t) {
  const mx = Math.cos(front.dir) * front.speed * t, my = Math.sin(front.dir) * front.speed * t;
  const px = -Math.sin(front.dir), py = Math.cos(front.dir);
  return front.cells.map((c) => ({ x: front.cx + mx + px * c.off, y: front.cy + my + py * c.off, r: c.r, strength: c.strength }));
}
// Efek badai di titik (x,y,alt): 0..1 intensitas; damage & turbulensi di model.
export function stormIntensityAt(front, t, x, y) {
  if (!front) return 0;
  let best = 0;
  for (const c of stormCellsAt(front, t)) {
    const d = Math.hypot(x - c.x, y - c.y);
    if (d < c.r) best = Math.max(best, (1 - d / c.r) * c.strength);
  }
  return clamp(best, 0, 1);
}

// Termal pagi: kolom udara naik di atas pulau yang memanas; lift m/s.
export function makeThermals(seed, islands) {
  const rng = makeRng(seed ^ 0x77aa);
  return islands.slice(0, 6).map((isl, i) => ({
    id: 'termal-' + (i + 1), x: isl.x + rngRange(rng, -700, 700), y: isl.y + rngRange(rng, -700, 700),
    r: rngRange(rng, 380, 520), lift: rngRange(rng, 2.6, 4.2),
  }));
}
// Termal rute: 3 kolom di sepanjang garis asal->tujuan (bisa dipakai pilot
// untuk naik hemat fuel) + 2 kolom pulau untuk variasi.
export function makeRouteThermals(seed, from, to, islands) {
  const rng = makeRng(seed ^ 0x77aa);
  const along = [0.3, 0.55, 0.8].map((t, i) => ({
    id: 'termal-rute-' + (i + 1),
    x: from.x + (to.x - from.x) * t + rngRange(rng, -500, 500),
    y: from.y + (to.y - from.y) * t + rngRange(rng, -500, 500),
    r: rngRange(rng, 420, 560), lift: rngRange(rng, 3.0, 4.4),
  }));
  const islandOnes = [from, to].map((isl, i) => ({
    id: 'termal-pulau-' + (i + 1), x: isl.x + rngRange(rng, -600, 600), y: isl.y + rngRange(rng, -600, 600),
    r: rngRange(rng, 380, 500), lift: rngRange(rng, 2.6, 3.8),
  }));
  return [...along, ...islandOnes];
}
// Jarak ke sel badai terdekat (untuk label HUD "FRONT 2.3 km").
export function stormDistanceAt(front, t, x, y) {
  if (!front) return Infinity;
  let best = Infinity;
  for (const c of stormCellsAt(front, t)) best = Math.min(best, Math.hypot(x - c.x, y - c.y) - c.r);
  return best;
}
export function gustLabel(wind, t, heading) {
  const xw = Math.abs(Math.round(crosswindKt(wind, t, heading)));
  const gust = Math.max(0, Math.round(gustAt(wind, t) / 0.514));
  return 'ANGIN XW ' + xw + ' kt · GUST +' + gust + ' kt';
}
export function thermalLiftAt(thermals, x, y, alt) {
  let lift = 0, hit = null;
  // Lift melemah dekat tanah (termal tidak menghalangi touchdown).
  const groundFactor = clamp(alt / 160, 0.12, 1);
  for (const th of thermals || []) {
    const d = Math.hypot(x - th.x, y - th.y);
    if (d < th.r && alt < 1400) { const l = th.lift * (1 - d / th.r) * groundFactor; if (l > lift) { lift = l; hit = th; } }
  }
  return { lift, thermal: hit };
}
