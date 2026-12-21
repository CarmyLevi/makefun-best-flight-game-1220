// Cargo drop: Space lepas parasut, fisika + skor zona. Murni, deterministik.
import { windVector } from './weather.js';
import { clamp } from './random.js';

// Satu paket = 60 kg. Pesawat membawa beberapa paket; melepas satu
// paket mengurangi cargoKg sehingga stallSpeed (flight-model) turun.
export const PACKET_KG = 60;
// Kecepatan turun terminal parasut (m/s) setelah kanopi terbuka.
export const CHUTE_SINK = 5.5;

// Zona drop di pulau tujuan: lingkaran di samping runway (offset tegak
// lurus heading runway), radius 180 m, bullseye di 35% radius.
export function makeDropZone(island) {
  const rw = island.runway;
  const px = -Math.sin(rw.heading), py = Math.cos(rw.heading);
  return {
    x: Math.round(island.x + px * 520),
    y: Math.round(island.y + py * 520),
    r: 180,
    islandId: island.id,
    name: 'ZONA DROP ' + island.name.replace('Pulau ', '').toUpperCase(),
  };
}

// Lepas satu paket dari pesawat: kargo mewarisi posisi + kecepatan
// pesawat, cargoKg pesawat berkurang satu paket (efek ke stall speed).
export function releaseCargo(plane, zone) {
  const kg = Math.min(PACKET_KG, plane.cargoKg > 0 ? plane.cargoKg : PACKET_KG);
  plane.cargoKg = Math.max(0, (plane.cargoKg || 0) - kg);
  return {
    x: plane.x, y: plane.y, alt: plane.alt,
    vx: Math.cos(plane.heading) * plane.speed,
    vy: Math.sin(plane.heading) * plane.speed,
    vz: 0, kg, zone,
    t: 0, landed: false, deployed: false,
    releaseAlt: plane.alt, releaseX: plane.x, releaseY: plane.y,
  };
}

// Langkah fisika: 0–0.7 dtk jatuh teredam, lalu terminal + drift angin.
export function stepCargo(cargo, wind, dt) {
  if (cargo.landed) return cargo;
  cargo.t += dt;
  const wv = wind ? windVector(wind, cargo.t) : { x: 0, y: 0 };
  if (cargo.t < 0.7) {
    cargo.vz -= 9.81 * 0.42 * dt;
  } else {
    cargo.deployed = true;
    cargo.vz += (-CHUTE_SINK - cargo.vz) * Math.min(1, dt * 2.2);
  }
  const dragK = Math.min(1, dt * (cargo.deployed ? 0.9 : 0.25));
  cargo.vx += (wv.x - cargo.vx) * dragK;
  cargo.vy += (wv.y - cargo.vy) * dragK;
  cargo.x += cargo.vx * dt;
  cargo.y += cargo.vy * dt;
  cargo.alt += cargo.vz * dt;
  if (cargo.alt <= 0) { cargo.alt = 0; cargo.landed = true; cargo.vz = 0; }
  return cargo;
}

// Jumlah paket yang masih di pesawat dari cargoKg (untuk chip HUD
// "KARGO n PAKET · SPACE LEPAS" — angka dari state asli, bukan teks).
export function packetsAboard(plane) {
  return Math.max(0, Math.round((plane.cargoKg || 0) / PACKET_KG));
}

// Staging: lepas T dtk sebelum posisi staged (busur banking asli), step fisika.
export function stageCargoDrop(plane, zone, wind, T = 6) {
  const omega = Math.tan(plane.roll || 0) * 9.81 / Math.max(plane.speed, 12) * 0.62;
  const dH = omega * T;
  const releaseHeading = plane.heading - dH;
  const dirR = { x: Math.cos(releaseHeading), y: Math.sin(releaseHeading) };
  const perpR = { x: -Math.sin(releaseHeading), y: Math.cos(releaseHeading) };
  let disp;
  if (Math.abs(omega) > 0.005) {
    const R = plane.speed / omega;
    disp = {
      x: R * Math.sin(dH) * dirR.x + R * (1 - Math.cos(dH)) * perpR.x,
      y: R * Math.sin(dH) * dirR.y + R * (1 - Math.cos(dH)) * perpR.y,
    };
  } else {
    disp = { x: dirR.x * plane.speed * T, y: dirR.y * plane.speed * T };
  }
  const ghost = {
    x: plane.x - disp.x, y: plane.y - disp.y,
    alt: plane.alt, heading: releaseHeading, speed: plane.speed,
    cargoKg: (plane.cargoKg || 0) + PACKET_KG,
  };
  const cargo = releaseCargo(ghost, zone);
  const dt = 1 / 30;
  const steps = Math.round(T / dt);
  for (let i = 0; i < steps && !cargo.landed; i++) stepCargo(cargo, wind, dt);
  cargo.releaseHeading = releaseHeading;
  cargo.stageT = T;
  return cargo;
}

// Skor dari jarak ke pusat: bullseye 300, zona 180, dekat 60, meleset 0.
export function scoreDrop(cargo, zone) {
  const dist = Math.hypot(cargo.x - zone.x, cargo.y - zone.y);
  if (dist <= zone.r * 0.35) return { points: 300, tier: 'bullseye', dist };
  if (dist <= zone.r) return { points: 180, tier: 'zona', dist };
  if (dist <= zone.r * 2.2) return { points: 60, tier: 'dekat', dist };
  return { points: 0, tier: 'meleset', dist };
}
