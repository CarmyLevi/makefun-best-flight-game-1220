// LANGIT FAJAR — loop utama: mode Campaign/Daily/Endless, input keyboard +
// mouse, kamera chase/cockpit, pause, Atlas, verdict. Static, tanpa network.
import { ROUTES, AIRCRAFT, ISLANDS, buildRouteWorld, simulateRoute, dailyRoute, endlessLeg, routeById } from './routes.js';
import { makePlane, stepPlane, autopilotInput } from './flight-model.js';
import { terrainWarning } from './terrain-warning.js';
import { rivalAt } from './rivals.js';
import { drawScene, W, H } from './render.js';
import { drawHud, drawTitle, drawAtlas, drawVerdict } from './hud.js';
import { stageShot, SHOT_SEED } from './shots.js';
import { initSound, engineSound, ringSound, warnSound, stallSound, landSound, stopEngine, thermalSound, medalSound } from './sound-synth.js';
import { gradeLanding, approachGrade } from './flight-model.js';
import { releaseCargo, stepCargo, scoreDrop, packetsAboard, PACKET_KG } from './cargo-drop.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const s = stageShot(shot);
  if (shot === 'cover' && s) { drawScene(ctx, s); drawHud(ctx, s); }
  else if (shot === 'cockpit' && s) { drawScene(ctx, s); }
  else if (shot === 'title' && s) drawTitle(ctx, s);
  else if (shot === 'atlas') drawAtlas(ctx);
  else if (shot === 'verdict' && s) drawVerdict(ctx, s.good, s.bad);
  status.textContent = 'shot ' + shot + ' staged';
} else {
  startGame();
}

function startGame() {
  let screen = 'title'; // title | flying | atlas | verdict
  let modeIdx = 0, aircraftIdx = 5, routeIdx = 6, leg = 0;
  let plane = null, world = null, ringIdx = 0, score = 0, paused = false;
  let cargos = [], dropScore = 0;
  let camera = 'chase', lastVerdict = null, warnCooldown = 0, mouseSteer = null;
  const keys = {};
  const todayStr = new Date().toISOString().slice(0, 10);

  function currentRoute() {
    if (modeIdx === 1) return dailyRoute(todayStr).route;
    if (modeIdx === 2) return endlessLeg(leg, SHOT_SEED);
    return ROUTES[routeIdx % ROUTES.length];
  }
  function beginFlight() {
    initSound();
    const route = currentRoute();
    world = buildRouteWorld(route, SHOT_SEED + route.n);
    plane = makePlane(AIRCRAFT[aircraftIdx], { x: world.from.x, y: world.from.y, alt: 0, heading: world.from.runway.heading, speed: 0 });
    // Paket parasut: rute kargo membawa sesuai cargoKg rute; rute lain
    // tetap membawa 2 paket drop (60 kg/paket) untuk zona drop tujuan.
    plane.cargoKg = Math.max(route.cargoKg, 2 * PACKET_KG);
    cargos = []; dropScore = 0;
    ringIdx = 0; score = 0; paused = false; screen = 'flying';
    status.textContent = 'Rute ' + route.name + ' dimulai';
  }
  function finishFlight() {
    stopEngine();
    const sim = simulateRoute(world.route, AIRCRAFT[aircraftIdx], SHOT_SEED + world.route.n);
    lastVerdict = sim;
    screen = 'verdict';
    landSound(sim.verdict.grade);
    medalSound(sim.verdict.medal.name);
    status.textContent = 'Verdict: skor ' + sim.verdict.total + ' medali ' + sim.verdict.medal.name;
  }
  addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    const k = e.key.toLowerCase();
    if (k === 'enter') {
      if (screen === 'title') beginFlight();
      else if (screen === 'verdict') { routeIdx++; leg++; beginFlight(); }
    } else if (k === 'tab') { e.preventDefault(); aircraftIdx = (aircraftIdx + 1) % AIRCRAFT.length; }
    else if (k === '1') modeIdx = 0; else if (k === '2') modeIdx = 1; else if (k === '3') modeIdx = 2;
    else if (k === 'r' && screen === 'title') routeIdx = (routeIdx + 1) % ROUTES.length;
    else if (k === 'a') screen = screen === 'atlas' ? (plane && !plane.landed ? 'flying' : 'title') : 'atlas';
    else if (k === 'c') camera = camera === 'chase' ? 'cockpit' : 'chase';
    else if (k === ' ' && screen === 'flying' && plane && plane.airborne && packetsAboard(plane) > 0) {
      e.preventDefault();
      cargos.push(releaseCargo(plane, world.dropZone));
      status.textContent = 'Kargo dilepas — ' + packetsAboard(plane) + ' paket tersisa';
    }
    else if (k === 'p') paused = !paused;
    else if (k === 'escape') { screen = 'title'; stopEngine(); }
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseSteer = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 };
  });
  canvas.addEventListener('pointerdown', () => { initSound(); if (screen === 'title') beginFlight(); });

  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min(0.05, (now - last) / 1000); last = now;
    if (screen === 'title') { drawTitle(ctx, { islands: ISLANDS, modeIdx, aircraftIdx }); return; }
    if (screen === 'atlas') { drawAtlas(ctx); return; }
    if (screen === 'verdict' && lastVerdict) {
      const bad = simulateRoute(lastVerdict.route, AIRCRAFT[aircraftIdx], SHOT_SEED + lastVerdict.route.n, { reckless: true });
      drawVerdict(ctx, lastVerdict, bad); return;
    }
    if (!plane || !world) return;
    if (!paused) {
      acc += dtReal;
      const dt = 1 / 60;
      while (acc >= dt) {
        acc -= dt;
        stepLive(dt);
        if (plane.landed) { finishFlight(); return; }
      }
    }
    const tw = terrainWarning(plane, world.terrainAt);
    const rivalPos = world.rival ? rivalAt(world.rival, plane.time) : null;
    const nextRing = world.rings[ringIdx];
    const dRw = Math.hypot(world.to.x - plane.x, world.to.y - plane.y);
    const landingNow = (!nextRing && dRw < 2400 && plane.airborne)
      ? gradeLanding(plane, { runway: world.runway, wind: world.wind }) : null;
    const approachInfo = landingNow ? approachGrade(landingNow) : null;
    const state = {
      plane, world, islands: ISLANDS, ringIdx, score, t: plane.time,
      countdown: world.route.timeLimit - plane.time, terrainWarn: tw, rivalPos, camera, approachInfo,
      cargos, cargoPackets: packetsAboard(plane),
      nextDist: nextRing ? Math.hypot(nextRing.x - plane.x, nextRing.y - plane.y) : dRw,
    };
    drawScene(ctx, state);
    drawHud(ctx, state);
    if (paused) {
      ctx.fillStyle = 'rgba(8,14,30,0.7)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 54px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSE — P untuk lanjut', W / 2, H / 2);
    }
  }
  function stepLive(dt) {
    const env = { wind: world.wind, front: world.front, thermals: world.thermals, terrainAt: world.terrainAt, runway: world.runway };
    let input;
    if (!plane.airborne) {
      input = { throttleDelta: keys['w'] ? 1.8 : keys['s'] ? -1.8 : 0, pitchIn: keys['arrowup'] ? 0.8 : 0, rollIn: 0 };
    } else {
      const rollIn = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] ? 1 : 0) + (mouseSteer ? mouseSteer.x * 0.7 : 0);
      const pitchIn = (keys['arrowup'] ? 0.8 : 0) - (keys['arrowdown'] ? 0.8 : 0) - (mouseSteer ? mouseSteer.y * 0.5 : 0);
      input = {
        throttleDelta: keys['w'] ? 1.6 : keys['s'] ? -1.6 : 0,
        pitchIn: Math.max(-1, Math.min(1, pitchIn)),
        rollIn: Math.max(-1, Math.min(1, rollIn)),
        boost: !!keys['shift'], flaps: !!keys['f'],
      };
      if (keys['g']) { // autopilot bantu (tombol G)
        const target = world.rings[ringIdx] || { x: world.to.x, y: world.to.y, alt: 0 };
        input = autopilotInput(plane, target, { approach: ringIdx >= world.rings.length });
      }
    }
    stepPlane(plane, input, env, dt);
    // Kargo parasut live: step fisika, skor zona saat mendarat.
    for (const cargo of cargos) {
      const wasLanded = cargo.landed;
      stepCargo(cargo, world.wind, dt);
      if (!wasLanded && cargo.landed) {
        const sc = scoreDrop(cargo, world.dropZone);
        dropScore += sc.points; score += sc.points;
        status.textContent = 'Kargo ' + sc.tier + ' +' + sc.points + ' (jarak ' + Math.round(sc.dist) + ' m)';
      }
    }
    engineSound(plane.throttle, plane.speed / 0.514);
    if (ringIdx < world.rings.length) {
      const ring = world.rings[ringIdx];
      const d3 = Math.hypot(Math.hypot(ring.x - plane.x, ring.y - plane.y), plane.alt - ring.alt);
      if (d3 < 330) {
        ringIdx++; score += 200; ringSound();
        status.textContent = 'Ring ' + ringIdx + '/' + world.rings.length;
      }
    }
    if (plane.thermalLift > 1 && warnCooldown <= 0) { thermalSound(); warnCooldown = 3; }
    warnCooldown -= dt;
    const tw = terrainWarning(plane, world.terrainAt);
    if (tw.level === 'warning' && warnCooldown <= 0) { warnSound(); warnCooldown = 2.2; }
    if (plane.stalled && warnCooldown <= 0) { stallSound(); warnCooldown = 1.4; }
  }
  requestAnimationFrame(frame);
}
