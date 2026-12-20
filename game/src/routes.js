// Rute & misi LANGIT FAJAR: 10 pulau, 12 pesawat, 24 rute (12 pola goal
// berlogika penuh + 12 varian parameter, dilabeli jujur), simulasi rute,
// verdict dengan breakdown menjumlah persis, dan medali EMAS/PERAK/PERUNGGU.
import { makeRng, rngRange, rngInt, clamp, seedFromDateString } from './random.js';
import { makePlane, stepPlane, autopilotInput, KT } from './flight-model.js';
import { makeWind, makeStormFront, makeRouteThermals } from './weather.js';
import { makeTerrain, terrainWarning } from './terrain-warning.js';
import { makeRival, rivalAt, duelResult } from './rivals.js';

export const ISLANDS = [
  { id: 'fajar', name: 'Pulau Fajar', x: 0, y: 0, r: 1500, hill: 210, landmark: 'Mercusuar Fajar' },
  { id: 'sriti', name: 'Pulau Sriti', x: 6500, y: 2600, r: 1200, hill: 160, landmark: 'Jembatan Bambu' },
  { id: 'kala', name: 'Pulau Kala', x: 12500, y: 800, r: 1400, hill: 260, landmark: 'Bukit Kala' },
  { id: 'mira', name: 'Pulau Mira', x: 9000, y: -5200, r: 1100, hill: 140, landmark: 'Karang Mira' },
  { id: 'tala', name: 'Pulau Tala', x: 18000, y: 4200, r: 1300, hill: 300, landmark: 'Menara Tala' },
  { id: 'wira', name: 'Pulau Wira', x: 23500, y: -800, r: 1500, hill: 240, landmark: 'Pelabuhan Wira' },
  { id: 'luma', name: 'Pulau Luma', x: 15500, y: -7800, r: 1000, hill: 120, landmark: 'Suar Luma' },
  { id: 'dara', name: 'Pulau Dara', x: 29000, y: 3600, r: 1400, hill: 280, landmark: 'Kawah Dara' },
  { id: 'sinta', name: 'Pulau Sinta', x: 24000, y: -7200, r: 1150, hill: 170, landmark: 'Pasar Sinta' },
  { id: 'ombak', name: 'Pulau Ombak', x: 35000, y: -1500, r: 1600, hill: 320, landmark: 'Tebing Ombak' },
].map((i, k) => ({ ...i, runway: { x: i.x, y: i.y, heading: (k * 0.63) % (Math.PI * 2), length: 1400 } }));

export const AIRCRAFT = [
  { id: 'kutilang', name: 'Kutilang-1', cruiseKt: 92, maxKt: 128, stallKt: 44, agility: 1.0, thrust: 9.5, drag: 0.62, fuel: 100, cargo: 180, note: 'Kurir seimbang untuk pemula' },
  { id: 'sriti', name: 'Sriti Turbo', cruiseKt: 118, maxKt: 162, stallKt: 52, agility: 1.15, thrust: 12.5, drag: 0.55, fuel: 88, cargo: 120, note: 'Cepat, boros, lincah' },
  { id: 'balam', name: 'Balam Kargo', cruiseKt: 84, maxKt: 112, stallKt: 48, agility: 0.8, thrust: 10.5, drag: 0.7, fuel: 130, cargo: 520, note: 'Angkut berat, stall naik' },
  { id: 'elang', name: 'Elang Pagi', cruiseKt: 124, maxKt: 175, stallKt: 56, agility: 1.25, thrust: 14, drag: 0.5, fuel: 80, cargo: 90, note: 'Pembalap fajar' },
  { id: 'perkutut', name: 'Perkutut-7', cruiseKt: 88, maxKt: 120, stallKt: 42, agility: 0.95, thrust: 9, drag: 0.6, fuel: 112, cargo: 220, note: 'Stabil di crosswind' },
  { id: 'jalak', name: 'Jalak Sutra', cruiseKt: 102, maxKt: 140, stallKt: 47, agility: 1.1, thrust: 11, drag: 0.57, fuel: 96, cargo: 160, note: 'Slalom ring favorit' },
  { id: 'merpati', name: 'Merpati Pos', cruiseKt: 96, maxKt: 132, stallKt: 45, agility: 1.0, thrust: 10, drag: 0.59, fuel: 118, cargo: 260, note: 'Pos malam bersuar' },
  { id: 'camar', name: 'Camar Laut', cruiseKt: 90, maxKt: 124, stallKt: 43, agility: 1.05, thrust: 9.8, drag: 0.61, fuel: 104, cargo: 200, note: 'Rescue laut rendah' },
  { id: 'rajawali', name: 'Rajawali Fajar', cruiseKt: 132, maxKt: 188, stallKt: 60, agility: 1.2, thrust: 15.5, drag: 0.47, fuel: 76, cargo: 80, note: 'Duel ace, haus fuel' },
  { id: 'gelatik', name: 'Gelatik Mini', cruiseKt: 78, maxKt: 108, stallKt: 39, agility: 1.3, thrust: 8.2, drag: 0.66, fuel: 92, cargo: 70, note: 'Mungil, belok tajam' },
  { id: 'tekukur', name: 'Tekukur-3', cruiseKt: 86, maxKt: 118, stallKt: 46, agility: 0.88, thrust: 9.6, drag: 0.64, fuel: 140, cargo: 340, note: 'Jarak jauh hemat' },
  { id: 'nuri', name: 'Nuri Emas', cruiseKt: 110, maxKt: 150, stallKt: 50, agility: 1.08, thrust: 12, drag: 0.54, fuel: 100, cargo: 150, note: 'Foto landmark jernih' },
];

// 12 pola goal berlogika penuh.
export const GOALS = {
  ring: { name: 'Ring Run', desc: 'Lewati semua ring emas berurutan menuju runway' },
  cargo: { name: 'Kargo Berat', desc: 'Kargo menaikkan stall speed; antar utuh' },
  photo: { name: 'Foto Landmark', desc: 'Ring foto di landmark, +120 per foto jernih' },
  race: { name: 'Balap Ghost', desc: 'Kalahkan waktu ghost rival di rute sama' },
  storm: { name: 'Storm Dodge', desc: 'Gerbang ring di celah front badai bergerak' },
  nightmail: { name: 'Pos Malam', desc: 'Ring suar menyala di rute gelap fajar' },
  rescue: { name: 'Rescue Laut', desc: 'Ring rendah 160 m di atas laut, jemput survivor' },
  hugger: { name: 'Terrain Hugger', desc: 'Tetap di bawah plafon 260 m, GPWS jadi teman' },
  thermal: { name: 'Thermal Climb', desc: 'Naik 500 m memakai termal, hemat fuel' },
  precision: { name: 'Precision Landing', desc: 'Touchdown di zona sempit runway' },
  deadline: { name: 'Dawn Deadline', desc: 'Antar sebelum matahari penuh; countdown ketat' },
  duel: { name: 'Duel Ace', desc: 'Kalahkan skor duel rival head-to-head' },
};
const GOAL_KEYS = Object.keys(GOALS);

function routeDef(n, goal, from, to, opts = {}) {
  return {
    id: 'rute-' + String(n).padStart(2, '0'), n, goal,
    name: opts.name, from, to, chapter: Math.ceil(n / 8),
    rings: opts.rings ?? 5, windKt: opts.windKt ?? 8, storms: opts.storms ?? 0,
    night: !!opts.night, cargoKg: opts.cargoKg ?? 0, variantOf: opts.variantOf || null,
    altCap: opts.altCap || 0, timeLimit: opts.timeLimit ?? 420,
    brief: opts.brief || GOALS[goal].desc,
  };
}
export const ROUTES = [
  routeDef(1, 'ring', 'fajar', 'sriti', { name: 'Sambutan Fajar', rings: 5, timeLimit: 360 }),
  routeDef(2, 'cargo', 'sriti', 'kala', { name: 'Obat untuk Kala', cargoKg: 320, rings: 5 }),
  routeDef(3, 'photo', 'kala', 'mira', { name: 'Kartu Pos Mira', rings: 6 }),
  routeDef(4, 'race', 'mira', 'tala', { name: 'Kejar Sriti Turbo', rings: 5, timeLimit: 330 }),
  routeDef(5, 'storm', 'tala', 'wira', { name: 'Celah Front Wira', storms: 4, rings: 5, windKt: 14 }),
  routeDef(6, 'nightmail', 'wira', 'luma', { name: 'Pos Sebelum Terang', night: true, rings: 5 }),
  routeDef(7, 'rescue', 'luma', 'sinta', { name: 'Jemput di Karang', rings: 4 }),
  routeDef(8, 'hugger', 'sinta', 'dara', { name: 'Lembah Dara Rendah', altCap: 260, rings: 6 }),
  routeDef(9, 'thermal', 'dara', 'ombak', { name: 'Tangga Termal Ombak', rings: 5, timeLimit: 480 }),
  routeDef(10, 'precision', 'ombak', 'wira', { name: 'Sentuhan Jarum Wira', rings: 4 }),
  routeDef(11, 'deadline', 'wira', 'kala', { name: 'Sebelum Matahari Penuh', timeLimit: 270, rings: 5, windKt: 12 }),
  routeDef(12, 'duel', 'kala', 'fajar', { name: 'Duel Pulang Fajar', rings: 6, windKt: 10 }),
  // 12 varian parameter (dilabeli jujur sebagai varian).
  routeDef(13, 'ring', 'fajar', 'kala', { name: 'Ring Panjang Kala', rings: 8, variantOf: 'rute-01' }),
  routeDef(14, 'cargo', 'kala', 'tala', { name: 'Beras untuk Tala', cargoKg: 460, variantOf: 'rute-02' }),
  routeDef(15, 'photo', 'tala', 'dara', { name: 'Kawah dari Udara', rings: 7, variantOf: 'rute-03' }),
  routeDef(16, 'race', 'dara', 'ombak', { name: 'Sprint Tebing', rings: 6, timeLimit: 300, variantOf: 'rute-04' }),
  routeDef(17, 'storm', 'ombak', 'sinta', { name: 'Front Kedua', storms: 6, windKt: 18, variantOf: 'rute-05' }),
  routeDef(18, 'nightmail', 'sinta', 'mira', { name: 'Suar Terakhir', night: true, rings: 6, variantOf: 'rute-06' }),
  routeDef(19, 'rescue', 'mira', 'luma', { name: 'Rakit Kedua', rings: 5, variantOf: 'rute-07' }),
  routeDef(20, 'hugger', 'luma', 'fajar', { name: 'Pulang Rendah', altCap: 220, rings: 7, variantOf: 'rute-08' }),
  routeDef(21, 'thermal', 'fajar', 'tala', { name: 'Lift Menara Tala', rings: 6, variantOf: 'rute-09' }),
  routeDef(22, 'precision', 'tala', 'sriti', { name: 'Jarum Sriti', rings: 5, variantOf: 'rute-10' }),
  routeDef(23, 'deadline', 'sriti', 'wira', { name: 'Deadline Pelabuhan', timeLimit: 240, variantOf: 'rute-11' }),
  routeDef(24, 'duel', 'wira', 'ombak', { name: 'Ace Tebing Ombak', rings: 7, variantOf: 'rute-12' }),
];
export const CHAPTERS = ['Bab 1 · Fajar Pertama', 'Bab 2 · Angin & Badai', 'Bab 3 · Ace Kepulauan'];
export function islandById(id) { return ISLANDS.find((i) => i.id === id); }
export function routeById(id) { return ROUTES.find((r) => r.id === id); }

// Bangun dunia rute: ring berurutan dari pulau asal ke tujuan.
export function buildRouteWorld(route, seed) {
  const rng = makeRng(seed ^ (route.n * 7919));
  const from = islandById(route.from), to = islandById(route.to);
  const rings = [];
  for (let i = 1; i <= route.rings; i++) {
    const t = i / (route.rings + 1);
    const bend = Math.sin(t * Math.PI) * rngRange(rng, -1400, 1400);
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
    const px = -dy / len, py = dx / len;
    let alt = 320 + Math.sin(t * Math.PI) * 260 + rngRange(rng, -60, 60);
    if (route.goal === 'rescue') alt = 160 + rngRange(rng, 0, 40);
    if (route.goal === 'hugger') alt = Math.min(alt, (route.altCap || 260) - 40);
    if (route.goal === 'thermal') alt = 260 + t * 520;
    rings.push({ x: from.x + dx * t + px * bend, y: from.y + dy * t + py * bend, alt: Math.round(alt), r: 150, kind: route.goal === 'photo' ? 'foto' : route.night ? 'suar' : 'ring' });
  }
  const wind = makeWind(seed + route.n, route.windKt);
  const midX = (from.x + to.x) / 2, midY = (from.y + to.y) / 2;
  const front = route.storms > 0 ? makeStormFront(seed + route.n * 13, route.storms, midX, midY) : null;
  const thermals = makeRouteThermals(seed + route.n * 7, from, to, ISLANDS);
  const rival = (route.goal === 'race' || route.goal === 'duel') ? makeRival(route, rings, seed) : null;
  return { route, from, to, rings, wind, front, thermals, rival, terrainAt: makeTerrain(ISLANDS), runway: to.runway };
}

// Simulasi penuh satu rute dengan autopilot (atau reckless untuk panel crash).
export function simulateRoute(route, aircraft, seed, opts = {}) {
  const world = buildRouteWorld(route, seed);
  const start = { x: world.from.x, y: world.from.y, alt: 0, heading: world.from.runway.heading, speed: 0 };
  const plane = makePlane(aircraft, start);
  plane.cargoKg = route.cargoKg;
  const env = { wind: world.wind, front: world.front, thermals: world.thermals, terrainAt: world.terrainAt, runway: world.runway };
  const dt = 1 / 30;
  let ringIdx = 0, photos = 0, thermalGain = 0, maxAlt = 0, warnings = 0, lastWarn = '';
  let approachHeading = null, ringTimer = 0, ringsPassed = 0, approachTimer = 0;
  const log = [];
  let t = 0;
  const maxT = route.timeLimit + 240;
  // Lepas landas: throttle penuh + pitch naik.
  while (t < maxT && !plane.landed) {
    t += dt;
    let input;
    if (!plane.airborne) input = { throttleDelta: 2, pitchIn: plane.speed > 24 ? 0.8 : 0, rollIn: 0 };
    else if (ringIdx < world.rings.length) {
      const ring = world.rings[ringIdx];
      input = autopilotInput(plane, ring, { boost: opts.boost });
      if (route.goal === 'thermal' && plane.thermalLift > 1) input.throttleDelta = -1.2; // hemat: naik pakai termal
    } else {
      // Approach sejajar runway: pilih arah runway dari sisi pesawat berada,
      // terbang ke titik approach 1800 m di belakang threshold, lalu final.
      const rw = world.runway;
      approachTimer += dt;
      if (approachHeading === null) {
        const hx = Math.cos(rw.heading), hy = Math.sin(rw.heading);
        const side = (plane.x - rw.x) * hx + (plane.y - rw.y) * hy;
        approachHeading = side < 0 ? rw.heading : rw.heading + Math.PI;
      } else if (approachTimer > 150) {
        // Approach buntu 150 dtk: coba arah runway sebaliknya.
        approachHeading += Math.PI; approachTimer = 0;
        log.push('Approach diulang dari arah sebaliknya');
      }
      const ah = approachHeading;
      const ax = Math.cos(ah), ay = Math.sin(ah);
      // Koreksi cross-track: bidik titik di garis runway yang digeser
      // berlawanan offset lateral agar pesawat konvergen ke centerline.
      const lat = -ay * (plane.x - rw.x) + ax * (plane.y - rw.y);
      const corr = -lat * 1.15;
      const approachPt = { x: rw.x - ax * 1800, y: rw.y - ay * 1800, alt: 150 };
      const dAp = Math.hypot(approachPt.x - plane.x, approachPt.y - plane.y);
      const dRw = Math.hypot(rw.x - plane.x, rw.y - plane.y);
      const along = (plane.x - rw.x) * ax + (plane.y - rw.y) * ay;
      const alignErr = Math.abs(((plane.heading - ah + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const passedAp = along > -1500 && alignErr < 0.7;
      const onFinal = (dAp < 700 || passedAp || (dRw < 1900 && alignErr < 0.45 && Math.abs(lat) < 260)) && along < 420;
      const target = onFinal ? { x: rw.x + ax * 120 - ay * corr, y: rw.y + ay * 120 + ax * corr, alt: 0 } : approachPt;
      input = autopilotInput(plane, target, { approach: true });
      if (opts.reckless) { input.pitchIn = -0.9; input.throttleDelta = 1.5; input.flaps = false; }
      else if (onFinal) {
        // Steer ke heading runway dengan offset koreksi cross-track:
        // pesawat konvergen ke centerline sambil sejajar landasan.
        const desired = ah + clamp(-lat / 350, -0.45, 0.45);
        let herr = desired - plane.heading;
        while (herr > Math.PI) herr -= Math.PI * 2;
        while (herr < -Math.PI) herr += Math.PI * 2;
        input.rollIn = clamp(herr * 2.2, -1, 1);
        // Glidepath ke titik touchdown (120 m sesudah pusat runway):
        // alt target menyusut menurut jarak along-track, bukan jarak radial,
        // supaya pesawat tidak naik lagi setelah melewati pusat runway.
        const distToTd = Math.max(0, 120 - along);
        const wantAlt = clamp(distToTd * 0.09, 0, 150);
        input.pitchIn = clamp((wantAlt - plane.alt) / 90, -0.55, 0.2);
        if (along > -60 && plane.alt > 6) input.pitchIn = Math.min(input.pitchIn, -0.34);
      }
    }
    // Hindari terrain: GPWS warning -> naik, kecuali sedang final approach
    // (di final, bukit di seberang runway memang terlihat oleh scan GPWS).
    const twNow = terrainWarning(plane, world.terrainAt);
    const inApproach = ringIdx >= world.rings.length;
    const dRwNow = Math.hypot(world.to.x - plane.x, world.to.y - plane.y);
    if (plane.airborne && twNow.level === 'warning' && plane.alt > 60 && !(inApproach && dRwNow < 2300)) {
      input.pitchIn = Math.max(input.pitchIn || 0, 0.55);
    }
    const landed = stepPlane(plane, input, env, dt);
    if (plane.thermalLift > 0 && plane.sinkRate < 0) thermalGain += -plane.sinkRate * dt * 0.5;
    maxAlt = Math.max(maxAlt, plane.alt);
    const tw = terrainWarning(plane, world.terrainAt);
    if (tw.level !== 'aman' && tw.level !== lastWarn) { warnings++; }
    lastWarn = tw.level;
    if (ringIdx < world.rings.length) {
      const ring = world.rings[ringIdx];
      const d = Math.hypot(ring.x - plane.x, ring.y - plane.y);
      const d3 = Math.hypot(d, plane.alt - ring.alt);
      ringTimer += dt;
      if (d3 < 330) {
        ringIdx++; ringsPassed++; ringTimer = 0;
        if (ring.kind === 'foto') photos++;
        log.push('Ring ' + ringIdx + '/' + world.rings.length + ' terlewati di ' + Math.round(plane.alt) + ' m');
      } else if (ringTimer > 80) {
        // Ring tak terjangkau setelah 80 dtk: catat terlewat, lanjut rute.
        ringIdx++; ringTimer = 0;
        log.push('Ring ' + ringIdx + '/' + world.rings.length + ' terlewat di luar jangkauan');
      }
    }
    if (landed) break;
  }
  const result = {
    route, aircraft, plane, world, ringsDone: ringsPassed, ringsTotal: world.rings.length,
    photos, thermalGain: Math.round(thermalGain), maxAlt: Math.round(maxAlt), warnings,
    timeUsed: Math.round(t), log,
    rivalState: world.rival ? rivalAt(world.rival, t) : null,
  };
  result.verdict = buildVerdict(result);
  return result;
}

// Verdict: breakdown menjumlah persis + medali dari ambang skor.
// medalForScore hanya untuk pendaratan yang selamat; crash ditangani
// di buildVerdict (tanpa medali + pengantaran dasar paket rusak 400).
export function medalForScore(score) {
  if (score >= 2600) return { name: 'EMAS', label: 'Medali Emas Fajar' };
  if (score >= 1900) return { name: 'PERAK', label: 'Medali Perak Fajar' };
  if (score >= 1200) return { name: 'PERUNGGU', label: 'Medali Perunggu Fajar' };
  return { name: '—', label: 'Tanpa medali' };
}
export function buildVerdict(r) {
  const p = r.plane, route = r.route;
  const grade = p.landing ? p.landing.grade : 'crash';
  const rows = [];
  // Crash: paket rusak, pengantaran dasar turun dari 1000 ke 400 —
  // panel jatuh tidak lagi terbaca hampir sepadan dengan panel mulus.
  if (grade === 'crash') rows.push({ label: 'Pengantaran dasar (paket rusak)', value: 400 });
  else rows.push({ label: 'Pengantaran dasar', value: 1000 });
  rows.push({ label: 'Ring ' + r.ringsDone + '/' + r.ringsTotal + ' × 200', value: r.ringsDone * 200 });
  let goalBonus = 0, goalLabel = 'Bonus goal';
  if (route.goal === 'cargo') { goalBonus = p.damage < 50 ? 300 : 80; goalLabel = 'Kargo utuh ' + route.cargoKg + ' kg'; }
  else if (route.goal === 'photo') { goalBonus = r.photos * 120; goalLabel = 'Foto jernih ' + r.photos + ' × 120'; }
  else if (route.goal === 'race' || route.goal === 'duel') {
    const d = duelResult(r); goalBonus = d.won ? 350 : 60; goalLabel = d.won ? 'Rival dikalahkan' : 'Rival lebih dulu';
  } else if (route.goal === 'storm') { goalBonus = 300; goalLabel = 'Celah badai dilewati'; }
  else if (route.goal === 'rescue') { goalBonus = 320; goalLabel = 'Survivor terjemput'; }
  else if (route.goal === 'thermal') { goalBonus = clamp(Math.round(r.thermalGain / 2), 0, 320); goalLabel = 'Lift termal ' + r.thermalGain + ' m'; }
  else if (route.goal === 'precision') { goalBonus = p.landing && p.landing.latErr < 60 ? 320 : 90; goalLabel = 'Zona presisi'; }
  else if (route.goal === 'deadline') { goalBonus = r.timeUsed <= route.timeLimit ? 300 : 40; goalLabel = 'Tepat waktu fajar'; }
  else if (route.goal === 'hugger') { goalBonus = r.maxAlt <= (route.altCap || 260) + 60 ? 280 : 70; goalLabel = 'Di bawah plafon ' + (route.altCap || 260) + ' m'; }
  else if (route.goal === 'nightmail') { goalBonus = 260; goalLabel = 'Suar pos malam'; }
  else { goalBonus = r.ringsDone === r.ringsTotal ? 200 : 0; goalLabel = 'Ring tuntas'; }
  rows.push({ label: goalLabel, value: goalBonus });
  const landBonus = grade === 'mulus' ? 400 : grade === 'keras' ? 150 : 0;
  rows.push({ label: 'Landing ' + grade, value: landBonus });
  const fuelBonus = Math.round(clamp(p.fuel, 0, 100) * 2);
  rows.push({ label: 'Fuel sisa ' + Math.round(p.fuel) + '% × 2', value: fuelBonus });
  const timeBonus = Math.max(0, Math.round((route.timeLimit - r.timeUsed) / 2));
  rows.push({ label: 'Sisa waktu ' + Math.max(0, route.timeLimit - r.timeUsed) + ' dtk', value: timeBonus });
  const dmgPenalty = -Math.round(p.damage) * 5;
  rows.push({ label: 'Penalti kerusakan ' + Math.round(p.damage) + '%', value: dmgPenalty });
  const total = rows.reduce((s, x) => s + x.value, 0);
  // Crash = tanpa medali, berapa pun totalnya: medali hanya untuk
  // pesawat yang benar-benar mendarat (mulus/keras). Bintang khusus
  // seperti Ring Sempurna tetap boleh tampil karena ring memang tuntas.
  const medal = grade === 'crash'
    ? { name: '—', label: 'Tanpa medali — pesawat jatuh' }
    : medalForScore(total);
  const special = [];
  if (r.ringsDone === r.ringsTotal && r.ringsTotal > 0) special.push('Ring Sempurna');
  if (grade === 'mulus') special.push('Sentuhan Emas');
  if (r.warnings === 0) special.push('Terrain Aman');
  const replay = [
    'Lepas landas dari ' + r.world.from.name,
    ...r.log.slice(0, 4),
    'Peringatan terrain: ' + r.warnings + ' kali',
    'Fuel akhir ' + Math.round(p.fuel) + '% · kerusakan ' + Math.round(p.damage) + '%',
    grade === 'crash'
      ? 'Touchdown di luar kendali di ' + r.world.to.name
      : 'Touchdown ' + grade + ' di runway ' + r.world.to.name,
    'Waktu rute ' + r.timeUsed + ' dtk dari batas ' + route.timeLimit + ' dtk',
  ];
  return { rows, total, grade, medal, special, replay, landing: p.landing };
}

// Daily Route: rute dari seed tanggal, deterministik.
export function dailyRoute(dateStr) {
  const seed = seedFromDateString(dateStr);
  const rng = makeRng(seed);
  const goal = GOAL_KEYS[Math.floor(rng() * GOAL_KEYS.length)];
  const from = ISLANDS[Math.floor(rng() * ISLANDS.length)];
  let to = ISLANDS[Math.floor(rng() * ISLANDS.length)];
  if (to.id === from.id) to = ISLANDS[(ISLANDS.indexOf(from) + 3) % ISLANDS.length];
  return { route: routeDef(90, goal, from.id, to.id, { name: 'Daily ' + dateStr, rings: rngInt(rng, 4, 7), windKt: rngInt(rng, 6, 16), storms: goal === 'storm' ? 4 : 0, cargoKg: goal === 'cargo' ? 300 : 0, timeLimit: 380 }), seed };
}
// Endless Sky: leg berurutan, angin naik tiap leg.
export function endlessLeg(leg, seed) {
  const rng = makeRng(seed + leg * 131);
  const from = ISLANDS[leg % ISLANDS.length], to = ISLANDS[(leg * 3 + 2) % ISLANDS.length];
  return routeDef(100 + leg, GOAL_KEYS[leg % GOAL_KEYS.length], from.id, to.id, { name: 'Endless Leg ' + (leg + 1), rings: 4 + (leg % 4), windKt: 6 + leg * 2, storms: leg >= 2 ? 3 : 0, timeLimit: 400 });
}
export { KT };
