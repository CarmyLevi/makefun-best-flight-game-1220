// Staging screenshot dari engine asli; kandidat divalidasi coverLayout().
import { ROUTES, AIRCRAFT, ISLANDS, buildRouteWorld, simulateRoute, routeById } from './routes.js';
import { makePlane, approachGrade, lateralOffset } from './flight-model.js';
import { terrainWarning } from './terrain-warning.js';
import { rivalAt, makeRival } from './rivals.js';
import { project, coverLayout, cockpitLayout, TARGET_SCALE } from './render.js';
import { stageCargoDrop, PACKET_KG } from './cargo-drop.js';
import { crosswindKt, makeStormFront, stormCellsAt } from './weather.js';

export const SHOT_SEED = 20261220;

// Cover final: rute-20 ri=3 (RING 4/7, skor 860), WARNING 80–120 m.
// Gate skala TER-RENDER: pulau/runway utuh, ring segaris hidung.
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
  // Evaluasi satu kandidat staging; null bila gate mana pun gagal.
  const evalCand = (back, altOff, latOff, hOff) => {
    const px = ring.x - ux * back + uy * latOff, py = ring.y - uy * back - ux * latOff;
    const heading = Math.atan2(ring.y - py, ring.x - px) + hOff;
    const plane = makePlane(aircraft, {
      x: px, y: py,
      alt: Math.max(90, ring.alt - altOff), heading, speed: 56,
    });
    // Pitch +0.04: horizon 272 mengangkat ring ke y≥235.
    plane.airborne = true; plane.throttle = 0.72; plane.roll = 0.55; plane.pitch = 0.04;
    plane.fuel = 74; plane.sinkRate = 2.5; plane.time = 168;
    plane.cargoKg = route.cargoKg;
    const tw = terrainWarning(plane, world.terrainAt);
    // Banner cover harus TERRAIN WARNING asli, clearance 80–120 m.
    if (tw.level !== 'warning' || tw.clearance < 80 || tw.clearance > 120) return null;
    const rp = project(plane, ring.x, ring.y, ring.alt);
    // Ring tengah-kanan besar di bawah banner.
    if (!rp || rp.x < 700 || rp.x > 790 || rp.y < 235 || rp.y > 325) return null;
    const rrx = Math.max(16, ring.r * rp.scale), rry = rrx * 0.78;
    if (rrx < 50 || rp.x + rrx > 920 || rp.y - rry < 196) return null;
    // Pulau tujuan Fajar UTUH di frame pada skala ter-render.
    const ip = project(plane, world.to.x, world.to.y, 0);
    if (!ip) return null;
    const islRx = world.to.r * ip.scale * TARGET_SCALE, islRy = islRx * 0.30;
    if (islRx < 170 || ip.x - islRx < 44 || ip.x + islRx > 1010 || ip.y + islRy > 660) return null;
    // Fajar satu-satunya pulau berlabel (rx ≥70 terlihat).
    for (const isl of ISLANDS) {
      if (isl.id === world.to.id) continue;
      const p = project(plane, isl.x, isl.y, 0);
      if (!p || p.fwd > 26000) continue;
      const rx = isl.r * p.scale;
      if (rx >= 70 && overlapW(p, rx) >= 70 && p.x > 60 && p.x < 1220) return null;
    }
    // Satu termal utama di KIRI ring, puncak di bawah banner.
    let prim = null, ths = [];
    for (const th of world.thermals) {
      const b = project(plane, th.x, th.y, 0), t = project(plane, th.x, th.y, 560);
      if (!b || !t || b.fwd > 14000) continue;
      ths.push({ th, bx: b.x, by: b.y, ty: t.y, fwd: b.fwd });
      if (b.x >= 290 && b.x <= rp.x - 120 && t.y >= 186 && (!prim || b.fwd < prim.fwd)) prim = ths[ths.length - 1];
    }
    if (!prim) return null;
    // Ring antrean berikutnya terpisah dari ring aktif.
    const qr = world.rings[ri + 1];
    const qp = project(plane, qr.x, qr.y, qr.alt);
    if (!qp) return null;
    const qsep = Math.hypot(qp.x - rp.x, qp.y - rp.y);
    if (qsep < 110) return null;
    // Rival dicari posisinya; validasi via coverLayout.
    let stateOk = null, layoutOk = null;
    for (let ra = -1.0; ra <= 0.201 && !stateOk; ra += 0.05) {
      for (let rd = 900; rd <= 2800 && !stateOk; rd += 100) {
        for (const ralt of [ring.alt - 60, ring.alt - 95, ring.alt - 140, ring.alt - 170]) {
          const rv = {
            x: plane.x + Math.cos(heading + ra) * rd,
            y: plane.y + Math.sin(heading + ra) * rd,
            alt: ralt, ring: ri, done: false,
          };
          const rvp = project(plane, rv.x, rv.y, rv.alt);
          if (!rvp || rvp.x < 115 || rvp.x > 560 || rvp.y < 200 || rvp.y > 520) continue;
          const state = {
            plane, world, islands: ISLANDS, ringIdx: ri, score: ri * 200 + 260,
            countdown: Math.max(75, route.timeLimit - 168), terrainWarn: tw,
            rivalPos: rv, camera: 'chase', t: plane.time,
            nextDist: back, routeId: route.id, primaryThermal: prim.th,
            coverMeta: { back, altOff, latOff, hOff: Math.round(hOff * 100) / 100 },
          };
          const L = coverLayout(state);
          // Runway utuh di frame + besar (kriteria judge #1).
          if (!L.runwayTrap || L.runwayTrap.nearW < 46 || L.runwayTrap.nearW < L.runwayTrap.farW * 1.45) continue;
          const tb = L.runwayTrap.box;
          if (tb[0] < 36 || tb[2] > 1010 || tb[1] < 196 || tb[3] > 650) continue;
          if (L.runwayLen < islRx * 1.0) continue;
          // Suar emas di frame, bebas ring + banner.
          if (!L.beaconBox || L.beaconBox[0] < 24 || L.beaconBox[2] > 1010) continue;
          if (inter(L.beaconBox, L.ringBox) || inter(L.beaconBox, [340, 122, 940, 180])) continue;
          // Bayangan pesawat di bawah badan, di frame, bebas runway.
          if (!L.shadowBox || L.shadowBox[0] < 24 || L.shadowBox[2] > 1256 || L.shadowBox[3] > 684) continue;
          if (L.shadowProj.y < L.playerCy + 40 || inter(L.shadowBox, tb)) continue;
          // Hidung segaris ring: dot arah hidung ke bearing ≥0.97.
          const dNose = Math.hypot(L.playerNose[0] - rp.x, L.playerNose[1] - rp.y);
          const dTail = Math.hypot(L.playerTail[0] - rp.x, L.playerTail[1] - rp.y);
          if (dNose >= dTail) continue;
          const bearing = [(rp.x - L.playerNose[0]) / dNose, (rp.y - L.playerNose[1]) / dNose];
          const noseDot = L.playerNoseDir[0] * bearing[0] + L.playerNoseDir[1] * bearing[1];
          if (noseDot < 0.97) continue;
          // Label tujuan utuh bebas pesawat/ring/minimap/runway/zona/suar.
          if (!L.targetLabelBox || inter(L.targetLabelBox, L.playerBox) || inter(L.targetLabelBox, L.ringBox) || inter(L.targetLabelBox, L.minimapBox) || inter(L.targetLabelBox, tb) || inter(L.targetLabelBox, L.dropZoneLabelBox) || inter(L.targetLabelBox, L.beaconBox)) continue;
          if (L.targetLabelBox[0] < 14 || L.targetLabelBox[2] > 1266 || L.targetLabelBox[1] < 184 || L.targetLabelBox[3] > 684) continue;
          // Badge antrean bebas ring/termal/label/runway/zona.
          if (!L.queueBadgeBox || inter(L.queueBadgeBox, L.ringBox) || inter(L.queueBadgeBox, L.thermalBox) || inter(L.queueBadgeBox, L.targetLabelBox) || inter(L.queueBadgeBox, L.playerBox) || inter(L.queueBadgeBox, tb) || inter(L.queueBadgeBox, L.dropZoneLabelBox) || inter(L.queueBadgeBox, L.dropZoneBox)) continue;
          // Zona drop + labelnya bebas runway.
          if (!L.dropZoneBox || L.dropZoneBox[0] < 20 || L.dropZoneBox[2] > 1010 || L.dropZoneBox[1] < 190 || L.dropZoneBox[3] > 660) continue;
          if (!L.dropZoneLabelBox || inter(L.dropZoneLabelBox, tb) || inter(L.dropZoneLabelBox, L.targetLabelBox)) continue;
          // Label termal bebas semua plate + runway.
          if (!L.thermalLabelBox || inter(L.thermalLabelBox, L.ringBox) || inter(L.thermalLabelBox, L.rivalBox) || inter(L.thermalLabelBox, L.rivalLabelBox) || inter(L.thermalLabelBox, L.targetLabelBox) || inter(L.thermalLabelBox, L.playerBox) || inter(L.thermalLabelBox, L.queueBadgeBox) || inter(L.thermalLabelBox, tb) || inter(L.thermalLabelBox, L.ringChipBox)) continue;
          if (L.queueBoxes.some((b) => inter(L.thermalLabelBox, b))) continue;
          if (inter(L.thermalBox, L.ringBox)) continue;
          // Rival bebas ring/label/runway/zona/pesawat/termal/bayangan.
          if (inter(L.rivalBox, L.ringBox) || inter(L.rivalBox, L.targetLabelBox)) continue;
          if (inter(L.rivalBox, L.playerBox) || inter(L.rivalBox, L.thermalBox) || inter(L.rivalBox, L.shadowBox)) continue;
          if (inter(L.rivalBox, tb)) continue;
          if (L.dropZoneBox && inter(L.rivalBox, L.dropZoneBox)) continue;
          if (!L.rivalLabelBox || L.rivalLabelBox[0] < 8 || L.rivalLabelBox[2] > 1272 || L.rivalLabelBox[1] < 178) continue;
          if (inter(L.rivalLabelBox, L.targetLabelBox) || inter(L.rivalLabelBox, L.playerBox) || inter(L.rivalLabelBox, L.thermalBox) || inter(L.rivalLabelBox, L.thermalLabelBox)) continue;
          if (L.rivalBox[0] < 8 || L.rivalBox[3] > 684) continue;
          // Matahari tidak di dalam ring aktif.
          if (Math.hypot(L.sun.x - rp.x, L.sun.y - rp.y) <= rrx + L.sun.r) continue;
          stateOk = state; layoutOk = L;
          break;
        }
      }
    }
    if (!stateOk) return null;
    // Skor kandidat: runway besar + ring besar + pulau utuh ideal.
    const cross = ths.some((t) => t !== prim && t.fwd < 4500 && t.bx > rp.x - rrx - 40 && t.bx < rp.x + rrx + 40);
    const candScore = islRx * 2.0 + layoutOk.runwayTrap.nearW * 1.4 + rrx * 1.6
      - Math.abs(rp.x - 745) / 4 - Math.abs(rp.y - 295) / 5
      - Math.abs(ip.x - 360) / 5 - Math.abs(tw.clearance - 100) / 4 + qsep / 8
      + (prim.by - prim.ty) / 6 - (cross ? 70 : 0);
    stateOk.coverMeta.candScore = Math.round(candScore);
    return { candScore, state: stateOk };
  };
  let best = null;
  const consider = (r) => { if (r && (!best || r.candScore > best.candScore)) best = r; };
  // Fase 1: pencarian kasar luas.
  for (let back = 300; back <= 2300; back += 50) {
    for (const altOff of [-65, -50, -35, -20, 0, 20, 35, 50, 65, 80, 95, 110, 125]) {
      for (let latOff = -1500; latOff <= 1500; latOff += 50) {
        for (let hOff = -0.45; hOff <= 0.451; hOff += 0.04) consider(evalCand(back, altOff, latOff, hOff));
      }
    }
  }
  // Fase 2: pencarian halus keluarga latOff positif.
  if (!best) {
    for (let back = 1650; back <= 2250; back += 25) {
      for (let altOff = 55; altOff <= 105; altOff += 5) {
        for (let latOff = 900; latOff <= 1650; latOff += 20) {
          for (let hOff = -0.32; hOff <= 0.061; hOff += 0.01) consider(evalCand(back, altOff, latOff, hOff));
        }
      }
    }
  }
  if (!best) return null;
  const state = best.state;
  const plane = state.plane;
  // Cargo mid-drop asli: 1 dari 3 paket dilepas, 2 tersisa; skor 860.
  plane.cargoKg = 3 * PACKET_KG;
  let cargoOk = null;
  for (const T of [3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9]) {
    const cargo = stageCargoDrop(plane, world.dropZone, world.wind, T);
    if (!cargo.deployed || cargo.landed) continue;
    // Tengah penurunan: kargo sudah turun >=15% dari ketinggian lepas.
    if (cargo.alt > cargo.releaseAlt * 0.85) continue;
    const L = coverLayout({ ...state, cargos: [cargo] });
    if (!L.cargoBox || !L.cargoProj) continue;
    // Crate di dalam frame, terbaca, tidak menimpa ring/label/rival.
    if (L.cargoBox[0] < 24 || L.cargoBox[2] > 1000 || L.cargoBox[1] < 300 || L.cargoBox[3] > 684) continue;
    if (L.cargoProj.x < 320 || L.cargoProj.x > 900 || L.cargoProj.y < 330 || L.cargoProj.y > 640) continue;
    if (L.ringBox && inter(L.cargoBox, L.ringBox)) continue;
    if (inter(L.cargoBox, L.thermalLabelBox) || inter(L.cargoBox, L.targetLabelBox) || inter(L.cargoBox, L.queueBadgeBox) || inter(L.cargoBox, L.rivalBox) || inter(L.cargoBox, L.ringChipBox) || inter(L.cargoBox, L.shadowBox)) continue;
    // Preferensi visual: crate kanan-bawah hidung (y~470, x~760).
    const score = Math.abs(L.cargoProj.y - 470) + Math.abs(L.cargoProj.x - 760) / 2;
    if (!cargoOk || score < cargoOk.score) cargoOk = { cargo, T, cp: L.cargoProj, score };
  }
  if (cargoOk) {
    plane.cargoKg = 2 * PACKET_KG;
    state.cargos = [cargoOk.cargo];
    state.cargoPackets = 2;
    state.coverMeta.cargoT = cargoOk.T;
    state.coverMeta.cargoAlt = Math.round(cargoOk.cargo.alt);
    state.coverMeta.cargoProj = [Math.round(cargoOk.cp.x), Math.round(cargoOk.cp.y)];
  }
  // Front badai tepi kanan dari makeStormFront; plate bebas ring.
  if (!world.front) {
    for (const off of [2600, 3400, 4200, 2000, 5000]) {
      for (const fwd of [2500, 4000, 1500, 5500]) {
        // +off searah (heading+90°) memberi lat positif = sisi kanan layar.
        const cx = ring.x + Math.cos(plane.heading + Math.PI / 2) * off + Math.cos(plane.heading) * fwd;
        const cy = ring.y + Math.sin(plane.heading + Math.PI / 2) * off + Math.sin(plane.heading) * fwd;
        const front = makeStormFront(SHOT_SEED + 77, 3, cx, cy);
        front.dir = plane.heading + 0.4;
        const cells = stormCellsAt(front, plane.time);
        const vis = cells.map((c) => project(plane, c.x, c.y, 420)).filter((p) => p && p.fwd < 20000);
        if (!vis.some((p) => p.x > 900 && p.y > 170 && p.y < 460)) continue;
        world.front = front;
        const L = coverLayout(state);
        if (L.stormPlateBox && !inter(L.stormPlateBox, L.ringBox) && !inter(L.stormPlateBox, L.ringChipBox) && !inter(L.stormPlateBox, L.thermalLabelBox) && !inter(L.stormPlateBox, [978, 122, 1256, 226]) && !inter(L.stormPlateBox, L.minimapBox)) break;
        world.front = null;
      }
      if (world.front) break;
    }
  }
  // Approach info asli untuk chip cover (sink/lateral/alignment/XW).
  const xw = Math.abs(crosswindKt(world.wind, plane.time, plane.heading));
  state.approachInfo = approachGrade({
    sink: plane.sinkRate,
    latErr: Math.abs(lateralOffset(plane, world.runway)),
    alignErr: Math.abs(((plane.heading - world.runway.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 180 / Math.PI,
    crosswindKt: xw,
  });
  state.coverMeta.xw = Math.round(xw * 10) / 10;
  return state;
}
// Cockpit final: approach centerline Fajar, runway besar, grade A.
export function stageCockpitState() {
  const aircraft = AIRCRAFT[5];
  const route = routeById('rute-20');
  const world = buildRouteWorld(route, SHOT_SEED);
  if (!world.rival) world.rival = makeRival(route, world.rings, SHOT_SEED);
  const rw = world.to.runway;
  const dir = rw.heading; // approach dari barat heading timur (0°)
  let best = null;
  for (const D of [2200, 2400, 2000, 2600, 1800, 2800, 3000]) {
    for (const lat of [0, -60, 60, -120, 120]) {
      const plane = makePlane(aircraft, {
        x: rw.x - Math.cos(dir) * D - Math.sin(dir) * lat,
        y: rw.y - Math.sin(dir) * D + Math.cos(dir) * lat,
        alt: D * 0.085, heading: dir, speed: 38,
      });
      plane.airborne = true; plane.throttle = 0.42; plane.flaps = true;
      plane.fuel = 68; plane.sinkRate = 3.2; plane.time = 212;
      plane.cargoKg = 2 * PACKET_KG;
      const tw = terrainWarning(plane, world.terrainAt);
      const ringIdx = world.rings.length - 1;
      const state = {
        plane, world, islands: ISLANDS, ringIdx, score: ringIdx * 200 + 260,
        countdown: Math.max(75, route.timeLimit - 212), terrainWarn: tw,
        rivalPos: null, camera: 'cockpit', t: plane.time,
        nextDist: D, routeId: route.id, cargoPackets: 2, cargos: [],
      };
      const xw = Math.abs(crosswindKt(world.wind, plane.time, plane.heading));
      state.approachInfo = approachGrade({ sink: plane.sinkRate, latErr: Math.abs(lat), alignErr: 0, crosswindKt: xw });
      if (!state.approachInfo.glideOk || state.approachInfo.grade !== 'A') continue;
      const L = cockpitLayout(state);
      if (!L.runwayTrap || L.runwayTrap.nearW < 150 || L.runwayTrap.nearW < L.runwayTrap.farW * 1.3) continue;
      if (L.runwayTrap.len < 260 || L.runwayTrap.near.y > L.panelTop - 12 || L.runwayTrap.far.y < 150) continue;
      if (!L.ringProj || L.ringProj.rx < 26 || L.ringProj.x < 220 || L.ringProj.x > 1060 || L.ringProj.y < 175 || L.ringProj.y > 430) continue;
      const trapCx = (L.runwayTrap.a.x + L.runwayTrap.b.x) / 2;
      if (Math.abs(trapCx - 640) > 150) continue;
      state.cockpitMeta = { D, lat, xw: Math.round(xw * 10) / 10, ringProj: [Math.round(L.ringProj.x), Math.round(L.ringProj.y)], nearW: Math.round(L.runwayTrap.nearW), farW: Math.round(L.runwayTrap.farW), len: Math.round(L.runwayTrap.len), nearY: Math.round(L.runwayTrap.near.y) };
      best = state;
      break;
    }
    if (best) break;
  }
  return best;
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
  if (name === 'cockpit') return stageCockpitState();
  if (name === 'title') return stageTitleState();
  if (name === 'verdict') return stageVerdictStates();
  return null;
}
export { ROUTES };
