// Staging screenshot: membangun state dari engine asli (simulasi rute,
// terrain warning GPWS asli, rival ghost asli) untuk 4 screenshot dossier.
import { ROUTES, AIRCRAFT, ISLANDS, buildRouteWorld, simulateRoute, routeById } from './routes.js';
import { makePlane } from './flight-model.js';
import { terrainWarning } from './terrain-warning.js';
import { rivalAt, makeRival } from './rivals.js';
import { project } from './render.js';

export const SHOT_SEED = 20261220;

// Cari posisi cover: ring emas di depan, runway pulau tujuan terlihat,
// rival di frame, dan terrain warning AKTIF dari GPWS asli.
export function stageCoverState() {
  const aircraft = AIRCRAFT[5]; // Jalak Sutra
  const candidates = ['rute-24', 'rute-12', 'rute-08', 'rute-04', 'rute-16', 'rute-20'];
  let fallback = null;
  for (const id of candidates) {
    const route = routeById(id);
    const world = buildRouteWorld(route, SHOT_SEED);
    if (!world.rival) world.rival = makeRival(route, world.rings, SHOT_SEED);
    for (let ri = world.rings.length - 1; ri >= 1; ri--) {
      const ring = world.rings[ri];
      const prev = world.rings[ri - 1] || { x: world.from.x, y: world.from.y };
      const dx = ring.x - prev.x, dy = ring.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      for (const back of [700, 780, 640, 860, 940]) {
        for (const altOff of [40, 55, 70, 90, 120]) {
          for (const latOff of [0, 220, -220, 380, -380]) {
            const heading = Math.atan2(ring.y - (ring.y - uy * back - ux * latOff), ring.x - (ring.x - ux * back + uy * latOff));
            const plane = makePlane(aircraft, {
              x: ring.x - ux * back + uy * latOff, y: ring.y - uy * back - ux * latOff,
              alt: Math.max(90, ring.alt - altOff), heading, speed: 56,
            });
            plane.airborne = true; plane.throttle = 0.72; plane.roll = 0.55; plane.pitch = -0.045;
            plane.fuel = 74; plane.sinkRate = 2.5; plane.time = 168;
            plane.cargoKg = route.cargoKg;
            const tw = terrainWarning(plane, world.terrainAt);
            if (tw.level === 'aman') continue;
            const rp = project(plane, ring.x, ring.y, ring.alt);
            if (!rp || rp.x < 430 || rp.x > 850 || rp.y < 275 || rp.y > 420) continue;
            const ip = project(plane, world.to.x, world.to.y, 0);
            if (!ip || ip.x < 60 || ip.x > 1220) continue;
            if (world.to.r * ip.scale > 680) continue; // pulau tidak menelan frame
            // Termal terlihat di frame (cacat 5: spiral besar + label).
            const thermalVisible = world.thermals.some((th) => {
              const tp = project(plane, th.x, th.y, 450);
              return tp && tp.x > 60 && tp.x < 1220 && tp.y > 150 && tp.y < 640 && tp.fwd < 9000;
            });
            const rivalVisible = { x: ring.x + Math.cos(heading - 0.7) * 620, y: ring.y + Math.sin(heading - 0.7) * 620, alt: ring.alt - 110, ring: ri, done: false };
            const score = ri * 200 + 260;
            const state = {
              plane, world, islands: ISLANDS, ringIdx: ri, score,
              countdown: Math.max(75, route.timeLimit - 168), terrainWarn: tw,
              rivalPos: rivalVisible, camera: 'chase', t: plane.time,
              nextDist: back, routeId: id,
            };
            // Pilih kandidat terbaik: warning + termal + ring akhir (skor tinggi).
            const candScore = (tw.level === 'warning' ? 40 : 10) + (thermalVisible ? 15 : 0) + ri * 4;
            if (tw.level === 'warning' && thermalVisible && ri >= 5) return state;
            if (!fallback || candScore > fallback.candScore) { state.candScore = candScore; fallback = state; }
          }
        }
      }
    }
  }
  return fallback;
}
export function stageTitleState() {
  return { islands: ISLANDS, modeIdx: 0, aircraftIdx: 5 };
}
export function stageVerdictStates() {
  const aircraft = AIRCRAFT[5];
  const good = simulateRoute(routeById('rute-07'), aircraft, SHOT_SEED);
  const bad = simulateRoute(routeById('rute-07'), aircraft, SHOT_SEED, { reckless: true });
  return { good, bad };
}
export function stageShot(name) {
  if (name === 'cover') return stageCoverState();
  if (name === 'title') return stageTitleState();
  if (name === 'verdict') return stageVerdictStates();
  return null;
}
export { ROUTES };
