// Render pseudo-3D LANGIT FAJAR: langit dawn keemasan–merah muda, laut,
// pulau + runway, ring emas tebal berlabel, kolom termal spiral besar,
// front badai, rival ghost, dan pesawat chase-view banking besar.
import { clamp } from './random.js';
import { stormCellsAt } from './weather.js';

export const W = 1280, H = 800;
const FOCAL = 760;

export function project(plane, px, py, palt) {
  const dx = px - plane.x, dy = py - plane.y;
  const c = Math.cos(plane.heading), s = Math.sin(plane.heading);
  const fwd = dx * c + dy * s;
  const lat = -dx * s + dy * c;
  if (fwd < 40) return null;
  const scale = FOCAL / fwd;
  const horizon = 330 + plane.pitch * 260;
  return {
    x: W / 2 + lat * scale,
    y: horizon - (palt - plane.alt) * scale * 0.92,
    scale, fwd,
  };
}
function sky(ctx, night) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (night) { g.addColorStop(0, '#1b2340'); g.addColorStop(0.45, '#3a2c55'); g.addColorStop(0.62, '#7a4460'); g.addColorStop(1, '#2c3a5e'); }
  else { g.addColorStop(0, '#7fb2e8'); g.addColorStop(0.34, '#f7c8a0'); g.addColorStop(0.55, '#ffb27d'); g.addColorStop(0.62, '#ffd9a8'); g.addColorStop(1, '#3f7ea6'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Matahari fajar rendah + glow.
  const sunX = W * 0.72, sunY = night ? 120 : 300;
  const rg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  rg.addColorStop(0, night ? 'rgba(240,240,255,0.85)' : 'rgba(255,236,180,0.95)');
  rg.addColorStop(0.25, 'rgba(255,190,120,0.45)'); rg.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = rg; ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = night ? '#eef0ff' : '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 26 : 40, 0, 7); ctx.fill();
  // Awan fajar.
  ctx.fillStyle = night ? 'rgba(200,190,230,0.25)' : 'rgba(255,235,220,0.55)';
  for (const [cx, cy, cw] of [[220, 130, 300], [560, 90, 380], [1010, 170, 320], [380, 210, 240]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, cw / 2, 20, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 40, cy + 12, cw / 3, 14, 0, 0, 7); ctx.fill();
  }
}
function sea(ctx, plane) {
  const horizon = 330 + plane.pitch * 260;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#5d9ec4'); g.addColorStop(1, '#2c6488');
  ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = horizon + 26 + i * 52 + Math.sin(plane.time * 1.3 + i) * 3;
    ctx.beginPath(); ctx.moveTo(60 + (i % 3) * 90, y); ctx.lineTo(420 + (i % 3) * 90, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(760 + (i % 2) * 80, y + 14); ctx.lineTo(1180, y + 14); ctx.stroke();
  }
}
function plate(ctx, x, y, text, fg, bg, size = 20, align = 'left') {
  ctx.font = 'bold ' + size + 'px sans-serif';
  const w = ctx.measureText(text).width + 18;
  const bx = align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = bg || 'rgba(10,16,34,0.82)';
  ctx.beginPath(); ctx.roundRect(bx, y - size - 6, w, size + 14, 7); ctx.fill();
  ctx.fillStyle = fg || '#ffe9b0'; ctx.textAlign = 'left';
  ctx.fillText(text, bx + 9, y);
  return w;
}
function island(ctx, plane, isl, isTarget) {
  const p = project(plane, isl.x, isl.y, 0);
  if (!p || p.fwd > 26000) return;
  const rx = isl.r * p.scale, ry = rx * 0.30;
  if (rx < 14) return;
  const hillTop = project(plane, isl.x, isl.y, isl.hill);
  ctx.fillStyle = '#e8cf9a';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5da05e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - ry * 0.24, rx * 0.82, ry * 0.72, 0, 0, 7); ctx.fill();
  // Bukit.
  ctx.fillStyle = '#3f7d49';
  ctx.beginPath();
  ctx.moveTo(p.x - rx * 0.42, p.y - ry * 0.3);
  ctx.lineTo(p.x, hillTop ? hillTop.y : p.y - ry * 1.6);
  ctx.lineTo(p.x + rx * 0.42, p.y - ry * 0.3);
  ctx.closePath(); ctx.fill();
  // Runway: strip abu terang dengan garis tengah.
  const rw = isl.runway;
  const a = project(plane, rw.x - Math.cos(rw.heading) * 700, rw.y - Math.sin(rw.heading) * 700, 2);
  const b = project(plane, rw.x + Math.cos(rw.heading) * 700, rw.y + Math.sin(rw.heading) * 700, 2);
  if (a && b) {
    ctx.strokeStyle = '#3c4450'; ctx.lineWidth = Math.max(6, 64 * p.scale); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#f5f7fa'; ctx.lineWidth = Math.max(1.5, 5 * p.scale); ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  }
  // Suar mercusuar pulau tujuan: kerucut cahaya berputar menandai runway.
  if (isTarget && rx > 40) {
    const bx = p.x, by = hillTop ? hillTop.y : p.y - ry * 1.6;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(bx, by, Math.max(3, 7 * p.scale), 0, 7); ctx.fill();
    const sweep = Math.sin(plane.time * 1.8) * 0.7;
    ctx.fillStyle = 'rgba(255,243,196,0.30)';
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(sweep - 0.5) * rx * 1.5, by + Math.sin(sweep - 0.5) * rx * 0.5);
    ctx.lineTo(bx + Math.cos(sweep + 0.5) * rx * 1.5, by + Math.sin(sweep + 0.5) * rx * 0.5);
    ctx.closePath(); ctx.fill();
  }
  // Label pulau: plate di BAWAH pulau, bebas dari jalur rival (cacat 3)
  // dan tidak masuk zona minimap kanan-bawah.
  if (rx > 60) {
    const label = isl.name + (isTarget ? ' · RUNWAY' : '');
    // Pulau tujuan: label kanan-bawah pulau (bebas sayap pesawat & minimap);
    // pulau lain: tengah-bawah.
    const lx = isTarget ? Math.max(150, Math.min(p.x + rx + 16, W - 290)) : Math.max(150, Math.min(p.x, W - 300));
    plate(ctx, lx, p.y + ry + 34, label, isTarget ? '#ffe28a' : '#eaf4ff', 'rgba(10,16,34,0.85)', 21, isTarget ? 'left' : 'center');
  }
}
function ringDraw(ctx, plane, ring, idx, total, isNext) {
  const p = project(plane, ring.x, ring.y, ring.alt);
  if (!p) return;
  const rx = Math.max(16, ring.r * p.scale), ry = rx * 0.78;
  // Ring tebal + glow (cacat 4: bukan coretan).
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.9)'; ctx.shadowBlur = isNext ? 26 : 8;
  ctx.strokeStyle = isNext ? '#ffcf3f' : 'rgba(255,207,63,0.55)';
  ctx.lineWidth = isNext ? 15 : 7;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = isNext ? '#fff3b0' : 'rgba(255,243,176,0.5)';
  ctx.lineWidth = isNext ? 4 : 2;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx - 6, ry - 5, 0, 0, 7); ctx.stroke();
  ctx.restore();
  if (isNext) {
    // Label RING di kanan ring + leader line: tidak menimpa pesawat (cacat 1),
    // tidak masuk zona HUD/banner atas.
    const lx = Math.min(p.x + rx + 26, W - 190), ly = p.y + 8;
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx - 6, ly - 8); ctx.lineTo(p.x + rx * 0.8, p.y); ctx.stroke();
    plate(ctx, lx, ly, 'RING ' + (idx + 1) + '/' + total, '#1a1206', '#ffcf3f', 26);
  } else {
    // Nomor kecil di ring antrean.
    plate(ctx, p.x, p.y - ry - 6, String(idx + 1), '#ffe9b0', 'rgba(10,16,34,0.7)', 17, 'center');
  }
}
function thermalDraw(ctx, plane, th, t, labelDy = 0, showLabel = true) {
  const base = project(plane, th.x, th.y, 0);
  const top = project(plane, th.x, th.y, 900);
  if (!base || !top || base.fwd > 14000) return;
  const wTop = Math.max(10, th.r * top.scale), wBase = Math.max(14, th.r * base.scale);
  // Kolom spiral BESAR kontras (cacat 5).
  ctx.strokeStyle = 'rgba(140,240,255,0.95)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  const turns = 3.2, steps = 42;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = f * turns * Math.PI * 2 + t * 1.6;
    const w = wBase + (wTop - wBase) * f;
    const x = base.x + Math.cos(ang) * w * 0.62;
    const y = base.y + (top.y - base.y) * f + Math.sin(ang) * 7;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = f * turns * Math.PI * 2 + t * 1.6 + 2.1;
    const w = wBase + (wTop - wBase) * f;
    const x = base.x + Math.cos(ang) * w * 0.62;
    const y = base.y + (top.y - base.y) * f + Math.sin(ang) * 7;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Panah naik + label plate.
  ctx.fillStyle = '#8cf0ff';
  const ay = (base.y + top.y) / 2;
  ctx.beginPath(); ctx.moveTo(base.x, ay - 26); ctx.lineTo(base.x - 15, ay + 4); ctx.lineTo(base.x + 15, ay + 4); ctx.closePath(); ctx.fill();
  if (showLabel) plate(ctx, base.x, Math.max(200, top.y - 16) + labelDy, 'TERMAL +' + th.lift.toFixed(1), '#06222b', '#8cf0ff', 22, 'center');
}
function stormDraw(ctx, plane, front, t) {
  if (!front) return;
  for (const c of stormCellsAt(front, t)) {
    const p = project(plane, c.x, c.y, 420);
    if (!p || p.fwd > 20000) continue;
    const rx = c.r * p.scale, ry = rx * 0.52;
    const g = ctx.createRadialGradient(p.x, p.y, rx * 0.1, p.x, p.y, rx);
    g.addColorStop(0, 'rgba(38,44,66,0.92)'); g.addColorStop(0.75, 'rgba(52,60,88,0.78)'); g.addColorStop(1, 'rgba(60,70,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,140,0.85)'; ctx.lineWidth = 3;
    const lx = p.x + Math.sin(t * 9 + c.x) * rx * 0.2;
    ctx.beginPath(); ctx.moveTo(lx, p.y); ctx.lineTo(lx - 8, p.y + ry * 0.5); ctx.lineTo(lx + 4, p.y + ry * 0.55); ctx.lineTo(lx - 6, p.y + ry); ctx.stroke();
    if (rx > 70) plate(ctx, p.x, p.y - ry - 8, 'FRONT BADAI', '#ffd9d9', 'rgba(40,14,20,0.85)', 20, 'center');
  }
}
export function drawPlane(ctx, x, y, size, roll, colors, label) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(roll);
  const s = size / 100;
  ctx.scale(s, s);
  // Bayangan lembut.
  ctx.fillStyle = 'rgba(10,20,40,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 34, 96, 12, 0, 0, 7); ctx.fill();
  // Sayap.
  ctx.fillStyle = colors.wing;
  ctx.beginPath(); ctx.moveTo(-118, 6); ctx.lineTo(-30, -8); ctx.lineTo(30, -8); ctx.lineTo(118, 6); ctx.lineTo(96, 20); ctx.lineTo(-96, 20); ctx.closePath(); ctx.fill();
  // Badan.
  ctx.fillStyle = colors.body;
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 62, 0, 0, 7); ctx.fill();
  // Hidung + kokpit.
  ctx.fillStyle = colors.nose;
  ctx.beginPath(); ctx.ellipse(0, -52, 17, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath(); ctx.ellipse(0, -30, 13, 18, 0, 0, 7); ctx.fill();
  // Ekor.
  ctx.fillStyle = colors.wing;
  ctx.beginPath(); ctx.moveTo(-34, 58); ctx.lineTo(0, 40); ctx.lineTo(34, 58); ctx.lineTo(26, 68); ctx.lineTo(-26, 68); ctx.closePath(); ctx.fill();
  // Propeller blur.
  ctx.strokeStyle = 'rgba(240,245,255,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -66, 26, 5, 0, 0, 7); ctx.stroke();
  ctx.restore();
  if (label) plate(ctx, x, y - size * 0.72, label, '#ffe0f0', 'rgba(60,10,40,0.85)', 20, 'center');
}
function cockpit(ctx, plane) {
  ctx.fillStyle = '#232a36'; ctx.fillRect(0, H - 210, W, 210);
  ctx.fillStyle = '#313b4a'; ctx.beginPath(); ctx.roundRect(120, H - 196, W - 240, 178, 18); ctx.fill();
  const gauges = [
    ['ALT', Math.round(plane.alt) + ' m'], ['SPEED', Math.round(plane.speed / 0.514) + ' kt'],
    ['FUEL', Math.round(plane.fuel) + '%'], ['HDG', String(Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0') + '°'],
  ];
  gauges.forEach(([label, val], i) => {
    const x = 210 + i * 250, y = H - 150;
    ctx.fillStyle = '#10151f'; ctx.beginPath(); ctx.arc(x, y, 58, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 58, 0, 7); ctx.stroke();
    ctx.fillStyle = '#9fb6cc'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y - 18);
    ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 26px sans-serif'; ctx.fillText(val, x, y + 16);
  });
  const lamps = [['STALL', plane.stalled, '#ff5544'], ['FLAPS', plane.flaps, '#7dff9a'], ['BOOST', plane.boost, '#ffd23f'], ['GEAR', !plane.airborne, '#8fd0ff']];
  lamps.forEach(([label, on, color], i) => {
    const x = 240 + i * 220, y = H - 44;
    ctx.fillStyle = on ? color : '#3a4452'; ctx.beginPath(); ctx.arc(x - 52, y - 6, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#dbe9f5'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x - 34, y);
  });
}
export function drawScene(ctx, state) {
  const { plane, world, ringIdx, t } = state;
  sky(ctx, world.route.night);
  sea(ctx, plane);
  // Urutkan pulau jauh->dekat.
  const islands = [...state.islands].sort((a, b) => Math.hypot(b.x - plane.x, b.y - plane.y) - Math.hypot(a.x - plane.x, a.y - plane.y));
  for (const isl of islands) island(ctx, plane, isl, isl.id === world.to.id);
  // Label hanya untuk 2 termal terdekat agar tidak bertumpuk di frame.
  const thSorted = [...world.thermals].sort((a, b) => Math.hypot(a.x - plane.x, a.y - plane.y) - Math.hypot(b.x - plane.x, b.y - plane.y));
  thSorted.forEach((th, i) => thermalDraw(ctx, plane, th, t, (i % 2) * 34, i < 2));
  stormDraw(ctx, plane, world.front, t);
  // Ring antrean dulu, ring berikutnya terakhir.
  world.rings.forEach((ring, i) => { if (i > ringIdx) ringDraw(ctx, plane, ring, i, world.rings.length, false); });
  if (ringIdx < world.rings.length) ringDraw(ctx, plane, world.rings[ringIdx], ringIdx, world.rings.length, true);
  // Rival ghost.
  if (state.rivalPos) {
    const rp = project(plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
    if (rp && rp.fwd < 9000) drawPlane(ctx, rp.x, rp.y, clamp(15000 * rp.scale, 50, 165), -0.35, { body: '#ff7ab0', wing: '#d64f8e', nose: '#ffe0f0' }, 'RIVAL ' + (world.rival ? world.rival.name : ''));
  }
  // Pesawat pemain: besar, banking, tengah-bawah.
  if (state.camera === 'cockpit') cockpit(ctx, plane);
  else {
    const shake = plane.shake > 0 ? Math.sin(t * 40) * 3 * plane.shake : 0;
    drawPlane(ctx, W / 2 + shake, 528, 332, plane.roll * 0.85, { body: '#ff9a3c', wing: '#e56b1f', nose: '#fff3c4' }, null);
  }
}
export { plate };
