// Render chase-view LANGIT FAJAR: langit fajar, laut perspektif, pulau
// + runway trapesium, ring torus, termal, badai, rival, kargo parasut.
import { clamp } from './random.js';
import { stormCellsAt } from './weather.js';

export const W = 1280, H = 800;
const FOCAL = 760;
// Horizon ±30% dari atas frame.
export function horizonY(plane) { return 262 + plane.pitch * 260; }
export const TARGET_SCALE = 1.75;

export function project(plane, px, py, palt) {
  const dx = px - plane.x, dy = py - plane.y;
  const c = Math.cos(plane.heading), s = Math.sin(plane.heading);
  const fwd = dx * c + dy * s;
  const lat = -dx * s + dy * c;
  if (fwd < 40) return null;
  const scale = FOCAL / fwd;
  const horizon = horizonY(plane);
  return {
    x: W / 2 + lat * scale,
    y: horizon - (palt - plane.alt) * scale * 0.92,
    scale, fwd,
  };
}
// Matahari kiri-atas; tidak boleh di dalam ring aktif.
export const SUN = { x: 270, y: 232, r: 30 };
function sky(ctx, night) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (night) { g.addColorStop(0, '#1b2340'); g.addColorStop(0.45, '#3a2c55'); g.addColorStop(0.62, '#7a4460'); g.addColorStop(1, '#2c3a5e'); }
  else { g.addColorStop(0, '#7fb2e8'); g.addColorStop(0.34, '#f7c8a0'); g.addColorStop(0.55, '#ffb27d'); g.addColorStop(0.62, '#ffd9a8'); g.addColorStop(1, '#3f7ea6'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sunX = SUN.x, sunY = night ? 120 : SUN.y;
  const rg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  rg.addColorStop(0, night ? 'rgba(240,240,255,0.85)' : 'rgba(255,236,180,0.95)');
  rg.addColorStop(0.25, 'rgba(255,190,120,0.45)'); rg.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = rg; ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = night ? '#eef0ff' : '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 26 : SUN.r, 0, 7); ctx.fill();
  ctx.fillStyle = night ? 'rgba(200,190,230,0.25)' : 'rgba(255,235,220,0.55)';
  for (const [cx, cy, cw] of [[220, 130, 300], [560, 90, 380], [1010, 170, 320], [380, 210, 240]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, cw / 2, 20, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 40, cy + 12, cw / 3, 14, 0, 0, 7); ctx.fill();
  }
}
function sea(ctx, plane) {
  const horizon = horizonY(plane);
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#7db3d4'); g.addColorStop(0.25, '#4d8ab5'); g.addColorStop(1, '#245a7d');
  ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
  for (let i = 0; i < 9; i++) {
    const f0 = Math.pow(i / 9, 1.7), f1 = Math.pow((i + 1) / 9, 1.7);
    ctx.fillStyle = i % 2 ? 'rgba(255,230,190,0.05)' : 'rgba(10,40,70,0.06)';
    ctx.fillRect(0, horizon + f0 * (H - horizon), W, (f1 - f0) * (H - horizon));
  }
  // Whitecap konvergen ke horizon, membesar ke bawah frame.
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const frac = seed - Math.floor(seed);
    const depth = Math.pow(((i * 0.618) % 1), 1.35);
    const y = horizon + 8 + depth * (H - horizon - 30);
    const spread = 60 + depth * 560;
    const x = W / 2 + (frac - 0.5) * 2 * spread + Math.sin(plane.time * 1.2 + i) * 4;
    const len = 14 + depth * 90;
    ctx.strokeStyle = 'rgba(255,240,210,' + (0.18 + depth * 0.4).toFixed(2) + ')';
    ctx.lineWidth = 1.2 + depth * 2.6;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  const sg = ctx.createLinearGradient(0, horizon, 0, H);
  sg.addColorStop(0, 'rgba(255,220,150,0.16)'); sg.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(SUN.x - 16, horizon); ctx.lineTo(SUN.x + 16, horizon);
  ctx.lineTo(SUN.x + 74, H); ctx.lineTo(SUN.x - 74, H);
  ctx.closePath(); ctx.fill();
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
// Ujung runway di layar: ±700 m, tujuan ±0.95 radius.
function runwayScreen(plane, isl, isTarget, p, rx) {
  const rw = isl.runway;
  const half = isTarget ? isl.r * 0.95 : 700;
  let a = project(plane, rw.x - Math.cos(rw.heading) * half, rw.y - Math.sin(rw.heading) * half, 2);
  let b = project(plane, rw.x + Math.cos(rw.heading) * half, rw.y + Math.sin(rw.heading) * half, 2);
  if (!a || !b) return null;
  const aScale = a.scale, bScale = b.scale, aFwd = a.fwd, bFwd = b.fwd;
  let len = Math.hypot(b.x - a.x, b.y - a.y);
  // Panjang minimum strip tujuan dibatasi 240px layar.
  const minLen = Math.min(rx * 1.35, 240);
  if (isTarget && len < minLen) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ux = len > 1 ? (b.x - a.x) / len : 1, uy = len > 1 ? (b.y - a.y) / len : 0;
    const hl = minLen / 2;
    a = { x: mx - ux * hl, y: my - uy * hl };
    b = { x: mx + ux * hl, y: my + uy * hl };
    len = minLen;
  }
  return { a, b, len, aScale, bScale, aFwd, bFwd };
}
// Trapesium runway: lebar ujung ∝ skala proyeksi (dekat > jauh).
export function runwayTrapOf(plane, isl, isTarget, p, rx) {
  const rs = runwayScreen(plane, isl, isTarget, p, rx);
  if (!rs) return null;
  const { a, b } = rs;
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  // Lebar ∝ scale^1.3 (perspektif dipertegas); dekat>jauh dari fwd asli.
  const wa = clamp(340 * Math.pow(rs.aScale, 1.3), 7, 64), wb = clamp(340 * Math.pow(rs.bScale, 1.3), 7, 64);
  const nearIsA = rs.aFwd <= rs.bFwd;
  return {
    a, b, nx, ny, wa, wb, len: rs.len,
    nearW: (nearIsA ? wa : wb) * 2, farW: (nearIsA ? wb : wa) * 2,
    near: nearIsA ? a : b, far: nearIsA ? b : a,
    box: [Math.min(a.x, b.x) - 18, Math.min(a.y, b.y) - 40, Math.max(a.x, b.x) + 18, Math.max(a.y, b.y) + 40],
  };
}
// PAPI: 2 putih 2 merah di samping threshold dekat.
function drawPapiLights(ctx, trap) {
  const { near, nx, ny } = trap;
  const nearW = trap.nearW / 2;
  const bx = near.x + nx * (nearW + 20), by = near.y + ny * (nearW + 20);
  const colors = ['#ffffff', '#ffffff', '#ff3b30', '#ff3b30'];
  colors.forEach((c, i) => {
    const x = bx + nx * i * 13, y = by + ny * i * 13;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 11);
    g.addColorStop(0, c === '#ffffff' ? 'rgba(255,255,255,0.95)' : 'rgba(255,80,70,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,34,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
}
function island(ctx, plane, isl, isTarget) {
  const p = project(plane, isl.x, isl.y, 0);
  if (!p || p.fwd > 26000) return null;
  // Pulau tujuan 1.75x skala mentah (massa terrain chase-view).
  const rx = isl.r * p.scale * (isTarget ? TARGET_SCALE : 1), ry = rx * 0.30;
  if (rx < 14) return null;
  if (p.x + rx < -10 || p.x - rx > W + 10) return null;
  const hillTop = project(plane, isl.x, isl.y, isl.hill);
  // Puncak bukit dipertegas, dibatasi di bawah HUD (y>=150).
  const rawPeak = Math.min(hillTop ? hillTop.y : p.y - ry * 1.6, p.y - Math.max(66, ry * 2.1));
  const peakY = Math.min(Math.max(rawPeak, 150), p.y - Math.max(40, ry * 1.25));
  ctx.fillStyle = '#e8cf9a';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5da05e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - ry * 0.24, rx * 0.82, ry * 0.72, 0, 0, 7); ctx.fill();
  // Bukit 3 punggung membulat berlapis.
  const baseY = p.y - ry * 0.22, hh = baseY - peakY;
  const ridge = (halfW, topY, color, hump) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(p.x - halfW, baseY);
    ctx.bezierCurveTo(p.x - halfW * 0.72, topY + hh * 0.30, p.x - halfW * 0.44, topY + hh * 0.04, p.x - halfW * 0.16, topY + hh * hump);
    ctx.bezierCurveTo(p.x + halfW * 0.10, topY - hh * 0.02, p.x + halfW * 0.30, topY + hh * 0.08, p.x + halfW * 0.52, topY + hh * 0.30);
    ctx.bezierCurveTo(p.x + halfW * 0.76, topY + hh * 0.52, p.x + halfW * 0.92, baseY - hh * 0.10, p.x + halfW, baseY);
    ctx.closePath(); ctx.fill();
  };
  ridge(rx * 0.62, peakY, '#6cab5f', 0.10);
  ridge(rx * 0.50, peakY + hh * 0.14, '#4c8a52', 0.16);
  ridge(rx * 0.36, peakY + hh * 0.30, '#356b3e', 0.22);
  ctx.fillStyle = 'rgba(18,52,26,0.35)';
  ctx.beginPath();
  ctx.moveTo(p.x + rx * 0.06, peakY + hh * 0.20);
  ctx.bezierCurveTo(p.x + rx * 0.30, peakY + hh * 0.30, p.x + rx * 0.44, baseY - hh * 0.16, p.x + rx * 0.50, baseY);
  ctx.lineTo(p.x + rx * 0.10, baseY);
  ctx.bezierCurveTo(p.x + rx * 0.08, peakY + hh * 0.55, p.x + rx * 0.05, peakY + hh * 0.38, p.x + rx * 0.06, peakY + hh * 0.20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(220,255,210,0.55)'; ctx.lineWidth = Math.max(1.6, 3.2 * p.scale);
  for (const f of [0.38, 0.62]) {
    const cy = peakY + hh * f, cw = rx * (0.14 + f * 0.30);
    ctx.beginPath(); ctx.moveTo(p.x - cw, cy + 6); ctx.quadraticCurveTo(p.x - cw * 0.3, cy - 8, p.x + cw * 0.4, cy - 4); ctx.quadraticCurveTo(p.x + cw * 0.8, cy, p.x + cw, cy + 6); ctx.stroke();
  }
  ctx.fillStyle = '#8fd07a';
  ctx.beginPath(); ctx.ellipse(p.x - rx * 0.04, peakY + 5, Math.max(6, rx * 0.10), Math.max(3, ry * 0.14), 0, 0, 7); ctx.fill();
  const rs = runwayScreen(plane, isl, isTarget, p, rx);
  const a = rs ? rs.a : null, b = rs ? rs.b : null;
  if (a && b && isTarget) {
    // Runway trapesium: tepi dekat > jauh, threshold, PAPI, lampu tepi.
    const trap = runwayTrapOf(plane, isl, true, p, rx);
    const { nx, ny, wa, wb } = trap;
    ctx.fillStyle = '#232a33';
    ctx.beginPath();
    ctx.moveTo(a.x - nx * (wa + 5), a.y - ny * (wa + 5));
    ctx.lineTo(b.x - nx * (wb + 5), b.y - ny * (wb + 5));
    ctx.lineTo(b.x + nx * (wb + 5), b.y + ny * (wb + 5));
    ctx.lineTo(a.x + nx * (wa + 5), a.y + ny * (wa + 5));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d4652';
    ctx.beginPath();
    ctx.moveTo(a.x - nx * wa, a.y - ny * wa);
    ctx.lineTo(b.x - nx * wb, b.y - ny * wb);
    ctx.lineTo(b.x + nx * wb, b.y + ny * wb);
    ctx.lineTo(a.x + nx * wa, a.y + ny * wa);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f5f7fa'; ctx.lineWidth = Math.max(2.2, 6 * p.scale); ctx.setLineDash([14, 11]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    for (const [e, hw] of [[trap.near, (trap.near === a ? wa : wb)], [trap.far, (trap.far === a ? wa : wb)]]) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, hw * 0.22);
      ctx.beginPath(); ctx.moveTo(e.x - nx * hw * 0.92, e.y - ny * hw * 0.92); ctx.lineTo(e.x + nx * hw * 0.92, e.y + ny * hw * 0.92); ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i <= 5; i++) {
      const f = i / 5, ex = a.x + (b.x - a.x) * f, ey = a.y + (b.y - a.y) * f;
      const hw = wa + (wb - wa) * f + 3;
      ctx.beginPath(); ctx.arc(ex - nx * hw, ey - ny * hw, 3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + nx * hw, ey + ny * hw, 3, 0, 7); ctx.fill();
    }
    for (const e of [a, b]) {
      const g = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, 17);
      g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, 17, 0, 7); ctx.fill();
    }
    drawPapiLights(ctx, trap);
    // Lampu approach menuju pesawat.
    const adx = trap.near.x - trap.far.x, ady = trap.near.y - trap.far.y;
    const alen = Math.hypot(adx, ady) || 1;
    ctx.fillStyle = '#ffffff';
    for (let i = 1; i <= 3; i++) {
      const ax = trap.near.x + (adx / alen) * i * 16, ay = trap.near.y + (ady / alen) * i * 16;
      const g = ctx.createRadialGradient(ax, ay, 1, ax, ay, 9);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ax, ay, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ax, ay, 3.4, 0, 7); ctx.fill();
    }
  } else if (a && b) {
    ctx.strokeStyle = '#2f3742'; ctx.lineWidth = Math.max(16, 110 * p.scale); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#57636f'; ctx.lineWidth = Math.max(12, 84 * p.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#f5f7fa'; ctx.lineWidth = Math.max(2.4, 7 * p.scale); ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, 9 * p.scale);
    for (const e of [a, b]) {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len, hw = Math.max(7, 46 * p.scale);
      ctx.beginPath(); ctx.moveTo(e.x - nx * hw, e.y - ny * hw); ctx.lineTo(e.x + nx * hw, e.y + ny * hw); ctx.stroke();
    }
  }
  if (isTarget && rx > 40) {
    const bx = p.x, by = peakY;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(bx, by, Math.max(3, 7 * p.scale), 0, 7); ctx.fill();
    const sweep = Math.sin(plane.time * 1.8) * 0.7;
    ctx.fillStyle = 'rgba(255,243,196,0.30)';
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(sweep - 0.5) * rx * 1.5, by + Math.sin(sweep - 0.5) * rx * 0.5);
    ctx.lineTo(bx + Math.cos(sweep + 0.5) * rx * 1.5, by + Math.sin(sweep + 0.5) * rx * 0.5);
    ctx.closePath(); ctx.fill();
  }
  // Label digambar drawScene pada pass terakhir.
  const mid = (a && b) ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : p;
  return { isl, isTarget, p, rx, ry, mid, peakY };
}
function islandLabelBox(info, lx, ly) {
  const label = info.isl.name + (info.isTarget ? ' · RUNWAY' : '');
  const w = label.length * 12.4 + 18;
  return [lx - w / 2, ly - 27, lx + w / 2, ly + 8];
}
const boxHit = (a, b) => a && b && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const MINIMAP_BOX = [W - 238, H - 322, W - 28, H - 112];
const PLAYER_BOX_FALLBACK = [420, 350, 860, 692];
// Slot label tujuan pertama yang bebas kotak hindar.
function targetLabelPos(info, avoidBoxes) {
  const cx = Math.max(150, Math.min(info.mid.x, W - 430));
  const belowY = Math.min(Math.max(info.mid.y + info.ry + 36, info.p.y + info.ry + 30), H - 150);
  const aboveY = (info.peakY || info.p.y - info.ry * 2) - 22;
  const slots = [
    [cx, belowY], [cx, aboveY],
    [cx - 180, belowY], [cx + 180, belowY],
    [cx - 180, aboveY], [cx + 180, aboveY],
    [cx - 300, belowY], [cx + 300, belowY],
    [cx - 300, aboveY], [cx + 300, aboveY],
    [cx, belowY + 44], [cx, aboveY - 40],
  ];
  for (const [sx, sy] of slots) {
    const lx = Math.max(150, Math.min(sx, W - 150));
    const ly = Math.max(214, Math.min(sy, H - 150));
    const box = islandLabelBox(info, lx, ly);
    if (box[0] < 14 || box[2] > W - 14 || box[1] < 184 || box[3] > H - 116) continue;
    if (avoidBoxes.some((b) => boxHit(box, b))) continue;
    return { lx, ly, box };
  }
  const lx = cx, ly = Math.max(214, Math.min(belowY, H - 150));
  return { lx, ly, box: islandLabelBox(info, lx, ly) };
}
// Pass label pulau (tujuan selalu berlabel utuh).
function drawIslandLabels(ctx, infos, playerBox, ringBox, rivalBox) {
  const avoidStatic = [MINIMAP_BOX, [978, 122, 1256, 226], [28, H - 108, W - 28, H - 24], [340, 122, 940, 180]];
  const target = infos.find((i) => i.isTarget);
  let targetBox = null;
  if (target && target.rx > 60 && target.p.x > 40 && target.p.x < W - 40) {
    const { lx, ly, box } = targetLabelPos(target, [playerBox, ringBox, rivalBox, ...avoidStatic].filter(Boolean));
    targetBox = box;
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, ly + (ly < target.mid.y ? 9 : -26)); ctx.lineTo(target.mid.x, target.mid.y + 6); ctx.stroke();
    plate(ctx, lx, ly, target.isl.name + ' · RUNWAY', '#ffe28a', 'rgba(10,16,34,0.88)', 21, 'center');
  }
  for (const info of infos) {
    if (info.isTarget || info.rx < 70) continue;
    // Pulau terlihat substansial di frame.
    if (info.p.x - info.rx < -30 || info.p.x + info.rx > W + 30) continue;
    if (info.p.x < 60 || info.p.x > W - 60) continue;
    const lx = Math.max(120, Math.min(info.mid.x, W - 380));
    const ly = Math.min(Math.max(info.mid.y + info.ry + 34, info.p.y + info.ry + 28), H - 150);
    const box = islandLabelBox(info, lx, ly);
    if (box[0] < 14 || box[2] > W - 14 || box[1] < 196 || box[3] > H - 116) continue;
    if (boxHit(box, targetBox)) continue;
    if (avoidStatic.some((b) => boxHit(box, b))) continue;
    // Tertutup pulau lain yang lebih besar (elipsnya menimpa plate)?
    const covered = infos.some((o) => o !== info && o.rx > info.rx &&
      boxHit(box, [o.p.x - o.rx, o.peakY - 4, o.p.x + o.rx, o.p.y + o.ry]));
    if (covered) continue;
    ctx.strokeStyle = 'rgba(234,244,255,0.8)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(lx, ly - 26); ctx.lineTo(info.mid.x, info.mid.y + 6); ctx.stroke();
    plate(ctx, lx, ly, info.isl.name, '#eaf4ff', 'rgba(10,16,34,0.88)', 21, 'center');
  }
  return targetBox;
}
// Slot badge antrean bebas kotak hindar.
function queueBadgeSlot(p, rx, ry, avoidBoxes) {
  const w = 196, h = 38;
  const slots = [
    [p.x, p.y - ry - 14], [p.x + rx + 96, p.y - ry - 14], [p.x - rx - 96, p.y - ry - 14],
    [p.x + rx + 104, p.y + 8], [p.x - rx - 104, p.y + 8], [p.x, p.y + ry + 30],
    [p.x + rx + 120, p.y - ry - 52], [p.x - rx - 120, p.y - ry - 52],
    [p.x + rx + 140, p.y + ry + 26], [p.x - rx - 140, p.y + ry + 26],
    [p.x, p.y - ry - 58], [p.x + rx + 180, p.y - 20], [p.x - rx - 180, p.y - 20],
    [p.x + rx + 200, p.y + ry + 44], [p.x - rx - 200, p.y + ry + 44],
  ];
  for (const [cx, cy] of slots) {
    const box = [cx - w / 2, cy - 28, cx + w / 2, cy + 10];
    if (box[0] < 16 || box[2] > W - 16 || box[1] < 186 || box[3] > H - 116) continue;
    if (avoidBoxes.some((b) => boxHit(box, b))) continue;
    return { cx, cy, box };
  }
  const cx = Math.max(110, Math.min(p.x, W - 110)), cy = Math.max(224, p.y - ry - 14);
  return { cx, cy, box: [cx - w / 2, cy - 28, cx + w / 2, cy + 10] };
}
// Slot chip ring bebas duel + kotak hindar.
export function ringChipBox(rp, rx, ry, labelW, avoidBoxes = []) {
  const duel = [978, 122, 1256, 226];
  const slots = [
    [rp.x + rx + 24, rp.y + 8],
    [rp.x + rx + 14, rp.y + ry + 34],
    [rp.x - rx - 24 - labelW, rp.y + 8],
    [rp.x - rx - 14 - labelW, rp.y + ry + 34],
    [rp.x - labelW / 2, rp.y + ry + 40],
  ];
  for (const [lx, ly] of slots) {
    const box = [lx, ly - 32, lx + labelW, ly + 14];
    if (box[0] < 14 || box[2] > W - 14 || box[1] < 186 || box[3] > H - 116) continue;
    if (boxHit(box, duel)) continue;
    if (avoidBoxes.some((b) => boxHit(box, b))) continue;
    return { lx, ly, box };
  }
  const lx = Math.max(14, Math.min(rp.x + rx + 14, W - 14 - labelW)), ly = rp.y + ry + 34;
  return { lx, ly, box: [lx, ly - 32, lx + labelW, ly + 14] };
}
function ringDraw(ctx, plane, ring, idx, total, isNext, isQueueNext = false, avoidBoxes = [], dist = null) {
  const p = project(plane, ring.x, ring.y, ring.alt);
  if (!p) return null;
  const rx = Math.max(16, ring.r * p.scale), ry = rx * 0.78;
  // Ring torus: badan emas + highlight dalam + bayangan bawah.
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,60,0.9)'; ctx.shadowBlur = isNext ? 30 : 8;
  ctx.strokeStyle = isNext ? '#e8a81c' : 'rgba(232,168,28,0.55)';
  ctx.lineWidth = isNext ? 19 : 7;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = isNext ? '#ffcf3f' : 'rgba(255,207,63,0.5)';
  ctx.lineWidth = isNext ? 11 : 4;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx - 3, ry - 3, 0, 0, 7); ctx.stroke();
  if (isNext) {
    ctx.strokeStyle = '#fff8d6'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx - 7, ry - 6, 0, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,90,10,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx - 7, ry - 6, 0, Math.PI * 0.15, Math.PI * 0.8); ctx.stroke();
  }
  ctx.restore();
  let badgeBox = null;
  if (isNext) {
    // Chip jarak ring dari state asli.
    const label = 'RING ' + (idx + 1) + '/' + total + (dist != null ? ' · ' + Math.round(dist) + ' m' : '');
    ctx.font = 'bold 26px sans-serif';
    const pw = ctx.measureText(label).width + 18;
    const chip = ringChipBox(p, rx, ry, pw, avoidBoxes);
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3;
    const anchorX = chip.lx > p.x ? chip.lx - 6 : chip.lx + pw + 6;
    ctx.beginPath(); ctx.moveTo(anchorX, chip.ly - 8); ctx.lineTo(p.x + (chip.lx > p.x ? rx * 0.8 : -rx * 0.8), p.y); ctx.stroke();
    plate(ctx, chip.lx, chip.ly, label, '#1a1206', '#ffcf3f', 26);
  } else if (isQueueNext) {
    // Badge hanya ring berikutnya.
    const slot = queueBadgeSlot(p, rx, ry, avoidBoxes);
    badgeBox = slot.box;
    ctx.strokeStyle = 'rgba(255,233,176,0.85)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(slot.cx, slot.cy - 24); ctx.lineTo(p.x, p.y - ry * 0.7); ctx.stroke();
    plate(ctx, slot.cx, slot.cy, '→ RING ' + (idx + 1), '#ffe9b0', 'rgba(10,16,34,0.9)', 20, 'center');
  }
  // Ring antrean lain tanpa badge.
  return { p, rx, ry, badgeBox };
}
// Proyeksi kolom termal + kotak kolomnya (untuk uji tumpang tindih).
function thermalProj(plane, th) {
  const base = project(plane, th.x, th.y, 0);
  // Puncak kolom 650 m agar tidak menusuk HUD.
  const top = project(plane, th.x, th.y, 650);
  if (!base || !top || base.fwd > 14000) return null;
  const wTop = Math.max(10, th.r * top.scale), wBase = Math.max(14, th.r * base.scale);
  const halfW = Math.max(wBase, wTop) * 0.52;
  return { th, base, top, wTop, wBase, halfW, box: [base.x - halfW - 6, top.y - 6, base.x + halfW + 6, base.y + 6] };
}
// Slot label TERMAL bebas kotak hindar.
function thermalLabelSlot(tp, avoidBoxes) {
  const ay = (tp.base.y + tp.top.y) / 2;
  const w = 190;
  const slots = [
    [tp.base.x + tp.halfW + 100, ay + 42], [tp.base.x - tp.halfW - 100, ay + 42],
    [tp.base.x + tp.halfW + 100, tp.base.y + 30], [tp.base.x - tp.halfW - 100, tp.base.y + 30],
    [tp.base.x + tp.halfW + 100, tp.base.y - 14], [tp.base.x - tp.halfW - 100, tp.base.y - 14],
    [tp.base.x, ay + 100], [tp.base.x + tp.halfW + 100, ay - 58], [tp.base.x - tp.halfW - 100, ay - 58],
    [tp.base.x + tp.halfW + 100, ay - 112], [tp.base.x - tp.halfW - 100, ay - 112],
    [tp.base.x + tp.halfW + 190, ay + 42], [tp.base.x - tp.halfW - 190, ay + 42],
    [tp.base.x + tp.halfW + 190, tp.base.y + 30], [tp.base.x - tp.halfW - 190, tp.base.y + 30],
    [tp.base.x + tp.halfW + 190, ay - 58], [tp.base.x - tp.halfW - 190, ay - 58],
    [tp.base.x, tp.base.y + 74], [tp.base.x + tp.halfW + 100, ay + 96], [tp.base.x - tp.halfW - 100, ay + 96],
  ];
  for (const [sx, sy] of slots) {
    const cx = Math.max(102, Math.min(sx, W - 102)), cy = Math.max(238, Math.min(sy, H - 180));
    const box = [cx - w / 2, cy - 30, cx + w / 2, cy + 10];
    if (avoidBoxes.some((b) => boxHit(box, b))) continue;
    return { cx, cy, box };
  }
  const cx = Math.max(102, Math.min(tp.base.x + tp.halfW + 100, W - 102)), cy = Math.max(238, Math.min(ay + 42, H - 180));
  return { cx, cy, box: [cx - w / 2, cy - 30, cx + w / 2, cy + 10] };
}
function thermalDraw(ctx, plane, th, t, mode = 'primary') {
  const tp = thermalProj(plane, th);
  if (!tp) return null;
  const { base, top, wTop, wBase } = tp;
  const faint = mode === 'faint';
  // Kolom utama kontras; lain tipis tanpa label.
  ctx.strokeStyle = faint ? 'rgba(140,240,255,0.16)' : 'rgba(140,240,255,0.95)';
  ctx.lineWidth = faint ? 2 : 6; ctx.lineCap = 'round';
  ctx.beginPath();
  const turns = 3.2, steps = 42;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = f * turns * Math.PI * 2 + t * 1.6;
    const w = wBase + (wTop - wBase) * f;
    const x = base.x + Math.cos(ang) * w * 0.52;
    const y = base.y + (top.y - base.y) * f + Math.sin(ang) * 7;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = faint ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = faint ? 1.2 : 2.5;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = f * turns * Math.PI * 2 + t * 1.6 + 2.1;
    const w = wBase + (wTop - wBase) * f;
    const x = base.x + Math.cos(ang) * w * 0.52;
    const y = base.y + (top.y - base.y) * f + Math.sin(ang) * 7;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  if (!faint) {
    // Panah naik kolom utama; label pass terakhir.
    ctx.fillStyle = '#8cf0ff';
    const ay = (base.y + top.y) / 2;
    ctx.beginPath(); ctx.moveTo(base.x, ay - 26); ctx.lineTo(base.x - 15, ay + 4); ctx.lineTo(base.x + 15, ay + 4); ctx.closePath(); ctx.fill();
  }
  return tp;
}
function thermalLabelDraw(ctx, tp, avoidBoxes) {
  const slot = thermalLabelSlot(tp, avoidBoxes);
  const ay = (tp.base.y + tp.top.y) / 2;
  ctx.strokeStyle = 'rgba(140,240,255,0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(slot.cx + (slot.cx < tp.base.x ? 62 : -62), slot.cy - 8);
  ctx.lineTo(tp.base.x + (slot.cx < tp.base.x ? -tp.halfW * 0.6 : tp.halfW * 0.6), ay - 8); ctx.stroke();
  plate(ctx, slot.cx, slot.cy, 'TERMAL +' + tp.th.lift.toFixed(1), '#06222b', '#8cf0ff', 22, 'center');
  return slot.box;
}
function stormDraw(ctx, plane, front, t) {
  if (!front) return;
  let plateDrawn = false;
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
    ctx.strokeStyle = 'rgba(190,220,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const fx = p.x - rx * 0.7 + (i / 8) * rx * 1.4 + Math.sin(t * 3 + i * 2.1) * 5;
      const fy = p.y + ry * 0.55 + ((i * 37) % 40);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 7, fy + 22); ctx.stroke();
    }
    if (rx > 70 && !plateDrawn) { plate(ctx, Math.max(120, Math.min(p.x, W - 120)), Math.max(200, p.y - ry - 8), 'FRONT BADAI', '#ffd9d9', 'rgba(40,14,20,0.85)', 20, 'center'); plateDrawn = true; }
  }
}
export function drawPlane(ctx, x, y, size, roll, colors, label) {
  // Chase-view belakang-atas: hidung kecil jauh, ekor dekat kamera.
  const s = size / 100;
  ctx.fillStyle = 'rgba(10,20,40,0.25)';
  ctx.beginPath(); ctx.ellipse(x + size * 0.10, y + size * 0.40, size * 0.44, size * 0.065, roll * 0.35, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(roll);
  ctx.scale(s, s);
  const outline = 'rgba(24,18,28,0.38)';
  // Sayap menyapu ke belakang-bawah.
  const wingHalf = (sign, light) => {
    ctx.fillStyle = colors.wing;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(sign * 86, 4);
    ctx.quadraticCurveTo(sign * 104, 8, sign * 103, 16);
    ctx.quadraticCurveTo(sign * 102, 23, sign * 90, 24);
    ctx.lineTo(sign * 18, 20);
    ctx.lineTo(0, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = light ? 'rgba(255,255,255,0.22)' : 'rgba(30,10,20,0.20)';
    ctx.beginPath();
    ctx.moveTo(0, light ? -8 : 10); ctx.lineTo(sign * 86, light ? 4 : 14);
    ctx.quadraticCurveTo(sign * 103, light ? 8 : 20, sign * 100, light ? 14 : 23);
    ctx.lineTo(sign * 18, light ? 2 : 20); ctx.lineTo(0, light ? 2 : 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = colors.nose;
    ctx.beginPath();
    ctx.moveTo(sign * 72, 6); ctx.lineTo(sign * 82, 8); ctx.lineTo(sign * 82, 21); ctx.lineTo(sign * 72, 19);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(24,18,28,0.30)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(sign * 28, 16); ctx.lineTo(sign * 88, 19); ctx.stroke();
  };
  wingHalf(-1, roll > 0);
  wingHalf(1, roll <= 0);
  ctx.strokeStyle = outline; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-103, 16); ctx.quadraticCurveTo(-104, 8, -86, 4); ctx.lineTo(86, 4);
  ctx.quadraticCurveTo(104, 8, 103, 16); ctx.quadraticCurveTo(102, 23, 90, 24);
  ctx.lineTo(18, 20); ctx.lineTo(-18, 20); ctx.lineTo(-90, 24);
  ctx.quadraticCurveTo(-102, 23, -103, 16);
  ctx.stroke();
  for (const [lx, c] of [[-100, '#ff5544'], [100, '#51ff7a']]) {
    const g = ctx.createRadialGradient(lx, 15, 1, lx, 15, 11);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, 15, 11, 0, 7); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(lx, 15, 3.8, 0, 7); ctx.fill();
  }
  // Fuselage foreshorten: panjang tampak ~0.38x bentang.
  ctx.fillStyle = colors.body;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(6, -33, 9, -24);
  ctx.quadraticCurveTo(17, -8, 19, 6);
  ctx.quadraticCurveTo(18, 20, 12, 30);
  ctx.quadraticCurveTo(6, 38, 0, 38);
  ctx.quadraticCurveTo(-6, 38, -12, 30);
  ctx.quadraticCurveTo(-18, 20, -19, 6);
  ctx.quadraticCurveTo(-17, -8, -9, -24);
  ctx.quadraticCurveTo(-6, -33, 0, -34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(6, -33, 9, -24);
  ctx.quadraticCurveTo(10, -20, 10, -18);
  ctx.lineTo(-10, -18);
  ctx.quadraticCurveTo(-10, -20, -9, -24);
  ctx.quadraticCurveTo(-6, -33, 0, -34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(24,18,28,0.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(10, -18); ctx.stroke();
  ctx.fillStyle = 'rgba(240,245,255,0.30)';
  ctx.beginPath(); ctx.ellipse(0, -37, 16, 4.4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,245,255,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(0, -37, 16, 4.4, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.beginPath(); ctx.moveTo(-4, -32); ctx.quadraticCurveTo(0, -41, 4, -32); ctx.quadraticCurveTo(0, -30, -4, -32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#173a5e';
  ctx.beginPath(); ctx.ellipse(0, -6, 10, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath(); ctx.ellipse(0, -7, 8, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-2.6, -11, 2.8, 4, -0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, 30); ctx.quadraticCurveTo(1, 8, 0, -2); ctx.stroke();
  ctx.fillStyle = colors.wing;
  ctx.beginPath(); ctx.ellipse(0, 14, 15, 4.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = colors.wing;
  ctx.beginPath();
  ctx.moveTo(-48, 42);
  ctx.quadraticCurveTo(-50, 35, -40, 34);
  ctx.lineTo(40, 34);
  ctx.quadraticCurveTo(50, 35, 48, 42);
  ctx.quadraticCurveTo(46, 49, 36, 49);
  ctx.lineTo(-36, 49);
  ctx.quadraticCurveTo(-46, 49, -48, 42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.fillRect(-48, 40, 9, 6); ctx.fillRect(39, 40, 9, 6);
  // Sirip tegak bilah tengah + rudder.
  ctx.fillStyle = colors.wing;
  ctx.beginPath();
  ctx.moveTo(-6.5, 18);
  ctx.quadraticCurveTo(-7.5, 34, -4, 46);
  ctx.quadraticCurveTo(0, 51, 4, 46);
  ctx.quadraticCurveTo(7.5, 34, 6.5, 18);
  ctx.quadraticCurveTo(0, 14, -6.5, 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.beginPath();
  ctx.moveTo(-5, 39); ctx.quadraticCurveTo(0, 51, 5, 39); ctx.quadraticCurveTo(0, 43, -5, 39);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, 44); ctx.stroke();
  const tg = ctx.createRadialGradient(0, 49, 1, 0, 49, 10);
  tg.addColorStop(0, 'rgba(255,255,255,0.95)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(0, 49, 10, 0, 7); ctx.fill();
  ctx.restore();
  if (label) plate(ctx, x, y - size * 0.55, label, '#ffe0f0', 'rgba(60,10,40,0.85)', 20, 'center');
}
// Layout cockpit untuk drawCockpit + test.
export function cockpitLayout(state) {
  const { plane, world, ringIdx } = state;
  const tp = project(plane, world.to.x, world.to.y, 0);
  const trap = tp ? runwayTrapOf(plane, world.to, true, tp, world.to.r * tp.scale * TARGET_SCALE) : null;
  let ringProj = null;
  if (ringIdx < world.rings.length) {
    const ring = world.rings[ringIdx];
    const rp = project(plane, ring.x, ring.y, ring.alt);
    if (rp) ringProj = { x: rp.x, y: rp.y, rx: Math.max(16, ring.r * rp.scale), ry: Math.max(16, ring.r * rp.scale) * 0.78 };
  }
  return { runwayTrap: trap, ringProj, targetProj: tp ? { x: tp.x, y: tp.y, rx: world.to.r * tp.scale * TARGET_SCALE } : null };
}
// Cockpit: windshield, runway+PAPI, ring, dial lit + digital, HUD.
export function drawCockpit(ctx, state) {
  const { plane, world, ringIdx, t } = state;
  sky(ctx, world.route.night);
  sea(ctx, plane);
  const islands = [...state.islands].sort((a, b) => Math.hypot(b.x - plane.x, b.y - plane.y) - Math.hypot(a.x - plane.x, a.y - plane.y));
  for (const isl of islands) island(ctx, plane, isl, isl.id === world.to.id);
  drawDropZone(ctx, state);
  if (ringIdx < world.rings.length) {
    const ring = world.rings[ringIdx];
    const rp = project(plane, ring.x, ring.y, ring.alt);
    if (rp) {
      const rx = Math.max(34, ring.r * rp.scale), ry = rx * 0.78;
      ctx.save();
      ctx.shadowColor = 'rgba(255,190,60,0.9)'; ctx.shadowBlur = 26;
      ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, 7); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff8d6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rx - 6, ry - 5, 0, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke();
      ctx.restore();
      // Chip ring di kiri ring agar bebas label ZONA DROP di kanan.
      const chipLabel = 'RING ' + (ringIdx + 1) + '/' + world.rings.length + ' · ' + Math.round(state.nextDist || 0) + ' m';
      ctx.font = 'bold 24px sans-serif';
      const chipW = ctx.measureText(chipLabel).width + 18;
      const chipX = Math.max(120, rp.x - rx - 18 - chipW);
      ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(chipX + chipW + 6, rp.y - 2); ctx.lineTo(rp.x - rx * 0.8, rp.y); ctx.stroke();
      plate(ctx, chipX, rp.y + 6, chipLabel, '#1a1206', '#ffcf3f', 24);
    }
  }
  ctx.fillStyle = '#141a24';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(90, H - 300); ctx.lineTo(0, H - 300); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 90, H - 300); ctx.lineTo(W, H - 300); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = '#1d2531'; ctx.fillRect(0, H - 316, W, 22);
  ctx.strokeStyle = 'rgba(160,200,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(150, 44); ctx.lineTo(90, H - 300); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 150, 44); ctx.lineTo(W - 90, H - 300); ctx.stroke();
  const py = H - 300;
  ctx.fillStyle = '#232a36'; ctx.fillRect(0, py, W, 300);
  ctx.fillStyle = '#2e3947'; ctx.beginPath(); ctx.roundRect(70, py + 16, W - 140, 252, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  const hdg = String(Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0');
  const speedKt = Math.round(plane.speed / 0.514);
  const gauges = [
    ['ALTIMETER', Math.round(plane.alt) + ' m', clamp(plane.alt / 900, 0, 1)],
    ['AIRSPEED', speedKt + ' kt', clamp(speedKt / 180, 0, 1)],
    ['HEADING', hdg + '°', ((plane.heading * 180 / Math.PI) % 360 + 360) % 360 / 360],
    ['FUEL', Math.round(plane.fuel) + '%', clamp(plane.fuel / 100, 0, 1)],
  ];
  gauges.forEach(([label, val, frac], i) => {
    const x = 215 + i * 285, y = py + 108;
    ctx.fillStyle = '#0d1320'; ctx.beginPath(); ctx.arc(x, y, 66, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, 66, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,230,255,0.7)'; ctx.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 54, y + Math.sin(a) * 54); ctx.lineTo(x + Math.cos(a) * 62, y + Math.sin(a) * 62); ctx.stroke();
    }
    const na = -Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * 48, y + Math.sin(na) * 48); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#9fb6cc'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y - 76);
    ctx.fillStyle = '#0a2018'; ctx.beginPath(); ctx.roundRect(x - 62, y + 40, 124, 34, 6); ctx.fill();
    ctx.strokeStyle = '#2f7d5c'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#7dffb0'; ctx.font = 'bold 23px monospace'; ctx.fillText(val, x, y + 65);
  });
  const lamps = [['STALL', plane.stalled, '#ff5544'], ['FLAPS', plane.flaps, '#7dff9a'], ['BOOST', plane.boost, '#ffd23f'], ['GEAR DOWN', !plane.airborne, '#8fd0ff']];
  lamps.forEach(([label, on, color], i) => {
    const x = 215 + i * 285, y = py + 216;
    ctx.fillStyle = on ? color : '#3a4452'; ctx.beginPath(); ctx.arc(x - 64, y - 6, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#dbe9f5'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x - 46, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,14,30,0.88)'; ctx.beginPath(); ctx.roundRect(W / 2 - 330, 56, 660, 52, 10); ctx.fill();
  ctx.strokeStyle = '#8cf0ff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#bffcff'; ctx.font = 'bold 28px monospace';
  ctx.fillText('ALT ' + Math.round(plane.alt) + ' m · SPD ' + speedKt + ' kt · HDG ' + hdg + '°', W / 2, 92);
  if (state.approachInfo) {
    const ai = state.approachInfo;
    plate(ctx, W / 2, 142, 'APPROACH GLIDE ' + (ai.glideOk ? 'OK' : 'CEK') + ' · XW ' + Math.round(ai.crosswindKt) + ' kt · RUNWAY ' + Math.round(state.nextDist || 0) + ' m', '#06222b', '#8cf0ff', 22, 'center');
  }
  plate(ctx, 170, py - 36, 'KAMERA COCKPIT · C chase', '#ffe9b0', 'rgba(10,16,34,0.88)', 19);
}
// Chase-view v3: pesawat besar tengah-bawah (640,508,300), hidung ke ring.
export const PLAYER_CX = 640, PLAYER_CY = 508, PLAYER_SIZE = 300;
export function playerScreen(state) {
  const rot = clamp(0.30 + state.plane.roll * 0.25, 0.18, 0.55);
  const s = PLAYER_SIZE / 100;
  const pt = (lx, ly) => {
    const x = lx * s, y = ly * s;
    return [PLAYER_CX + x * Math.cos(rot) - y * Math.sin(rot), PLAYER_CY + x * Math.sin(rot) + y * Math.cos(rot)];
  };
  const nose = pt(0, -41), tail = pt(0, 51);
  const pts = [[0, -41], [-104, 8], [104, 8], [-104, 24], [104, 24], [-50, 49], [50, 49], [0, 51], [-19, -8], [19, -8]].map(([lx, ly]) => pt(lx, ly));
  const xs = pts.map((c) => c[0]), ys = pts.map((c) => c[1]);
  return {
    cx: PLAYER_CX, cy: PLAYER_CY, size: PLAYER_SIZE, rot, nose, tail,
    noseDir: [Math.sin(rot), -Math.cos(rot)],
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  };
}
function playerBoxOf(state) { return playerScreen(state).box; }
// Rotasi rival: hidung menghadap searah rute (kanan-atas), bukan kiri.
export const RIVAL_ROT = 0.95;
// Ukuran rival perspektif dari jarak.
export function rivalSize(rp) { return clamp(215000 / rp.fwd, 56, 172); }
function rivalBoxOf(state) {
  if (!state.rivalPos) return null;
  const rp = project(state.plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
  if (!rp || rp.fwd >= 9000) return null;
  const size = rivalSize(rp), s = size / 100;
  const pts = [[0, -41], [-104, 8], [104, 8], [-104, 24], [104, 24], [-50, 49], [50, 49], [0, 51]].map(([lx, ly]) => {
    const x = lx * s, y = ly * s;
    return [rp.x + x * Math.cos(RIVAL_ROT) - y * Math.sin(RIVAL_ROT), rp.y + x * Math.sin(RIVAL_ROT) + y * Math.cos(RIVAL_ROT)];
  });
  const xs = pts.map((c) => c[0]), ys = pts.map((c) => c[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Termal utama: yang distaging (state.primaryThermal) bila ada; selain
// itu kolom terlihat di kiri ring aktif terdekat, atau kolom terdekat.
function pickPrimaryThermal(state, ringBox) {
  const plane = state.plane;
  const tps = state.world.thermals.map((th) => thermalProj(plane, th)).filter(Boolean);
  if (!tps.length) return { primary: null, tps };
  if (state.primaryThermal) {
    const found = tps.find((tp) => tp.th === state.primaryThermal);
    if (found) return { primary: found, tps };
  }
  const ringCx = ringBox ? (ringBox[0] + ringBox[2]) / 2 : W * 0.6;
  const left = tps.filter((tp) => tp.base.x >= 290 && tp.base.x <= ringCx - 120 && tp.top.y >= 110)
    .sort((a, b) => a.base.fwd - b.base.fwd);
  if (left.length) return { primary: left[0], tps };
  return { primary: [...tps].sort((a, b) => a.base.fwd - b.base.fwd)[0], tps };
}
// Layout cover untuk drawScene + test.
export function coverLayout(state) {
  const { plane, world, ringIdx } = state;
  const ps = playerScreen(state);
  const playerBox = ps.box;
  const rivalBox = rivalBoxOf(state);
  let ringBox = null, ringProj = null;
  if (ringIdx < world.rings.length) {
    const ring = world.rings[ringIdx];
    const rp = project(plane, ring.x, ring.y, ring.alt);
    if (rp) {
      const rx = Math.max(16, ring.r * rp.scale), ry = rx * 0.78;
      ringBox = [rp.x - rx, rp.y - ry, rp.x + rx, rp.y + ry];
      ringProj = { x: rp.x, y: rp.y, rx, ry };
    }
  }
  const { primary, tps } = pickPrimaryThermal(state, ringBox);
  const thermalBox = primary ? primary.box : null;
  // Kotak label pulau tujuan: slot bebas pesawat + ring + zona statis.
  let targetLabelBox = null, targetProj = null, runwayLen = 0, islandBox = null, islandBoxes = [];
  const tp = project(plane, world.to.x, world.to.y, 0);
  if (tp) {
    const rx = world.to.r * tp.scale * TARGET_SCALE, ry = rx * 0.30;
    const hillTop = project(plane, world.to.x, world.to.y, world.to.hill);
    const rawPeak = Math.min(hillTop ? hillTop.y : tp.y - ry * 1.6, tp.y - Math.max(66, ry * 2.1));
    const peakY = Math.min(Math.max(rawPeak, 150), tp.y - Math.max(40, ry * 1.25));
    targetProj = { x: tp.x, y: tp.y, rx, ry, fwd: tp.fwd, peakY };
    // Kotak visual pulau (bukit + pantai tengah) untuk uji rival.
    islandBox = [tp.x - rx * 0.78, peakY - 6, tp.x + rx * 0.78, tp.y + ry + 6];
    // Tiga kotak mengikuti bentuk bukit.
    islandBoxes = [
      [tp.x - rx * 0.45, peakY - 4, tp.x + rx * 0.45, peakY + 34],
      [tp.x - rx * 0.72, tp.y - ry * 0.95, tp.x + rx * 0.72, tp.y + 2],
      [tp.x - rx, tp.y, tp.x + rx, tp.y + ry + 4],
    ];
    const rs = runwayScreen(plane, world.to, true, tp, rx);
    runwayLen = rs ? rs.len : 0;
    const mid = rs ? { x: (rs.a.x + rs.b.x) / 2, y: (rs.a.y + rs.b.y) / 2 } : tp;
    const info = { isl: world.to, isTarget: true, p: tp, rx, ry, mid, peakY };
    targetLabelBox = targetLabelPos(info, [playerBox, ringBox, rivalBox, MINIMAP_BOX, [978, 122, 1256, 226], [28, H - 108, W - 28, H - 24], [340, 122, 940, 180]].filter(Boolean)).box;
  }
  // Kotak label rival sebelum badge antrean.
  let rivalLabelBox = null;
  if (state.rivalPos) {
    const rp2 = project(plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
    if (rp2 && rp2.fwd < 9000) {
      const sz = rivalSize(rp2);
      rivalLabelBox = [rp2.x - 105, rp2.y - sz * 0.55 - 28, rp2.x + 105, rp2.y - sz * 0.55 + 10];
    }
  }
  const chipBox = ringProj ? ringChipBox(ringProj, ringProj.rx, ringProj.ry, 292, [rivalLabelBox, rivalBox].filter(Boolean)).box : null;
  const dzEarly = dropZoneScreen(state);
  let queueBadgeBox = null, queueProj = null;
  const queueBoxes = [];
  world.rings.forEach((qr, i) => {
    if (i <= ringIdx) return;
    const qp = project(plane, qr.x, qr.y, qr.alt);
    if (!qp) return;
    const qrx = Math.max(16, qr.r * qp.scale), qry = qrx * 0.78;
    queueBoxes.push([qp.x - qrx, qp.y - qry, qp.x + qrx, qp.y + qry]);
    if (i === ringIdx + 1) {
      queueProj = { x: qp.x, y: qp.y, rx: qrx, ry: qry };
      queueBadgeBox = queueBadgeSlot(qp, qrx, qry, [ringBox, thermalBox, targetLabelBox, playerBox, rivalBox, rivalLabelBox, chipBox, dzEarly ? dzEarly.labelBox : null].filter(Boolean)).box;
    }
  });
  const thermalLabelBox = primary
    ? thermalLabelSlot(primary, [ringBox, rivalBox, targetLabelBox, queueBadgeBox, playerBox, MINIMAP_BOX, chipBox, dzEarly ? dzEarly.labelBox : null, ...queueBoxes].filter(Boolean)).box
    : null;
  // Trapesium + kargo + zona + garis panduan.
  const runwayTrap = tp ? runwayTrapOf(plane, world.to, true, tp, world.to.r * tp.scale * TARGET_SCALE) : null;
  const cs = cargoScreen(state);
  const dz = dropZoneScreen(state);
  return {
    playerBox, rivalBox, rivalLabelBox, ringBox, ringProj, queueBadgeBox, queueProj, queueBoxes,
    targetLabelBox, targetProj, islandBox, islandBoxes, thermalBox, thermalLabelBox,
    playerNose: ps.nose, playerTail: ps.tail, playerRot: ps.rot, playerNoseDir: ps.noseDir,
    playerCx: ps.cx, playerCy: ps.cy, playerSize: ps.size,
    rivalRot: RIVAL_ROT, rivalNoseDir: [Math.sin(RIVAL_ROT), -Math.cos(RIVAL_ROT)],
    sun: world.route.night ? { x: SUN.x, y: 120, r: 26 } : { ...SUN },
    runwayLen,
    runwayTrap,
    cargoBox: cs ? cs.box : null, cargoProj: cs ? { x: cs.p.x, y: cs.p.y, size: cs.size } : null,
    dropZoneBox: dz ? dz.box : null, dropZoneProj: dz ? { x: dz.p.x, y: dz.p.y, rx: dz.rx } : null,
    guideLine: ringProj ? { from: ps.nose, to: [ringProj.x, ringProj.y] } : null,
    ringChipBox: chipBox,
    dropZoneLabelBox: dz ? dz.labelBox : null,
    ringDist: state.nextDist ?? null,
    horizon: horizonY(plane),
    primaryThermal: primary ? primary.th : null,
    thermalProj: primary ? { bx: primary.base.x, by: primary.base.y, ty: primary.top.y, fwd: primary.base.fwd } : null,
    minimapBox: MINIMAP_BOX,
    targetLabelText: world.to.name + ' · RUNWAY',
    thermalCount: tps.length,
  };
}
// Kargo diproyeksi dari kamera chase (520 m belakang, +55 m).
export const CAM_BACK = 520, CAM_UP = 55;
export function chaseCamera(plane) {
  return {
    x: plane.x - Math.cos(plane.heading) * CAM_BACK,
    y: plane.y - Math.sin(plane.heading) * CAM_BACK,
    alt: plane.alt + CAM_UP, heading: plane.heading, pitch: plane.pitch,
  };
}
export function cargoScreen(state) {
  const cargo = (state.cargos || []).find((c) => !c.landed);
  if (!cargo) return null;
  const p = project(chaseCamera(state.plane), cargo.x, cargo.y, cargo.alt);
  if (!p) return null;
  const s = clamp(46 * p.scale * 2.2, 30, 92);
  return { cargo, p, size: s, box: [p.x - s * 0.62, p.y - s * 0.85, p.x + s * 0.62, p.y + s * 0.55] };
}
// Proyeksi zona drop pulau tujuan + kotak layarnya.
export function dropZoneScreen(state) {
  const zone = state.world.dropZone;
  if (!zone) return null;
  const p = project(state.plane, zone.x, zone.y, 0);
  if (!p) return null;
  const rx = Math.max(30, zone.r * p.scale * TARGET_SCALE), ry = rx * 0.32;
  const ly = Math.max(210, p.y - ry - 14);
  return { zone, p, rx, ry, box: [p.x - rx, p.y - ry, p.x + rx, p.y + ry], labelBox: [p.x - 95, ly - 27, p.x + 95, ly + 8] };
}
function drawDropZone(ctx, state) {
  const dz = dropZoneScreen(state);
  if (!dz) return null;
  const { p, rx, ry } = dz;
  ctx.strokeStyle = '#ff8c3b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,120,0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.38, ry * 0.38, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ff8c3b'; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  const ly = Math.max(210, p.y - ry - 14);
  ctx.strokeStyle = '#ffb27d'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(p.x, ly + 8); ctx.lineTo(p.x, p.y - ry); ctx.stroke();
  plate(ctx, p.x, ly, 'ZONA DROP', '#2b1503', '#ffb27d', 20, 'center');
  return dz;
}
function drawCargo(ctx, state, ps) {
  const cs = cargoScreen(state);
  if (!cs) return null;
  const { p, size: s } = cs;
  const dz = dropZoneScreen(state);
  ctx.strokeStyle = 'rgba(255,220,160,0.85)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(ps.nose[0], ps.nose[1]); ctx.lineTo(p.x, p.y + s * 0.4); ctx.stroke();
  if (dz) { ctx.beginPath(); ctx.moveTo(p.x, p.y + s * 0.4); ctx.lineTo(dz.p.x, dz.p.y); ctx.stroke(); }
  ctx.setLineDash([]);
  const cy = p.y - s * 0.55;
  ctx.fillStyle = '#ff8c3b';
  ctx.beginPath(); ctx.ellipse(p.x, cy, s * 0.62, s * 0.30, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.ellipse(p.x, cy, s * 0.30, s * 0.30, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ff8c3b'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(p.x, cy, s * 0.62, s * 0.30, 0, Math.PI, 0); ctx.stroke();
  const crateY = p.y + s * 0.18, cw = s * 0.52, ch = s * 0.42;
  ctx.strokeStyle = 'rgba(30,20,10,0.85)'; ctx.lineWidth = 2;
  for (const fx of [-0.55, -0.18, 0.18, 0.55]) {
    ctx.beginPath(); ctx.moveTo(p.x + fx * s, cy + 2); ctx.lineTo(p.x + fx * cw * 0.8, crateY); ctx.stroke();
  }
  ctx.fillStyle = '#b07a3f'; ctx.fillRect(p.x - cw / 2, crateY, cw, ch);
  ctx.strokeStyle = '#5d3d17'; ctx.lineWidth = 2.6; ctx.strokeRect(p.x - cw / 2, crateY, cw, ch);
  ctx.beginPath();
  ctx.moveTo(p.x - cw / 2, crateY); ctx.lineTo(p.x + cw / 2, crateY + ch);
  ctx.moveTo(p.x + cw / 2, crateY); ctx.lineTo(p.x - cw / 2, crateY + ch);
  ctx.stroke();
  plate(ctx, p.x, crateY + ch + 24, 'KARGO', '#ffe9b0', 'rgba(43,21,3,0.88)', 17, 'center');
  return cs;
}
// Garis panduan putus-putus dari hidung pesawat ke ring aktif.
function drawGuideLine(ctx, ps, ringProj) {
  if (!ringProj) return null;
  ctx.strokeStyle = 'rgba(255,226,138,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(ps.nose[0], ps.nose[1]); ctx.lineTo(ringProj.x, ringProj.y); ctx.stroke();
  ctx.setLineDash([]);
  return { from: ps.nose, to: [ringProj.x, ringProj.y] };
}
export function drawScene(ctx, state) {
  const { plane, world, ringIdx, t } = state;
  if (state.camera === 'cockpit') { drawCockpit(ctx, state); return; }
  sky(ctx, world.route.night);
  sea(ctx, plane);
  const layout = coverLayout(state);
  const islands = [...state.islands].sort((a, b) => Math.hypot(b.x - plane.x, b.y - plane.y) - Math.hypot(a.x - plane.x, a.y - plane.y));
  const infos = [];
  for (const isl of islands) {
    const info = island(ctx, plane, isl, isl.id === world.to.id);
    if (info) infos.push(info);
  }
  // Satu termal utama; lain tipis.
  const { primary, tps } = pickPrimaryThermal(state, layout.ringBox);
  for (const tp of tps) {
    if (primary && tp.th === primary.th) continue;
    if (primary && Math.abs(tp.base.x - primary.base.x) < 100) continue;
    thermalDraw(ctx, plane, tp.th, t, 'faint');
  }
  if (primary) thermalDraw(ctx, plane, primary.th, t, 'primary');
  stormDraw(ctx, plane, world.front, t);
  world.rings.forEach((ring, i) => {
    if (i > ringIdx) ringDraw(ctx, plane, ring, i, world.rings.length, false, i === ringIdx + 1, [layout.ringBox, layout.thermalBox, layout.targetLabelBox, layout.playerBox, layout.rivalBox, layout.rivalLabelBox, layout.ringChipBox, layout.dropZoneLabelBox].filter(Boolean));
  });
  if (ringIdx < world.rings.length) ringDraw(ctx, plane, world.rings[ringIdx], ringIdx, world.rings.length, true, false, [layout.rivalLabelBox, layout.rivalBox].filter(Boolean), state.nextDist);
  // Zona drop + garis panduan pesawat->ring (bukti mekanik courier).
  drawDropZone(ctx, state);
  if (state.camera !== 'cockpit') drawGuideLine(ctx, playerScreen(state), layout.ringProj);
  // Rival ghost: hidung searah rute (kanan-atas), tidak menutupi ring.
  if (state.rivalPos) {
    const rp = project(plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
    if (rp && rp.fwd < 9000) drawPlane(ctx, rp.x, rp.y, rivalSize(rp), RIVAL_ROT, { body: '#ff7ab0', wing: '#d64f8e', nose: '#ffe0f0' }, 'RIVAL ' + (world.rival ? world.rival.name : ''));
  }
  // Pesawat chase-view; kargo sesudahnya agar terbaca di depan.
  const shake = plane.shake > 0 ? Math.sin(t * 40) * 3 * plane.shake : 0;
  const ps = playerScreen(state);
  drawPlane(ctx, ps.cx + shake, ps.cy, ps.size, ps.rot, { body: '#ff9a3c', wing: '#e56b1f', nose: '#fff3c4' }, null);
  drawCargo(ctx, state, ps);
  // Pass label terakhir di atas pesawat.
  const targetBox = drawIslandLabels(ctx, infos, layout.playerBox, layout.ringBox, layout.rivalBox);
  if (primary) {
    thermalLabelDraw(ctx, primary, [layout.ringBox, layout.rivalBox, targetBox || layout.targetLabelBox, layout.queueBadgeBox, layout.playerBox, MINIMAP_BOX, layout.ringChipBox, layout.dropZoneLabelBox, ...layout.queueBoxes].filter(Boolean));
  }
}
export { plate };
