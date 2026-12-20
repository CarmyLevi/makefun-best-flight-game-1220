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
// Matahari fajar di kiri-atas (di belakang bukit pulau tujuan pada
// cover): cakramnya TIDAK boleh berada di dalam ring aktif — ring harus
// terbaca ring emas berlubang berisi langit/terrain, bukan matahari.
export const SUN = { x: 270, y: 252, r: 30 };
function sky(ctx, night) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (night) { g.addColorStop(0, '#1b2340'); g.addColorStop(0.45, '#3a2c55'); g.addColorStop(0.62, '#7a4460'); g.addColorStop(1, '#2c3a5e'); }
  else { g.addColorStop(0, '#7fb2e8'); g.addColorStop(0.34, '#f7c8a0'); g.addColorStop(0.55, '#ffb27d'); g.addColorStop(0.62, '#ffd9a8'); g.addColorStop(1, '#3f7ea6'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Matahari fajar rendah + glow (posisi SUN, kiri-atas).
  const sunX = SUN.x, sunY = night ? 120 : SUN.y;
  const rg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  rg.addColorStop(0, night ? 'rgba(240,240,255,0.85)' : 'rgba(255,236,180,0.95)');
  rg.addColorStop(0.25, 'rgba(255,190,120,0.45)'); rg.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = rg; ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = night ? '#eef0ff' : '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 26 : SUN.r, 0, 7); ctx.fill();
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
// Ujung strip runway di layar: proyeksi ±700 m (pulau biasa) atau
// ±0.95×radius sampai pantai (pulau tujuan), dengan panjang layar
// minimum 1.35×rx untuk pulau tujuan agar strip tidak menyusut jadi
// garis kecil oleh foreshortening. Dipakai island() dan coverLayout().
function runwayScreen(plane, isl, isTarget, p, rx) {
  const rw = isl.runway;
  const half = isTarget ? isl.r * 0.95 : 700;
  let a = project(plane, rw.x - Math.cos(rw.heading) * half, rw.y - Math.sin(rw.heading) * half, 2);
  let b = project(plane, rw.x + Math.cos(rw.heading) * half, rw.y + Math.sin(rw.heading) * half, 2);
  if (!a || !b) return null;
  let len = Math.hypot(b.x - a.x, b.y - a.y);
  if (isTarget && len < rx * 1.35) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ux = len > 1 ? (b.x - a.x) / len : 1, uy = len > 1 ? (b.y - a.y) / len : 0;
    const hl = rx * 0.675;
    a = { x: mx - ux * hl, y: my - uy * hl };
    b = { x: mx + ux * hl, y: my + uy * hl };
    len = rx * 1.35;
  }
  return { a, b, len };
}
function island(ctx, plane, isl, isTarget) {
  const p = project(plane, isl.x, isl.y, 0);
  if (!p || p.fwd > 26000) return null;
  const rx = isl.r * p.scale, ry = rx * 0.30;
  if (rx < 14) return null;
  // Pulau yang elipsnya utuh di luar frame tidak digambar sama sekali —
  // labelnya pun tidak boleh melayang di atas air kosong.
  if (p.x + rx < -10 || p.x - rx > W + 10) return null;
  const hillTop = project(plane, isl.x, isl.y, isl.hill);
  // Puncak bukit digambar dengan skala vertikal dipertegas (min. 52 px di
  // atas garis pantai) agar massa terrain yang memicu GPWS benar-benar
  // terlihat, tetapi puncak dibatasi di bawah baris HUD (y >= 150) agar
  // bukit tidak menusuk kotak instrumen/banner di atas frame.
  const rawPeak = Math.min(hillTop ? hillTop.y : p.y - ry * 1.6, p.y - Math.max(66, ry * 2.1));
  const peakY = Math.min(Math.max(rawPeak, 150), p.y - Math.max(40, ry * 1.25));
  ctx.fillStyle = '#e8cf9a';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5da05e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - ry * 0.24, rx * 0.82, ry * 0.72, 0, 0, 7); ctx.fill();
  // Bukit berlapis 3 punggung membulat (kurva bezier berpunuk, bukan
  // segitiga lurus): punggung belakang terang, tengah, lalu depan gelap
  // di lereng bayangan + garis kontur mengikuti lengkung punggung.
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
  // Lereng bayangan sisi kanan + kontur membulat di punggung tengah.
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
  // Runway: strip landasan lebar dengan ambang putih + garis tengah putus,
  // cukup tebal untuk terbaca sebagai landasan di downscale 768×480.
  // Pulau tujuan: strip diperpanjang sampai pantai (±0.95×radius pulau)
  // dengan panjang layar minimum 1.35×rx + lampu suar di kedua ambang,
  // agar landasan terbaca jelas walau pulau tujuan kecil di frame.
  const rs = runwayScreen(plane, isl, isTarget, p, rx);
  const a = rs ? rs.a : null, b = rs ? rs.b : null;
  if (a && b) {
    ctx.strokeStyle = '#2f3742'; ctx.lineWidth = Math.max(isTarget ? 20 : 16, 110 * p.scale); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#57636f'; ctx.lineWidth = Math.max(isTarget ? 15 : 12, 84 * p.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#f5f7fa'; ctx.lineWidth = Math.max(2.4, 7 * p.scale); ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    // Ambang landasan (threshold) putih di kedua ujung strip.
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, 9 * p.scale);
    for (const e of [a, b]) {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len, hw = Math.max(isTarget ? 10 : 7, 46 * p.scale);
      ctx.beginPath(); ctx.moveTo(e.x - nx * hw, e.y - ny * hw); ctx.lineTo(e.x + nx * hw, e.y + ny * hw); ctx.stroke();
    }
    if (isTarget) {
      // Lampu suar ambang + lampu tepi strip: titik terang ber-glow di
      // kedua ujung dan sepanjang tepi landasan pulau tujuan.
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len, hw = Math.max(10, 52 * p.scale);
      for (const e of [a, b]) {
        const g = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, 16);
        g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, 16, 0, 7); ctx.fill();
        ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(e.x, e.y, 4.2, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ffe9a8';
      for (let i = 1; i <= 4; i++) {
        const f = i / 5, ex = a.x + dx * f, ey = a.y + dy * f;
        ctx.beginPath(); ctx.arc(ex - nx * hw, ey - ny * hw, 2.6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + nx * hw, ey + ny * hw, 2.6, 0, 7); ctx.fill();
      }
    }
  }
  // Suar mercusuar pulau tujuan: kerucut cahaya berputar menandai runway.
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
  // Label pulau TIDAK digambar di sini: drawScene menggambar label pada
  // pass terakhir setelah semua pulau, supaya pulau dekat tidak menutup
  // label pulau jauh dan label terpotong/tertutup bisa disembunyikan.
  const mid = (a && b) ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : p;
  return { isl, isTarget, p, rx, ry, mid, peakY };
}
// Kotak plate label pulau (perkiraan lebar teks 21px bold) untuk uji
// tumpang tindih sebelum label benar-benar digambar.
function islandLabelBox(info, lx, ly) {
  const label = info.isl.name + (info.isTarget ? ' · RUNWAY' : '');
  const w = label.length * 12.4 + 18;
  return [lx - w / 2, ly - 27, lx + w / 2, ly + 8];
}
const boxHit = (a, b) => a && b && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const MINIMAP_BOX = [W - 238, H - 322, W - 28, H - 112];
const PLAYER_BOX_FALLBACK = [195, 360, 480, 692];
// Posisi label pulau tujuan: slot pertama yang bebas pesawat pemain,
// ring aktif, minimap, duel, banner, dan strip bawah — di bawah strip
// runway (utama), di atas puncak bukit, atau digeser menyamping; garis
// penunjuk selalu menyambung label ke titik tengah strip.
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
// Pass label pulau: tujuan selalu berlabel utuh menempel strip; pulau
// lain hanya berlabel bila pulaunya terlihat utuh di frame dan plate-nya
// tidak tertutup pulau yang lebih besar, minimap, duel, atau label tujuan.
function drawIslandLabels(ctx, infos, playerBox, ringBox) {
  const avoidStatic = [MINIMAP_BOX, [978, 122, 1256, 226], [28, H - 108, W - 28, H - 24], [340, 122, 940, 180]];
  const target = infos.find((i) => i.isTarget);
  let targetBox = null;
  if (target && target.rx > 60 && target.p.x > 40 && target.p.x < W - 40) {
    const { lx, ly, box } = targetLabelPos(target, [playerBox, ringBox, ...avoidStatic].filter(Boolean));
    targetBox = box;
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, ly + (ly < target.mid.y ? 9 : -26)); ctx.lineTo(target.mid.x, target.mid.y + 6); ctx.stroke();
    plate(ctx, lx, ly, target.isl.name + ' · RUNWAY', '#ffe28a', 'rgba(10,16,34,0.88)', 21, 'center');
  }
  for (const info of infos) {
    if (info.isTarget || info.rx < 70) continue;
    // Pulau harus terlihat substansial: pusat di dalam frame dan elips
    // tidak terpotong tepi lebih dari 30px di sisi mana pun.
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
// Slot badge antrean: coba atas, atas-kanan, atas-kiri, kanan, kiri —
// pilih yang pertama bebas ring aktif + kolom termal utama dan di frame.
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
function ringDraw(ctx, plane, ring, idx, total, isNext, isQueueNext = false, avoidBoxes = []) {
  const p = project(plane, ring.x, ring.y, ring.alt);
  if (!p) return null;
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
  let badgeBox = null;
  if (isNext) {
    // Label RING di kanan ring + leader line: tidak menimpa pesawat (cacat 1),
    // tidak masuk zona HUD/banner atas.
    const lx = Math.min(p.x + rx + 26, W - 190), ly = p.y + 8;
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx - 6, ly - 8); ctx.lineTo(p.x + rx * 0.8, p.y); ctx.stroke();
    plate(ctx, lx, ly, 'RING ' + (idx + 1) + '/' + total, '#1a1206', '#ffcf3f', 26);
  } else if (isQueueNext) {
    // HANYA ring berikutnya yang ber-badge "→ RING n"; slotnya dipilih
    // bebas dari ring aktif + kolom termal agar tidak terpotong ring.
    const slot = queueBadgeSlot(p, rx, ry, avoidBoxes);
    badgeBox = slot.box;
    ctx.strokeStyle = 'rgba(255,233,176,0.85)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(slot.cx, slot.cy - 24); ctx.lineTo(p.x, p.y - ry * 0.7); ctx.stroke();
    plate(ctx, slot.cx, slot.cy, '→ RING ' + (idx + 1), '#ffe9b0', 'rgba(10,16,34,0.9)', 20, 'center');
  }
  // Ring antrean lain TANPA badge angka: cukup ring emas kecil redup,
  // agar klaster badge tidak berantakan di sekitar ring aktif.
  return { p, rx, ry, badgeBox };
}
// Proyeksi kolom termal + kotak kolomnya (untuk uji tumpang tindih).
function thermalProj(plane, th) {
  const base = project(plane, th.x, th.y, 0);
  const top = project(plane, th.x, th.y, 900);
  if (!base || !top || base.fwd > 14000) return null;
  const wTop = Math.max(10, th.r * top.scale), wBase = Math.max(14, th.r * base.scale);
  const halfW = Math.max(wBase, wTop) * 0.52;
  return { th, base, top, wTop, wBase, halfW, box: [base.x - halfW - 6, top.y - 6, base.x + halfW + 6, base.y + 6] };
}
// Slot label TERMAL: coba kanan/kiri/bawah kolom — pilih yang pertama
// bebas ring, rival, label pulau, badge, dan pesawat pemain.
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
  // Kolom spiral: yang utama kontras penuh; kolom lain digambar sangat
  // tipis tanpa panah/label agar klaster termal tidak berantakan.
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
    // Panah naik di tengah kolom utama; labelnya digambar pada pass
    // terakhir (thermalLabelDraw) agar tidak tertutup sayap rival.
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
  // Chase-view dari belakang-atas: badan gemuk meruncing (lebar maks
  // ±0.16×ukuran), sayap tebal berujung membulat dengan chord nyata,
  // canopy oval besar kontras, sirip ekor tegak jelas di belakang, dan
  // cakram prop kecil tembus pandang tepat di sumbu hidung (diameter
  // <=0.18×ukuran) — terbaca sebagai pesawat yang banking, bukan figur
  // tongkat berhalo. Rotasi roll + bayangan offset membuat banking jelas.
  const s = size / 100;
  // Bayangan offset di permukaan bawah (tidak ikut rotasi pesawat).
  ctx.fillStyle = 'rgba(10,20,40,0.25)';
  ctx.beginPath(); ctx.ellipse(x + size * 0.10, y + size * 0.40, size * 0.44, size * 0.065, roll * 0.35, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(roll);
  ctx.scale(s, s);
  const outline = 'rgba(24,18,28,0.38)';
  // Sayap utama tebal: chord pangkal 42, ujung membulat chord 16,
  // menyapu ringan ke belakang; sayap terangkat lebih terang.
  const wingHalf = (sign, light) => {
    ctx.fillStyle = colors.wing;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(sign * 88, -2);
    ctx.quadraticCurveTo(sign * 104, 2, sign * 102, 10);
    ctx.quadraticCurveTo(sign * 100, 17, sign * 88, 18);
    ctx.lineTo(sign * 20, 26);
    ctx.lineTo(0, 26);
    ctx.closePath(); ctx.fill();
    if (light) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(sign * 88, -2);
      ctx.quadraticCurveTo(sign * 102, 2, sign * 100, 9);
      ctx.lineTo(sign * 20, 6); ctx.lineTo(0, 6);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(30,10,20,0.20)';
      ctx.beginPath();
      ctx.moveTo(0, 8); ctx.lineTo(sign * 96, 10);
      ctx.quadraticCurveTo(sign * 100, 16, sign * 88, 18);
      ctx.lineTo(sign * 20, 26); ctx.lineTo(0, 26);
      ctx.closePath(); ctx.fill();
    }
    // Stripe ujung sayap + garis aileron.
    ctx.fillStyle = colors.nose;
    ctx.beginPath();
    ctx.moveTo(sign * 74, 0); ctx.lineTo(sign * 84, 2); ctx.lineTo(sign * 84, 16); ctx.lineTo(sign * 74, 15);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(24,18,28,0.30)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(sign * 30, 20); ctx.lineTo(sign * 86, 13); ctx.stroke();
  };
  wingHalf(-1, roll > 0);
  wingHalf(1, roll <= 0);
  ctx.strokeStyle = outline; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-102, 10); ctx.quadraticCurveTo(-104, 2, -88, -2); ctx.lineTo(88, -2);
  ctx.quadraticCurveTo(104, 2, 102, 10); ctx.quadraticCurveTo(100, 17, 88, 18);
  ctx.lineTo(20, 26); ctx.lineTo(-20, 26); ctx.lineTo(-88, 18);
  ctx.quadraticCurveTo(-100, 17, -102, 10);
  ctx.stroke();
  ctx.fillStyle = '#ff5544'; ctx.beginPath(); ctx.arc(-99, 10, 3.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#51ff7a'; ctx.beginPath(); ctx.arc(99, 10, 3.6, 0, 7); ctx.fill();
  // Stabilizer horizontal ekor: tebal, ujung membulat.
  ctx.fillStyle = colors.wing;
  ctx.beginPath();
  ctx.moveTo(-40, 40);
  ctx.quadraticCurveTo(-42, 34, -34, 33);
  ctx.lineTo(34, 33);
  ctx.quadraticCurveTo(42, 34, 40, 40);
  ctx.quadraticCurveTo(38, 46, 30, 46);
  ctx.lineTo(-30, 46);
  ctx.quadraticCurveTo(-38, 46, -40, 40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.stroke();
  // Badan gemuk meruncing: hidung menirus ke pangkal spinner (±9 unit),
  // terlebar di sayap (±16 unit = ±0.16×ukuran), menirus tumpul ke ekor
  // — ujung depan runcing ber-spinner terbaca HIDUNG, ujung belakang
  // tumpul ber-sirip terbaca EKOR.
  ctx.fillStyle = colors.body;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(9, -47, 12, -38);
  ctx.quadraticCurveTo(16.5, -16, 15, 6);
  ctx.quadraticCurveTo(13, 26, 8, 38);
  ctx.quadraticCurveTo(4, 45, 0, 45);
  ctx.quadraticCurveTo(-4, 45, -8, 38);
  ctx.quadraticCurveTo(-13, 26, -15, 6);
  ctx.quadraticCurveTo(-16.5, -16, -12, -38);
  ctx.quadraticCurveTo(-9, -47, 0, -48);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2.2; ctx.stroke();
  // Cowling hidung + garis panel mesin.
  ctx.fillStyle = colors.nose;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(9, -47, 12, -38);
  ctx.quadraticCurveTo(13, -33, 13, -29);
  ctx.lineTo(-13, -29);
  ctx.quadraticCurveTo(-13, -33, -12, -38);
  ctx.quadraticCurveTo(-9, -47, 0, -48);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(24,18,28,0.35)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-13, -29); ctx.lineTo(13, -29); ctx.stroke();
  // Spinner kerucut runcing di ujung hidung: penanda arah terbang.
  ctx.fillStyle = colors.nose;
  ctx.beginPath();
  ctx.moveTo(-6.5, -46);
  ctx.quadraticCurveTo(-3, -56, 0, -61);
  ctx.quadraticCurveTo(3, -56, 6.5, -46);
  ctx.quadraticCurveTo(0, -43, -6.5, -46);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 1.8; ctx.stroke();
  // Stripe badan + garis punggung.
  ctx.fillStyle = colors.wing;
  ctx.beginPath(); ctx.ellipse(0, 18, 13.5, 5.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, 34); ctx.quadraticCurveTo(1, 4, 0, -24); ctx.stroke();
  // Canopy oval besar kontras + rangka kaca.
  ctx.fillStyle = '#173a5e';
  ctx.beginPath(); ctx.ellipse(0, -14, 9.5, 16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath(); ctx.ellipse(0, -15, 7.5, 13.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.ellipse(-2.6, -20, 2.8, 5.5, -0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,94,0.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-7.5, -14); ctx.lineTo(7.5, -14); ctx.stroke();
  // Sirip ekor tegak: bilah LEBAR berujung membulat tumpul (bukan pasak
  // runcing — pasak terbaca hidung) di belakang stabilizer, dengan
  // garis rudder + stripe ujung sirip.
  ctx.fillStyle = colors.wing;
  ctx.beginPath();
  ctx.moveTo(-7, 27);
  ctx.quadraticCurveTo(-8, 40, -4, 47);
  ctx.quadraticCurveTo(0, 50.5, 4, 47);
  ctx.quadraticCurveTo(8, 40, 7, 27);
  ctx.quadraticCurveTo(0, 23, -7, 27);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.beginPath();
  ctx.moveTo(-5.6, 41);
  ctx.quadraticCurveTo(0, 50.5, 5.6, 41);
  ctx.quadraticCurveTo(0, 44.5, -5.6, 41);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, 29); ctx.lineTo(0, 45); ctx.stroke();
  // Cakram prop tembus pandang di pangkal spinner + hub: elips cukup
  // lebar untuk terbaca baling-baling di ujung hidung.
  ctx.fillStyle = 'rgba(240,245,255,0.26)';
  ctx.beginPath(); ctx.ellipse(0, -52, 13, 4.2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,245,255,0.4)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(0, -52, 13, 4.2, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = colors.nose;
  ctx.beginPath(); ctx.arc(0, -52, 3.2, 0, 7); ctx.fill();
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
// Pose pesawat pemain di layar (chase-view): pusat kiri-bawah, rotasi
// banking yang mengarahkan HIDUNG (spinner, ujung -y lokal) ke
// kanan-atas menuju ring — bukan menjauhinya. Rotasi = 0.30 + roll×0.85
// dibatasi [0.15, 0.85]: pada cover (roll 0.55) rotasi 0.77, hidung
// menunjuk kanan-atas searah ring; sayap tetap miring banking.
export const PLAYER_CX = 350, PLAYER_CY = 512, PLAYER_SIZE = 202;
export function playerScreen(state) {
  const rot = clamp(0.30 + state.plane.roll * 0.85, 0.15, 0.85);
  const s = PLAYER_SIZE / 100;
  const pt = (lx, ly) => {
    const x = lx * s, y = ly * s;
    return [PLAYER_CX + x * Math.cos(rot) - y * Math.sin(rot), PLAYER_CY + x * Math.sin(rot) + y * Math.cos(rot)];
  };
  const nose = pt(0, -61), tail = pt(0, 50);
  const pts = [[0, -61], [-104, 2], [104, 2], [-104, 18], [104, 18], [-42, 46], [42, 46], [0, 50], [-16, -16], [16, -16]].map(([lx, ly]) => pt(lx, ly));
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
// Ukuran rival perspektif: sebanding pesawat pemain (202 pada fwd 760),
// mengecil dengan jarak — rival jauh tidak lagi selalu 118px menimpa
// pulau/pesawat pemain.
export function rivalSize(rp) { return clamp(138000 / rp.fwd, 40, 118); }
function rivalBoxOf(state) {
  if (!state.rivalPos) return null;
  const rp = project(state.plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
  if (!rp || rp.fwd >= 9000) return null;
  const size = rivalSize(rp), s = size / 100;
  const pts = [[0, -61], [-104, 2], [104, 2], [-104, 18], [104, 18], [-42, 46], [42, 46], [0, 50]].map(([lx, ly]) => {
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
  const left = tps.filter((tp) => tp.base.x >= 290 && tp.base.x <= ringCx - 160 && tp.top.y >= 165)
    .sort((a, b) => a.base.fwd - b.base.fwd);
  if (left.length) return { primary: left[0], tps };
  return { primary: [...tps].sort((a, b) => a.base.fwd - b.base.fwd)[0], tps };
}
// Layout cover terhitung (kotak-kotak yang dipakai pass gambar): dipakai
// drawScene dan test agar assert tumpang tindih menguji kode yang sama.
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
    const rx = world.to.r * tp.scale, ry = rx * 0.30;
    const hillTop = project(plane, world.to.x, world.to.y, world.to.hill);
    const rawPeak = Math.min(hillTop ? hillTop.y : tp.y - ry * 1.6, tp.y - Math.max(66, ry * 2.1));
    const peakY = Math.min(Math.max(rawPeak, 150), tp.y - Math.max(40, ry * 1.25));
    targetProj = { x: tp.x, y: tp.y, rx, ry, fwd: tp.fwd, peakY };
    // Kotak visual pulau (bukit + pantai tengah) untuk uji rival.
    islandBox = [tp.x - rx * 0.78, peakY - 6, tp.x + rx * 0.78, tp.y + ry + 6];
    // Tiga kotak mengikuti bentuk bukit+elips (puncak sempit, tengah,
    // dasar lebar) agar uji rival tidak over-konservatif di sudut kosong.
    islandBoxes = [
      [tp.x - rx * 0.45, peakY - 4, tp.x + rx * 0.45, peakY + 34],
      [tp.x - rx * 0.72, tp.y - ry * 0.95, tp.x + rx * 0.72, tp.y + 2],
      [tp.x - rx, tp.y, tp.x + rx, tp.y + ry + 4],
    ];
    const rs = runwayScreen(plane, world.to, true, tp, rx);
    runwayLen = rs ? rs.len : 0;
    const mid = rs ? { x: (rs.a.x + rs.b.x) / 2, y: (rs.a.y + rs.b.y) / 2 } : tp;
    const info = { isl: world.to, isTarget: true, p: tp, rx, ry, mid, peakY };
    targetLabelBox = targetLabelPos(info, [playerBox, ringBox, MINIMAP_BOX, [978, 122, 1256, 226], [28, H - 108, W - 28, H - 24], [340, 122, 940, 180]].filter(Boolean)).box;
  }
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
      queueBadgeBox = queueBadgeSlot(qp, qrx, qry, [ringBox, thermalBox, targetLabelBox, playerBox].filter(Boolean)).box;
    }
  });
  const thermalLabelBox = primary
    ? thermalLabelSlot(primary, [ringBox, rivalBox, targetLabelBox, queueBadgeBox, playerBox, MINIMAP_BOX, ...queueBoxes].filter(Boolean)).box
    : null;
  // Kotak plate label RIVAL (di atas pesawat rival, sesuai drawPlane).
  let rivalLabelBox = null;
  if (state.rivalPos) {
    const rp2 = project(plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
    if (rp2 && rp2.fwd < 9000) {
      const sz = rivalSize(rp2);
      rivalLabelBox = [rp2.x - 105, rp2.y - sz * 0.72 - 28, rp2.x + 105, rp2.y - sz * 0.72 + 10];
    }
  }
  return {
    playerBox, rivalBox, rivalLabelBox, ringBox, ringProj, queueBadgeBox, queueProj, queueBoxes,
    targetLabelBox, targetProj, islandBox, islandBoxes, thermalBox, thermalLabelBox,
    playerNose: ps.nose, playerTail: ps.tail, playerRot: ps.rot, playerNoseDir: ps.noseDir,
    rivalRot: RIVAL_ROT, rivalNoseDir: [Math.sin(RIVAL_ROT), -Math.cos(RIVAL_ROT)],
    sun: world.route.night ? { x: SUN.x, y: 120, r: 26 } : { ...SUN },
    runwayLen,
    primaryThermal: primary ? primary.th : null,
    thermalProj: primary ? { bx: primary.base.x, by: primary.base.y, ty: primary.top.y, fwd: primary.base.fwd } : null,
    minimapBox: MINIMAP_BOX,
    targetLabelText: world.to.name + ' · RUNWAY',
    thermalCount: tps.length,
  };
}
export function drawScene(ctx, state) {
  const { plane, world, ringIdx, t } = state;
  sky(ctx, world.route.night);
  sea(ctx, plane);
  const layout = coverLayout(state);
  // Urutkan pulau jauh->dekat; label digambar pada pass terakhir.
  const islands = [...state.islands].sort((a, b) => Math.hypot(b.x - plane.x, b.y - plane.y) - Math.hypot(a.x - plane.x, a.y - plane.y));
  const infos = [];
  for (const isl of islands) {
    const info = island(ctx, plane, isl, isl.id === world.to.id);
    if (info) infos.push(info);
  }
  // Termal: satu kolom utama mencolok; kolom lain sangat tipis tanpa
  // label, dan kolom tipis yang menempel kolom utama disembunyikan.
  const { primary, tps } = pickPrimaryThermal(state, layout.ringBox);
  for (const tp of tps) {
    if (primary && tp.th === primary.th) continue;
    if (primary && Math.abs(tp.base.x - primary.base.x) < 100) continue;
    thermalDraw(ctx, plane, tp.th, t, 'faint');
  }
  if (primary) thermalDraw(ctx, plane, primary.th, t, 'primary');
  stormDraw(ctx, plane, world.front, t);
  // Ring antrean dulu (badge hanya ring berikutnya), ring aktif terakhir.
  world.rings.forEach((ring, i) => {
    if (i > ringIdx) ringDraw(ctx, plane, ring, i, world.rings.length, false, i === ringIdx + 1, [layout.ringBox, layout.thermalBox, layout.targetLabelBox, layout.playerBox].filter(Boolean));
  });
  if (ringIdx < world.rings.length) ringDraw(ctx, plane, world.rings[ringIdx], ringIdx, world.rings.length, true);
  // Rival ghost: hidung searah rute (kanan-atas), tidak menutupi ring.
  if (state.rivalPos) {
    const rp = project(plane, state.rivalPos.x, state.rivalPos.y, state.rivalPos.alt);
    if (rp && rp.fwd < 9000) drawPlane(ctx, rp.x, rp.y, rivalSize(rp), RIVAL_ROT, { body: '#ff7ab0', wing: '#d64f8e', nose: '#ffe0f0' }, 'RIVAL ' + (world.rival ? world.rival.name : ''));
  }
  // Pesawat pemain: di sepertiga kiri-bawah, banking dengan hidung
  // menghadap kanan-atas menuju ring emas di tengah-kanan frame.
  if (state.camera === 'cockpit') cockpit(ctx, plane);
  else {
    const shake = plane.shake > 0 ? Math.sin(t * 40) * 3 * plane.shake : 0;
    const ps = playerScreen(state);
    drawPlane(ctx, ps.cx + shake, ps.cy, ps.size, ps.rot, { body: '#ff9a3c', wing: '#e56b1f', nose: '#fff3c4' }, null);
  }
  // Pass label terakhir: label pulau + label termal digambar di atas
  // pesawat/rival agar tidak pernah tertutup sayap.
  const targetBox = drawIslandLabels(ctx, infos, layout.playerBox, layout.ringBox);
  if (primary) {
    thermalLabelDraw(ctx, primary, [layout.ringBox, layout.rivalBox, targetBox || layout.targetLabelBox, layout.queueBadgeBox, layout.playerBox, MINIMAP_BOX, ...layout.queueBoxes].filter(Boolean));
  }
}
export { plate };
