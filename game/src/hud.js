// HUD, judul, Atlas, verdict LANGIT FAJAR.
import { W, H, plate, drawPlane } from './render.js';
import { GOALS, CHAPTERS, AIRCRAFT, ROUTES } from './routes.js';
import { routeCards, aircraftCards, landmarkCards, systemCards } from './atlas.js';
import { terrainLabel } from './terrain-warning.js';
import { crosswindKt, gustAt } from './weather.js';
import { packetsAboard } from './cargo-drop.js';

function box(ctx, x, y, w, label, value, accent) {
  ctx.fillStyle = 'rgba(8,14,30,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 86, 10); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(160,200,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y + 30);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px sans-serif';
  ctx.fillText(value, x + 14, y + 74);
}
export function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
export function drawHud(ctx, state) {
  const { plane, world, ringIdx, score, countdown, terrainWarn, t } = state;
  const speedKt = Math.round(plane.speed / 0.514);
  const hdg = String(Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0');
  box(ctx, 24, 20, 190, 'ALTITUDE', Math.round(plane.alt) + ' m');
  box(ctx, 226, 20, 190, 'SPEED', speedKt + ' kt');
  box(ctx, 428, 20, 190, 'HEADING', hdg + '°');
  box(ctx, 630, 20, 190, 'FUEL', Math.round(plane.fuel) + '%', plane.fuel < 25 ? '#ff5544' : undefined);
  box(ctx, 832, 20, 190, 'SKOR', String(score));
  // Countdown besar kanan-atas.
  const urgent = countdown < 60;
  ctx.fillStyle = urgent ? 'rgba(90,12,16,0.92)' : 'rgba(8,14,30,0.88)';
  ctx.beginPath(); ctx.roundRect(1034, 20, 222, 86, 10); ctx.fill();
  ctx.strokeStyle = urgent ? '#ff5544' : '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffd9a8'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('SISA WAKTU', 1048, 50);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 46px sans-serif';
  ctx.fillText(fmtTime(countdown), 1048, 96);
  // Terrain warning banner (berkedip saat WARNING).
  if (terrainWarn && terrainWarn.level !== 'aman') {
    const warn = terrainWarn.level === 'warning';
    const blink = warn && Math.floor(t * 2.4) % 2 === 0;
    ctx.fillStyle = warn ? (blink ? '#c81e1e' : '#8f1414') : '#b97d10';
    ctx.beginPath(); ctx.roundRect(W / 2 - 300, 122, 600, 58, 10); ctx.fill();
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ ' + terrainLabel(terrainWarn) + ' · ' + terrainWarn.clearance + ' m', W / 2, 163);
  }
  // Stall / overspeed / gust strip kiri.
  let sy = 122;
  if (plane.stalled) { plate(ctx, 24, sy + 26, 'STALL — TURUNKAN HIDUNG', '#ffffff', '#c81e1e', 24); sy += 48; }
  if (plane.overspeed) { plate(ctx, 24, sy + 26, 'OVERSPEED — KURANGI THROTTLE', '#1a1206', '#ffd23f', 24); sy += 48; }
  const xw = world.wind ? crosswindKt(world.wind, t, plane.heading) : 0;
  const gust = world.wind ? gustAt(world.wind, t) / 0.514 : 0;
  plate(ctx, 24, sy + 26, 'ANGIN XW ' + Math.abs(Math.round(xw)) + ' kt · GUST +' + Math.max(0, Math.round(gust)) + ' kt', '#dff2ff', 'rgba(8,30,50,0.88)', 21);
  if (plane.thermalLift > 0.3) plate(ctx, 24, sy + 74, 'TERMAL +' + plane.thermalLift.toFixed(1) + ' m/s', '#06222b', '#8cf0ff', 22);
  // Chip kargo + approach grade asli kiri-bawah (state asli).
  let cy = H - 152;
  const packets = state.cargoPackets ?? packetsAboard(plane);
  if (state.approachInfo) {
    const ai = state.approachInfo;
    const glideTxt = ai.glideOk ? 'OK' : (ai.sink > 4.6 ? 'CURAM' : 'DANGKAL');
    plate(ctx, 24, cy, 'APPROACH ' + ai.grade + ' · GLIDE ' + glideTxt + ' · XW ' + Math.round(ai.crosswindKt) + ' kt', '#06222b', '#8cf0ff', 26);
    cy -= 54;
  }
  if (packets > 0 || (state.cargos && state.cargos.length)) {
    plate(ctx, 24, cy, 'KARGO ' + packets + ' PAKET · SPACE LEPAS', '#ffe9b0', 'rgba(43,21,3,0.92)', 24);
  }
  // Duel: "RING TUNTAS" = ring terlewati.
  if (world.rival && state.rivalPos) {
    ctx.fillStyle = 'rgba(40,8,28,0.88)';
    ctx.beginPath(); ctx.roundRect(978, 122, 278, 104, 10); ctx.fill();
    ctx.strokeStyle = '#ff7ab0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd9ec'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('DUEL RIVAL', 994, 150);
    ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('KAMU · RING TUNTAS ' + ringIdx + '/' + world.rings.length, 994, 182);
    ctx.fillStyle = '#ffb9d9';
    ctx.fillText('RIVAL · RING TUNTAS ' + state.rivalPos.ring + '/' + world.rings.length, 994, 212);
  }
  drawMinimap(ctx, state);
  // Banner misi bawah 2 baris utuh.
  const stripY = H - 108, stripH = 84;
  ctx.fillStyle = 'rgba(8,14,30,0.92)';
  ctx.beginPath(); ctx.roundRect(28, stripY, W - 56, stripH, 12); ctx.fill();
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 27px sans-serif';
  const route = world.route;
  ctx.fillText('RUTE ' + String(route.n).padStart(2, '0') + ' ' + route.name.toUpperCase() + ' · ' + GOALS[route.goal].name.toUpperCase(), 48, stripY + 36);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 23px sans-serif';
  const next = ringIdx < world.rings.length ? 'RING ' + (ringIdx + 1) + '/' + world.rings.length + ' · ' + Math.round(state.nextDist || 0) + ' m' : 'RUNWAY ' + world.to.name.replace('Pulau ', '').toUpperCase();
  ctx.fillText(next + ' · SKOR ' + score + ' · DAMAGE ' + Math.round(plane.damage) + '%', 48, stripY + 66);
  // Proyeksi medali: skor berjalan + ring tersisa + dasar pengantaran verdict.
  const projected = score + (world.rings.length - ringIdx) * 200 + 1000;
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PROYEKSI MEDALI: ' + (projected >= 2600 ? 'EMAS' : projected >= 1900 ? 'PERAK' : projected >= 1200 ? 'PERUNGGU' : '—'), W - 48, stripY + 51);
}
function drawMinimap(ctx, state) {
  const { plane, world, ringIdx } = state;
  const mx = W - 238, my = H - 322, mw = 210, mh = 210;
  ctx.fillStyle = 'rgba(8,20,36,0.9)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('PETA RUTE', mx + 10, my + 22);
  // Minimap fit-bounds rute.
  const fitPts = [{ x: world.from.x, y: world.from.y }, ...world.rings, { x: world.to.x, y: world.to.y }, { x: plane.x, y: plane.y }];
  let minX = Math.min(...fitPts.map((p) => p.x)), maxX = Math.max(...fitPts.map((p) => p.x));
  let minY = Math.min(...fitPts.map((p) => p.y)), maxY = Math.max(...fitPts.map((p) => p.y));
  const padX = (maxX - minX) * 0.16 + 600, padY = (maxY - minY) * 0.16 + 600;
  minX -= padX; maxX += padX; minY -= padY; maxY += padY;
  const sx = (x) => mx + 12 + ((x - minX) / (maxX - minX)) * (mw - 24);
  const sy = (y) => my + mh - 14 - ((y - minY) / (maxY - minY)) * (mh - 46);
  // Garis rute asal→ring→tujuan.
  const routePts = [{ x: world.from.x, y: world.from.y }, ...world.rings, { x: world.to.x, y: world.to.y }];
  // Garis rute tebal berhalo gelap: terbaca di downscale 768x480.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(4,10,20,0.85)'; ctx.lineWidth = 8;
  ctx.beginPath();
  routePts.forEach((pt, i) => { if (i === 0) ctx.moveTo(sx(pt.x), sy(pt.y)); else ctx.lineTo(sx(pt.x), sy(pt.y)); });
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#7dff9a';
  ctx.beginPath();
  routePts.slice(0, ringIdx + 1).forEach((pt, i) => { if (i === 0) ctx.moveTo(sx(pt.x), sy(pt.y)); else ctx.lineTo(sx(pt.x), sy(pt.y)); });
  ctx.lineTo(sx(plane.x), sy(plane.y)); ctx.stroke();
  ctx.strokeStyle = '#ffcf3f'; ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.moveTo(sx(plane.x), sy(plane.y));
  routePts.slice(ringIdx + 1).forEach((pt) => ctx.lineTo(sx(pt.x), sy(pt.y)));
  ctx.stroke(); ctx.setLineDash([]);
  // Marker zona drop di minimap.
  if (world.dropZone) {
    const zx = sx(world.dropZone.x), zy = sy(world.dropZone.y);
    ctx.strokeStyle = '#ff8c3b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(zx, zy, 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(zx - 5, zy - 5); ctx.lineTo(zx + 5, zy + 5); ctx.moveTo(zx + 5, zy - 5); ctx.lineTo(zx - 5, zy + 5); ctx.stroke();
  }
  for (const isl of state.islands) {
    const ix = sx(isl.x), iy = sy(isl.y);
    if (ix < mx + 4 || ix > mx + mw - 4 || iy < my + 28 || iy > my + mh - 4) continue;
    ctx.fillStyle = isl.id === world.to.id ? '#ffd23f' : isl.id === world.from.id ? '#8fd0ff' : '#5da05e';
    ctx.beginPath(); ctx.arc(ix, iy, isl.id === world.to.id ? 6 : 4, 0, 7); ctx.fill();
  }
  // Label pulau minimap.
  ctx.font = 'bold 16px sans-serif';
  const labelIsl = (isl, color) => {
    const name = isl.name.replace('Pulau ', '');
    const tw = ctx.measureText(name).width + 8;
    const lx = Math.max(mx + 4, Math.min(sx(isl.x) + 9, mx + mw - tw - 2)), ly = Math.max(my + 38, Math.min(sy(isl.y) + 5, my + mh - 6));
    ctx.fillStyle = 'rgba(8,20,36,0.88)';
    ctx.fillRect(lx - 3, ly - 14, tw, 19);
    ctx.fillStyle = color; ctx.fillText(name, lx, ly);
  };
  labelIsl(world.to, '#ffe28a');
  labelIsl(world.from, '#bfe8ff');
  world.rings.forEach((r, i) => {
    ctx.fillStyle = i < ringIdx ? '#7dff9a' : i === ringIdx ? '#ffcf3f' : 'rgba(255,207,63,0.45)';
    ctx.beginPath(); ctx.arc(sx(r.x), sy(r.y), i === ringIdx ? 7 : 4.5, 0, 7); ctx.fill();
    if (i === ringIdx) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(sx(r.x), sy(r.y), 11, 0, 7); ctx.stroke(); }
  });
  if (state.rivalPos) { ctx.fillStyle = '#ff7ab0'; ctx.beginPath(); ctx.arc(sx(state.rivalPos.x), sy(state.rivalPos.y), 5.5, 0, 7); ctx.fill(); }
  // Penanda pesawat; sudut layar = -heading (sumbu y terbalik).
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(sx(plane.x), sy(plane.y), 12, 0, 7); ctx.stroke();
  ctx.save(); ctx.translate(sx(plane.x), sy(plane.y)); ctx.rotate(-plane.heading);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// ---------- Layar judul + hanggar ----------
export function drawTitle(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fb2e8'); g.addColorStop(0.5, '#ffb27d'); g.addColorStop(1, '#2c6488');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(1080, 130, 46, 0, 7); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,14,30,0.55)'; ctx.beginPath(); ctx.roundRect(190, 34, 900, 150, 16); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 84px sans-serif';
  ctx.fillText('LANGIT FAJAR', W / 2, 116);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Dawn Courier of the Archipelago · 12 pesawat · 24 rute · medali verdict', W / 2, 158);
  // Mode.
  const modes = [['CAMPAIGN', '24 rute · 3 bab'], ['DAILY ROUTE', 'seed tanggal hari ini'], ['ENDLESS SKY', 'leg tanpa akhir, angin naik']];
  modes.forEach(([name, desc], i) => {
    const x = 70 + i * 400, y = 206;
    ctx.fillStyle = i === (state.modeIdx || 0) ? 'rgba(255,207,63,0.92)' : 'rgba(8,14,30,0.85)';
    ctx.beginPath(); ctx.roundRect(x, y, 360, 84, 12); ctx.fill();
    ctx.fillStyle = i === (state.modeIdx || 0) ? '#1a1206' : '#ffe28a'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(name, x + 180, y + 38);
    ctx.font = 'bold 19px sans-serif'; ctx.fillStyle = i === (state.modeIdx || 0) ? '#4a3208' : '#dbe9f5';
    ctx.fillText(desc, x + 180, y + 66);
  });
  // Peta kepulauan mini.
  ctx.fillStyle = 'rgba(8,20,36,0.85)'; ctx.beginPath(); ctx.roundRect(70, 312, 560, 240, 12); ctx.fill();
  ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 21px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('KEPULAUAN FAJAR — 10 PULAU', 90, 342);
  for (const isl of state.islands) {
    const x = 90 + (isl.x / 42000) * 520, y = 530 - ((isl.y + 10000) / 22000) * 170;
    ctx.fillStyle = '#5da05e'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#eaf4ff'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(isl.name.replace('Pulau ', ''), x + 10, y + 5);
  }
  // Hanggar 12 pesawat.
  ctx.fillStyle = 'rgba(8,14,30,0.88)'; ctx.beginPath(); ctx.roundRect(656, 312, 554, 240, 12); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 21px sans-serif';
  ctx.fillText('HANGGAR — 12 PESAWAT (Tab untuk ganti)', 676, 342);
  AIRCRAFT.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 676 + col * 280, y = 368 + row * 30;
    const sel = i === (state.aircraftIdx || 0);
    ctx.fillStyle = sel ? '#ffcf3f' : '#dbe9f5'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText((sel ? '▶ ' : '  ') + a.name, x, y);
    ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(a.cruiseKt + 'kt·' + a.cargo + 'kg', x + 172, y);
  });
  // Pesawat title di bawah panel peta.
  drawPlane(ctx, 292, 664, 128, 0.85, { body: '#ff9a3c', wing: '#e56b1f', nose: '#fff3c4' }, null);
  ctx.fillStyle = 'rgba(8,14,30,0.9)'; ctx.beginPath(); ctx.roundRect(560, 580, 650, 150, 12); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px sans-serif'; ctx.textAlign = 'left';
  const lines = ['Enter: terbang · W/S throttle · panah/mouse: steer', 'Shift boost · F flaps · C kamera · P pause · A Atlas', '1/2/3 mode · Tab pesawat · R rute berikutnya', 'Terrain warning + medali EMAS/PERAK/PERUNGGU di verdict'];
  lines.forEach((l, i) => ctx.fillText(l, 582, 616 + i * 30));
}
// ---------- Atlas Fajar ----------
export const ATLAS_SYSTEM_H = 140, ATLAS_SYSTEM_TITLE_FONT = 25;
function card(ctx, x, y, w, c, accent, h = 80) {
  ctx.fillStyle = 'rgba(10,18,36,0.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255,207,63,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  if (h >= 100) {
    // Kartu sistem besar: nama + angka kunci terbaca di 256×160.
    ctx.fillStyle = accent || '#8cf0ff'; ctx.fillRect(x, y + 10, 8, h - 20);
    ctx.fillStyle = '#ffe28a'; ctx.font = 'bold ' + ATLAS_SYSTEM_TITLE_FONT + 'px sans-serif';
    ctx.fillText(c.title, x + 20, y + 36);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText(c.line1, x + 20, y + 68);
    ctx.fillStyle = '#cfe4f7'; ctx.font = 'bold 19px sans-serif';
    ctx.fillText(c.line2, x + 20, y + 96);
    if (c.line3) { ctx.fillStyle = '#8fd0ff'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(c.line3, x + 20, y + 122); }
    return;
  }
  const compact = h <= 60;
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 15px sans-serif';
  ctx.fillText(c.title, x + 10, y + (compact ? 15 : 22));
  ctx.fillStyle = '#eaf4ff'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText(c.line1, x + 10, y + (compact ? 27 : 42));
  ctx.fillStyle = '#a9c6e2';
  ctx.fillText(c.line2, x + 10, y + (compact ? 38 : 59));
  if (c.line3 && !compact) { ctx.fillStyle = '#8fd0ff'; ctx.fillText(c.line3, x + 10, y + 75); }
}
// Slip kompak dua baris: nama + satu baris data (pesawat/landmark).
function slip(ctx, x, y, w, title, line, accent) {
  ctx.fillStyle = 'rgba(10,18,36,0.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, 34, 7); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(160,200,255,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 14.5px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(title, x + 9, y + 15);
  ctx.fillStyle = '#cfe4f7'; ctx.font = 'bold 12.5px sans-serif';
  ctx.fillText(line, x + 9, y + 29);
}
export function drawAtlas(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2c3a5e'); g.addColorStop(1, '#7a4460');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 52px sans-serif';
  ctx.fillText('ATLAS FAJAR', W / 2, 52);
  // Header besar: terbaca di baris bawah sheet 256×160.
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText('12 pesawat · 24 rute · 10 pulau', W / 2, 86);
  ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#bfe8ff';
  ctx.fillText('Mode: Campaign · Daily Route · Endless Sky — Space: lepas kargo · C: kamera cockpit · 12 goal penuh + 12 varian', W / 2, 108);
  const systems = systemCards();
  systems.forEach((c, i) => card(ctx, 24 + i * 312, 116, 300, c, '#8cf0ff', ATLAS_SYSTEM_H));
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('RUTE (24)', 24, 282);
  routeCards().forEach((c, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    card(ctx, 24 + col * 312, 290 + row * 48, 300, { title: c.title, line1: c.line1, line2: c.line2 }, c.line2.includes('varian') ? 'rgba(160,200,255,0.5)' : '#ffcf3f', 44);
  });
  // 12 slip pesawat.
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PESAWAT (12)', 24, 598);
  aircraftCards().forEach((c, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    slip(ctx, 24 + col * 312, 606 + row * 32, 300, c.title, c.line1.replace('Cruise ', '').replace(' · max ', '/') + ' · ' + c.line2.replace('Stall ', 'stall '), 'rgba(160,200,255,0.6)');
  });
  // 10 chip landmark.
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('LANDMARK (10)', 24, 721);
  landmarkCards().forEach((c, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    slip(ctx, 24 + col * 250, 724 + row * 30, 238, c.title, c.line1.replace('Pulau ', '') + ' · ' + c.line2.replace('Bukit ', 'bukit ').replace(' · runway ', ' · rwy '), 'rgba(255,207,63,0.55)');
  });
}
// ---------- Verdict ----------
// Baris tampil verdict: fuel+waktu digabung; jumlah = total persis.
export function verdictDisplayRows(verdict) {
  const rows = [];
  let fuelRow = null, timeRow = null;
  for (const row of verdict.rows) {
    if (row.label.startsWith('Fuel sisa')) fuelRow = row;
    else if (row.label.startsWith('Sisa waktu')) timeRow = row;
    else rows.push({ label: row.label, value: row.value, approach: row.label.startsWith('APPROACH') });
  }
  if (fuelRow && timeRow) {
    rows.push({
      label: 'Fuel + sisa waktu', value: fuelRow.value + timeRow.value,
      sub: 'fuel +' + fuelRow.value + ' · waktu +' + timeRow.value,
    });
  } else {
    if (fuelRow) rows.push({ label: fuelRow.label, value: fuelRow.value });
    if (timeRow) rows.push({ label: timeRow.label, value: timeRow.value });
  }
  // Urutan tampil: pengantaran, ring, goal, approach, fuel+waktu, penalti.
  const rank = (r) => r.label.startsWith('Pengantaran') ? 0 : r.label.startsWith('Ring') ? 1
    : r.approach || r.label.startsWith('Landing') ? 3 : r.label.startsWith('Fuel') ? 4
    : r.label.startsWith('Penalti') ? 5 : 2;
  return rows.sort((a, b) => rank(a) - rank(b));
}
function verdictPanel(ctx, x, y, w, title, verdict, accent) {
  ctx.fillStyle = 'rgba(8,14,30,0.94)'; ctx.beginPath(); ctx.roundRect(x, y, w, 604, 14); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent; ctx.font = 'bold 38px sans-serif';
  ctx.fillText(title, x + w / 2, y + 50);
  // Medali besar — atau, untuk crash, lingkaran abu bertanda ✕:
  // pesawat jatuh tidak menerima medali apa pun.
  const medal = verdict.medal;
  const noMedal = medal.name === '—';
  ctx.fillStyle = medal.name === 'EMAS' ? '#ffd23f' : medal.name === 'PERAK' ? '#dfe6ee' : medal.name === 'PERUNGGU' ? '#e09a5a' : '#3c4654';
  ctx.beginPath(); ctx.arc(x + w / 2, y + 112, 44, 0, 7); ctx.fill();
  if (noMedal) {
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + w / 2 - 17, y + 95); ctx.lineTo(x + w / 2 + 17, y + 129); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w / 2 + 17, y + 95); ctx.lineTo(x + w / 2 - 17, y + 129); ctx.stroke();
  } else {
    ctx.fillStyle = '#1a1206'; ctx.font = 'bold 24px sans-serif';
    ctx.fillText(medal.name.slice(0, 2), x + w / 2, y + 121);
  }
  ctx.fillStyle = noMedal ? '#ff8a7a' : '#ffffff'; ctx.font = 'bold 26px sans-serif';
  ctx.fillText(medal.label, x + w / 2, y + 182);
  ctx.font = 'bold 56px sans-serif'; ctx.fillStyle = '#ffe28a';
  ctx.fillText('SKOR ' + verdict.total, x + w / 2, y + 232);
  // Breakdown besar menjumlah (baris APPROACH disorot).
  ctx.textAlign = 'left'; let yy = y + 268;
  for (const row of verdictDisplayRows(verdict)) {
    if (row.approach) {
      ctx.fillStyle = 'rgba(140,240,255,0.16)';
      ctx.beginPath(); ctx.roundRect(x + 16, yy - 26, w - 32, 38, 8); ctx.fill();
      ctx.strokeStyle = '#8cf0ff'; ctx.lineWidth = 1.8; ctx.stroke();
    }
    ctx.fillStyle = row.approach ? '#bffcff' : '#dbe9f5'; ctx.font = 'bold ' + (row.approach ? 26 : 24) + 'px sans-serif';
    ctx.fillText(row.label, x + 26, yy);
    ctx.textAlign = 'right'; ctx.fillStyle = row.value < 0 ? '#ff8a7a' : '#a8ffc4';
    ctx.fillText((row.value > 0 ? '+' : '') + row.value, x + w - 26, yy);
    ctx.textAlign = 'left'; yy += 33;
    if (row.sub) {
      ctx.fillStyle = '#8fa9c4'; ctx.font = 'bold 15px sans-serif';
      ctx.fillText(row.sub, x + 26, yy - 17);
      yy += 12;
    }
  }
  ctx.strokeStyle = 'rgba(255,226,138,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 26, yy - 22); ctx.lineTo(x + w - 26, yy - 22); ctx.stroke();
  ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText('TOTAL', x + 26, yy + 8);
  ctx.textAlign = 'right'; ctx.fillText(String(verdict.total), x + w - 26, yy + 8); ctx.textAlign = 'left';
  if (verdict.special.length) {
    ctx.fillStyle = '#8cf0ff'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('★ ' + verdict.special.join(' · '), x + 26, yy + 40);
  }
  // Replay log ringkas: awal + touchdown + akhir.
  ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 17px sans-serif';
  ctx.fillText('REPLAY:', x + 26, yy + 64);
  ctx.fillStyle = '#cfe4f7'; ctx.font = 'bold 16px sans-serif';
  const rp = verdict.replay;
  const shown = rp.length <= 3 ? rp : [rp[0], rp[rp.length - 2], rp[rp.length - 1]];
  shown.forEach((l, i) => ctx.fillText('· ' + l, x + 26, yy + 84 + i * 19));
}
export function drawVerdict(ctx, good, bad) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a2c55'); g.addColorStop(1, '#1b2340');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 44px sans-serif';
  ctx.fillText('VERDICT PENDARATAN', W / 2, 62);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Breakdown menjumlah persis · medali dari ambang skor · log koheren dengan panel', W / 2, 94);
  verdictPanel(ctx, 36, 116, 584, 'MENDARAT MULUS', good.verdict, '#7dff9a');
  verdictPanel(ctx, 660, 116, 584, 'PESAWAT JATUH', bad.verdict, '#ff8a7a');
  ctx.textAlign = 'center'; ctx.fillStyle = '#dbe9f5'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Enter: rute berikutnya · A: Atlas · Esc: judul', W / 2, H - 26);
}
export { CHAPTERS, ROUTES };
