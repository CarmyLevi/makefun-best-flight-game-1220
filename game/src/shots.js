// Staging screenshot: membangun state dari engine asli (simulasi rute,
// terrain warning GPWS asli, rival ghost asli) untuk 4 screenshot dossier.
// Cover putaran 3 dikunci ke rute-20 ri=3: ring aktif tengah-kanan
// (x 680–760, tepi kanan ≤900, jauh dari panel duel), matahari fajar di
// kiri-atas (tidak di dalam ring), pulau Fajar semaksimal geometri
// (rx ≥126; batas geometri ri=3 ≈132–142) dengan strip runway
// diperpanjang ke pantai + lampu suar, hidung pesawat pemain menghadap
// kanan-atas ke ring. Kandidat divalidasi penuh via coverLayout().
import { ROUTES, AIRCRAFT, ISLANDS, buildRouteWorld, simulateRoute, routeById } from './routes.js';
import { makePlane } from './flight-model.js';
import { terrainWarning } from './terrain-warning.js';
import { rivalAt, makeRival } from './rivals.js';
import { project, coverLayout } from './render.js';

export const SHOT_SEED = 20261220;

// Cari posisi cover v2 putaran 3: WAJIB rute-20 Luma→Fajar pada ri=3
// (RING 4/7, skor 860, duel TUNTAS 3/7), TERRAIN WARNING asli dengan
// clearance 80–120 m, ring aktif x 680–760 (tepi kanan ≤900), Fajar
// rx ≥126 dan satu-satunya pulau berlabel, satu termal utama di kiri
// ring, badge antrean bebas, rival kiri frame berhidung searah rute,
// hidung pemain lebih dekat ke ring daripada ekornya, matahari tidak
// di dalam ring, dan strip runway tujuan ≥1.2×rx.
export function stageCoverState() {
  const aircraft = AIRCRAFT[5]; // Jalak Sutra
  const route = routeById('rute-20');
  const world = buildRouteWorld(route, SHOT_SEED);
  if (!world.rival) world.rival = makeRival(route, world.rings, SHOT_SEED);
  const ri = 3; // RING 4/7 — progres tidak boleh turun dari v1.
  const ring = world.rings[ri];
  const prev = world.rings[ri - 1];
  const dx = ring.x - prev.x, dy = ring.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const inter = (a, b) => a && b && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const overlapW = (p, rx) => Math.min(p.x + rx, 1280) - Math.max(p.x - rx, 0);
  let best = null;
  for (let back = 350; back <= 1600; back += 50) {
    for (const altOff of [35, 50, 65, 80, 95, 110]) {
      for (let latOff = -1000; latOff <= 1000; latOff += 50) {
        for (let hOff = -0.3; hOff <= 0.301; hOff += 0.04) {
          const px = ring.x - ux * back + uy * latOff, py = ring.y - uy * back - ux * latOff;
          const heading = Math.atan2(ring.y - py, ring.x - px) + hOff;
          const plane = makePlane(aircraft, {
            x: px, y: py,
            alt: Math.max(90, ring.alt - altOff), heading, speed: 56,
          });
          plane.airborne = true; plane.throttle = 0.72; plane.roll = 0.55; plane.pitch = -0.045;
          plane.fuel = 74; plane.sinkRate = 2.5; plane.time = 168;
          plane.cargoKg = route.cargoKg;
          const tw = terrainWarning(plane, world.terrainAt);
          // Banner cover harus TERRAIN WARNING asli, clearance 80–120 m.
          if (tw.level !== 'warning' || tw.clearance < 80 || tw.clearance > 120) continue;
          const rp = project(plane, ring.x, ring.y, ring.alt);
          // Ring aktif tengah-kanan: x 680–760, tepi kanan ≤900 (jauh
          // dari panel duel x978+), tepi atas di bawah banner warning.
          if (!rp || rp.x < 680 || rp.x > 760 || rp.y < 250 || rp.y > 430) continue;
          const rrx = Math.max(16, ring.r * rp.scale), rry = rrx * 0.78;
          if (rp.x + rrx > 900 || rp.y - rry < 190) continue;
          // Pulau tujuan Fajar: rx semaksimal geometri, terlihat utuh.
          const ip = project(plane, world.to.x, world.to.y, 0);
          if (!ip) continue;
          const islRx = world.to.r * ip.scale;
          if (islRx < 126 || ip.x - islRx < 20 || ip.x + islRx > 1100) continue;
          // Fajar satu-satunya pulau berlabel: tidak ada pulau lain yang
          // cukup besar+terlihat untuk lolos pass label (rx ≥70).
          let badOther = false;
          for (const isl of ISLANDS) {
            if (isl.id === world.to.id) continue;
            const p = project(plane, isl.x, isl.y, 0);
            if (!p || p.fwd > 26000) continue;
            const rx = isl.r * p.scale;
            if (rx >= 70 && overlapW(p, rx) >= 70 && p.x > 60 && p.x < 1220) { badOther = true; break; }
          }
          if (badOther) continue;
          // Satu termal utama di KIRI ring.
          let prim = null, ths = [];
          for (const th of world.thermals) {
            const b = project(plane, th.x, th.y, 0), t = project(plane, th.x, th.y, 900);
            if (!b || !t || b.fwd > 14000) continue;
            ths.push({ th, bx: b.x, by: b.y, ty: t.y, fwd: b.fwd });
            if (b.x >= 290 && b.x <= rp.x - 160 && t.y >= 165 && (!prim || b.fwd < prim.fwd)) prim = ths[ths.length - 1];
          }
          if (!prim) continue;
          // Ring antrean berikutnya terpisah dari ring aktif.
          const qr = world.rings[ri + 1];
          const qp = project(plane, qr.x, qr.y, qr.alt);
          if (!qp) continue;
          const qsep = Math.hypot(qp.x - rp.x, qp.y - rp.y);
          if (qsep < 100) continue;
          // Rival dicari posisinya; kandidat penuh divalidasi via
          // coverLayout (kotak yang sama persis dengan pass gambar).
          let stateOk = null;
          for (let ra = -1.0; ra <= -0.19 && !stateOk; ra += 0.1) {
            for (let rd = 1200; rd <= 2600 && !stateOk; rd += 150) {
              for (const ralt of [ring.alt - 60, ring.alt - 95, ring.alt - 140, ring.alt - 170]) {
                const rv = {
                  x: plane.x + Math.cos(heading + ra) * rd,
                  y: plane.y + Math.sin(heading + ra) * rd,
                  alt: ralt, ring: ri, done: false,
                };
                const rvp = project(plane, rv.x, rv.y, rv.alt);
                if (!rvp || rvp.x < 115 || rvp.x > 400 || rvp.y < 210 || rvp.y > 500) continue;
                const state = {
                  plane, world, islands: ISLANDS, ringIdx: ri, score: ri * 200 + 260,
                  countdown: Math.max(75, route.timeLimit - 168), terrainWarn: tw,
                  rivalPos: rv, camera: 'chase', t: plane.time,
                  nextDist: back, routeId: route.id, primaryThermal: prim.th,
                  coverMeta: { back, altOff, latOff, hOff: Math.round(hOff * 100) / 100 },
                };
                const L = coverLayout(state);
                if (!L.targetLabelBox || inter(L.targetLabelBox, L.playerBox) || inter(L.targetLabelBox, L.ringBox) || inter(L.targetLabelBox, L.minimapBox)) continue;
                if (L.targetLabelBox[0] < 14 || L.targetLabelBox[2] > 1266 || L.targetLabelBox[1] < 184 || L.targetLabelBox[3] > 684) continue;
                if (!L.queueBadgeBox || inter(L.queueBadgeBox, L.ringBox) || inter(L.queueBadgeBox, L.thermalBox) || inter(L.queueBadgeBox, L.targetLabelBox) || inter(L.queueBadgeBox, L.playerBox)) continue;
                if (!L.thermalLabelBox || inter(L.thermalLabelBox, L.ringBox) || inter(L.thermalLabelBox, L.rivalBox) || inter(L.thermalLabelBox, L.targetLabelBox) || inter(L.thermalLabelBox, L.playerBox) || inter(L.thermalLabelBox, L.queueBadgeBox)) continue;
                if (L.queueBoxes.some((b) => inter(L.thermalLabelBox, b))) continue;
                if (inter(L.rivalBox, L.ringBox) || inter(L.rivalBox, L.targetLabelBox)) continue;
                // Rival tidak menimpa pulau tujuan, pesawat pemain, atau
                // kolom termal; plate labelnya utuh di frame dan bebas
                // label Fajar + pesawat pemain.
                if (L.islandBoxes.some((b) => inter(L.rivalBox, b)) || inter(L.rivalBox, L.playerBox) || inter(L.rivalBox, L.thermalBox)) continue;
                if (!L.rivalLabelBox || L.rivalLabelBox[0] < 8 || L.rivalLabelBox[2] > 1272 || L.rivalLabelBox[1] < 186) continue;
                if (inter(L.rivalLabelBox, L.targetLabelBox) || inter(L.rivalLabelBox, L.playerBox) || L.islandBoxes.some((b) => inter(L.rivalLabelBox, b))) continue;
                if (L.rivalBox[0] < 8 || L.rivalBox[3] > 684) continue;
                // Hidung pemain lebih dekat ke ring daripada ekornya.
                const dNose = Math.hypot(L.playerNose[0] - rp.x, L.playerNose[1] - rp.y);
                const dTail = Math.hypot(L.playerTail[0] - rp.x, L.playerTail[1] - rp.y);
                if (dNose >= dTail) continue;
                // Matahari tidak di dalam ring aktif.
                if (Math.hypot(L.sun.x - rp.x, L.sun.y - rp.y) <= rrx + L.sun.r) continue;
                // Strip runway tujuan terbaca: panjang ≥1.2×rx.
                if (L.runwayLen < islRx * 1.2) continue;
                stateOk = state;
                break;
              }
            }
          }
          if (!stateOk) continue;
          // Skor: Fajar besar + ring dekat (720,300) + pulau dekat
          // matahari fajar (270,252) agar matahari terbit di belakang
          // bukit Fajar + clearance dekat 100 + pemisahan antrean.
          const cross = ths.some((t) => t !== prim && t.fwd < 4500 && t.bx > rp.x - rrx - 40 && t.bx < rp.x + rrx + 40);
          const candScore = islRx * 2.2 - Math.abs(rp.x - 720) / 4 - Math.abs(rp.y - 300) / 5
            - Math.abs(ip.x - 290) / 5 - Math.abs(tw.clearance - 100) / 4 + qsep / 8
            + (prim.by - prim.ty) / 6 - (cross ? 70 : 0);
          if (!best || candScore > best.candScore) {
            stateOk.coverMeta.candScore = Math.round(candScore);
            best = { candScore, state: stateOk };
          }
        }
      }
    }
  }
  return best ? best.state : null;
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
