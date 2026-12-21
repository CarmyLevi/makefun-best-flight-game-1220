# LANGIT FAJAR — Dawn Courier of the Archipelago: 12 Pesawat, 24 Rute Kurir Fajar, Terrain Warning, Medali Verdict

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/CarmyLevi/makefun-best-flight-game-1220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/CarmyLevi/makefun-best-flight-game-1220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Flight game kurir fajar di atas kepulauan dawn keemasan–merah muda · chase-view + cockpit · 12 pesawat bernama · 24 rute campaign 3 bab (12 pola goal berlogika penuh: ring run, kargo berat yang menaikkan stall, foto landmark, balap ghost, storm dodge di front bergerak, pos malam bersuar, rescue laut, terrain hugger, thermal climb, precision landing, dawn deadline, duel ace — plus 12 varian parameter berlabel jujur) · terrain warning GPWS (CAUTION/WARNING + clearance) · medali verdict EMAS/PERAK/PERUNGGU + Ring Sempurna/Sentuhan Emas/Terrain Aman · countdown misi besar · gust crosswind · kolom termal spiral berlabel · duel rival ghost scoreboard · Daily Route + Endless Sky · Atlas Fajar codex · verdict breakdown menjumlah persis + replay log**

LANGIT FAJAR adalah game terbang original: kamu kurir udara yang mengantar
paket, obat, dan surat antar 10 pulau bernama (Fajar, Sriti, Kala, Mira,
Tala, Wira, Luma, Dara, Sinta, Ombak) saat matahari terbit. Terbang dengan
throttle dan disiplin belok: menanjak menguras kecepatan, pitch berlebihan
di kecepatan rendah memicu stall, kargo berat menaikkan stall speed, boost
membakar bahan bakar, front badai bergerak memberi damage dan turbulensi,
gust crosswind menggoyang approach, dan GPWS memperingatkan bukit pulau
sebelum kamu menabraknya. Setiap rute mengikuti ring emas berurutan menuju
runway tujuan; HUD menampilkan altitude, speed, heading, fuel, countdown,
skor, peringatan terrain, dan minimap. Touchdown dinilai dari sink rate,
alignment, offset lateral, dan crosswind — mulus, keras, atau crash —
lalu verdict menjumlahkan breakdown-nya persis dan menganugerahkan medali
untuk pendaratan yang selamat — pesawat yang jatuh pulang tanpa medali.

## Yang ada di dalam game

- **Flight core murni**: throttle→speed, pitch/roll→climb/turn, stall
  (hidung jatuh + peringatan), overspeed shake + damage, flaps menurunkan
  stall speed, fuel terbakar (boost lebih boros), damage badan.
- **Cuaca hidup**: angin dasar + gust crosswind berkala, front badai yang
  bergerak melintasi peta, kolom termal pagi dengan lift sungguhan.
- **Terrain warning GPWS**: memindai bukit 8/16/24 detik di depan;
  CAUTION di bawah 160 m clearance, WARNING di bawah 60 m.
- **12 pola goal penuh + 12 varian**: dilabeli jujur di Atlas Fajar.
- **Medali verdict**: EMAS ≥2600, PERAK ≥1900, PERUNGGU ≥1200, plus
  medali khusus Ring Sempurna, Sentuhan Emas, Terrain Aman. Crash tidak
  menerima medali ("Tanpa medali — pesawat jatuh") dan pengantaran
  dasarnya turun jadi +400 karena paket rusak.
- **Mode**: Campaign 24 rute (3 bab), Daily Route (seed tanggal),
  Endless Sky (leg berurutan, angin naik).
- **Kamera**: chase-view perspektif belakang-atas (sayap sisi bank
  ter-foreshorten, bayangan pesawat di air sebagai bukti ketinggian,
  hidung segaris ring + garis panduan berpanah) + cockpit windshield
  dial besar altimeter/airspeed/heading/fuel, readout digital,
  lampu STALL/FLAPS/BOOST/GEAR, runway trapesium + PAPI.
- **Suar emas tujuan**: pulau tujuan menyalakan beacon emas berhalo
  dengan berkas sapuan — penanda visual pulau runway dari kejauhan,
  terbaca di downscale.
- **Cargo drop**: Space melepas paket parasut 60 kg — fisika parasut
  (deploy, turun terminal, drift crosswind) menuju zona drop pulau
  tujuan; bullseye +300, zona +180, dekat +60. Melepas paket
  mengurangi cargoKg sehingga stall speed turun.
- **Approach grade**: deviasi glidepath (sink + lateral + alignment)
  + crosswind menghasilkan grade A/B/C — chip besar di HUD
  ("APPROACH C · GLIDE OK · XW 6 kt" di tengah rute, A di final
  approach cockpit/verdict), masuk breakdown skor secara jujur
  (A +400, B +250, C +100).

## Kontrol

- Enter: terbang · W/S: throttle · panah/mouse: steer
- Space: lepas kargo parasut · Shift: boost · F: flaps
- C: kamera chase/cockpit · P: pause · A: Atlas
- 1/2/3: mode · Tab: ganti pesawat · R: rute berikutnya · G: autopilot bantu

## Screenshot

| File | Isi |
|---|---|
| `screenshots/1-cover.jpg` | Chase-view perspektif + bayangan di air: pesawat segaris ring, pulau Fajar utuh dengan suar emas + runway trapesium + PAPI, kargo parasut ke zona drop, TERRAIN WARNING, chip APPROACH grade asli |
| `screenshots/2-cockpit.jpg` | Cockpit final approach: runway trapesium besar + PAPI di atas panel, dial + digital besar, plate APPROACH A · GLIDE OK, ring terakhir |
| `screenshots/3-atlas.jpg` | Atlas Fajar: kartu sistem besar berangka kunci (termal/terrain/medali+approach/cargo+duel), 24 rute, 12 pesawat, 10 landmark |
| `screenshots/4-verdict.jpg` | Verdict mulus vs crash: SKOR + medali besar, baris APPROACH A tersorot, breakdown menjumlah persis, replay log |

## Menjalankan

Game statis offline (canvas 2D, tanpa network): buka `game/index.html`
di browser, atau `node serve.ts` lalu http://localhost:8080.
Entry make.fun: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
menulis `out/dossier.json`.
