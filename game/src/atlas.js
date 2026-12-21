// Atlas Fajar: codex kartu rute, pesawat, landmark, dan kartu sistem
// (termal, terrain warning, medali, duel) — data untuk layar Atlas.
// Layar Atlas menampilkan seluruhnya: 24 slip rute, 12 slip pesawat
// (cruise/stall/kargo), dan 10 chip landmark bernama per pulau.
import { ROUTES, AIRCRAFT, ISLANDS, GOALS, CHAPTERS, islandById } from './routes.js';

export function routeCards() {
  return ROUTES.map((r) => ({
    title: 'Rute ' + String(r.n).padStart(2, '0') + ' · ' + r.name,
    line1: islandById(r.from).name.replace('Pulau ', '') + ' → ' + islandById(r.to).name.replace('Pulau ', ''),
    line2: GOALS[r.goal].name + (r.variantOf ? ' · varian ' + r.variantOf.replace('rute-', '') : ' · goal penuh'),
    line3: r.rings + ' ring · angin ' + r.windKt + ' kt' + (r.cargoKg ? ' · kargo ' + r.cargoKg + ' kg' : '') + (r.night ? ' · malam' : ''),
    chapter: r.chapter, goal: r.goal,
  }));
}
export function aircraftCards() {
  return AIRCRAFT.map((a) => ({
    title: a.name,
    line1: 'Cruise ' + a.cruiseKt + ' kt · max ' + a.maxKt + ' kt',
    line2: 'Stall ' + a.stallKt + ' kt · kargo ' + a.cargo + ' kg',
    line3: a.note,
    bars: {
      speed: Math.round((a.maxKt - 100) / 18),
      agility: Math.round(a.agility * 4),
      fuel: Math.round(a.fuel / 28),
      cargo: Math.round(a.cargo / 110),
    },
  }));
}
export function landmarkCards() {
  return ISLANDS.map((i) => ({
    title: i.landmark,
    line1: i.name,
    line2: 'Bukit ' + i.hill + ' m · runway ' + i.runway.length + ' m',
    line3: 'Heading runway ' + Math.round(i.runway.heading * 180 / Math.PI) + '°',
  }));
}
export function systemCards() {
  return [
    { title: 'TERMAL FAJAR', line1: 'Kolom spiral naik 2.6–4.2 m/s', line2: 'Terbang menembus = lift gratis', line3: 'Hemat fuel di rute Thermal Climb' },
    { title: 'TERRAIN WARNING', line1: 'GPWS memindai bukit 24 dtk ke depan', line2: 'CAUTION <160 m · WARNING <60 m', line3: 'Naik atau belok sebelum terlambat' },
    { title: 'MEDALI + APPROACH', line1: 'EMAS ≥2600 · PERAK ≥1900', line2: 'PERUNGGU ≥1200 · Approach A/B/C', line3: 'Crash: tanpa medali, paket rusak +400' },
    { title: 'CARGO DROP + DUEL', line1: 'Space: lepas paket parasut ke zona drop', line2: 'Bullseye +300 · zona +180 · dekat +60', line3: 'Duel rival: menang = +350 poin verdict' },
  ];
}
// Kartu 12 pola goal (untuk halaman Atlas & referensi judge).
export function goalCards() {
  return Object.entries(GOALS).map(([key, g]) => {
    const full = ROUTES.find((r) => r.goal === key && !r.variantOf);
    const variant = ROUTES.find((r) => r.goal === key && r.variantOf);
    return {
      title: g.name.toUpperCase(), key,
      line1: g.desc,
      line2: 'Penuh: Rute ' + String(full.n).padStart(2, '0') + ' · Varian: Rute ' + String(variant.n).padStart(2, '0'),
      line3: CHAPTERS[full.chapter - 1],
    };
  });
}
export function routesByChapter() {
  return CHAPTERS.map((name, i) => ({ name, routes: routeCards().filter((c) => c.chapter === i + 1) }));
}
export function atlasSummary() {
  return {
    routes: routeCards().length, aircraft: aircraftCards().length,
    landmarks: landmarkCards().length, systems: systemCards().length,
    chapters: CHAPTERS,
    fullGoals: ROUTES.filter((r) => !r.variantOf).length,
    variants: ROUTES.filter((r) => r.variantOf).length,
  };
}
