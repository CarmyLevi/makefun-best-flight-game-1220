// Peringatan terrain gaya GPWS: memindai terrain di depan pesawat dan
// menaikkan level CAUTION/WARNING sebelum pilot menabrak bukit pulau.
import { clamp } from './random.js';

// Terrain kepulauan: tiap pulau punya bukit (gaussian) di sekitar runway.
export function makeTerrain(islands) {
  return function terrainAt(x, y) {
    let h = 0;
    for (const isl of islands) {
      const d = Math.hypot(x - isl.x, y - isl.y);
      if (d < isl.r * 1.6) {
        const hill = isl.hill * Math.exp(-((d / (isl.r * 0.62)) ** 2));
        // Koridor runway diratakan: strip sejajar landasan (approach + runway)
        // bebas bukit; di luar strip terrain naik bertahap.
        const rw = isl.runway;
        const dx = x - rw.x, dy = y - rw.y;
        const along = dx * Math.cos(rw.heading) + dy * Math.sin(rw.heading);
        const lat = -dx * Math.sin(rw.heading) + dy * Math.cos(rw.heading);
        const stripDist = Math.max(Math.abs(lat) - 170, Math.abs(along) - 1050, 0);
        const flat = clamp(stripDist / 520, 0.02, 1);
        h = Math.max(h, hill * flat);
      }
    }
    return h;
  };
}
// Pindai 3 titik di depan (8s, 16s, 24s terbang) untuk clearance terburuk.
export function terrainWarning(plane, terrainAt) {
  if (!plane.airborne) return { level: 'aman', clearance: 9999, ahead: 0 };
  const groundHere = terrainAt(plane.x, plane.y);
  let worst = plane.alt - groundHere, aheadAt = 0;
  for (const sec of [8, 16, 24]) {
    const px = plane.x + Math.cos(plane.heading) * plane.speed * sec;
    const py = plane.y + Math.sin(plane.heading) * plane.speed * sec;
    const clear = plane.alt - terrainAt(px, py);
    if (clear < worst) { worst = clear; aheadAt = sec; }
  }
  const sinking = plane.sinkRate > 2;
  let level = 'aman';
  if (worst < 60 || (worst < 110 && sinking)) level = 'warning';
  else if (worst < 160) level = 'caution';
  return { level, clearance: Math.round(worst), ahead: aheadAt, groundHere: Math.round(groundHere) };
}
export function terrainLabel(w) {
  if (w.level === 'warning') return 'TERRAIN WARNING';
  if (w.level === 'caution') return 'TERRAIN CAUTION';
  return 'TERRAIN AMAN';
}
