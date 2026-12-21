// Model terbang murni: fisika, stall, grading, approach grade, autopilot.
import { clamp, wrapAngle } from './random.js';
import { windVector, crosswindKt, stormIntensityAt, thermalLiftAt } from './weather.js';

export const KT = 0.514; // m/s per knot

export function makePlane(aircraft, start) {
  return {
    aircraft, x: start.x, y: start.y, alt: start.alt ?? 0,
    heading: start.heading ?? 0, speed: start.speed ?? 0, // m/s
    pitch: 0, roll: 0, throttle: 0, boost: false, flaps: false,
    fuel: aircraft.fuel, damage: 0, airborne: (start.alt ?? 0) > 5,
    stalled: false, overspeed: false, shake: 0, sinkRate: 0,
    cargoKg: 0, landed: false, crashed: false, time: 0,
    events: [],
  };
}
// Kecepatan stall naik dengan kargo berat; flaps menurunkannya.
export function stallSpeed(plane) {
  const base = plane.aircraft.stallKt * KT;
  const cargoFactor = 1 + plane.cargoKg / 900;
  const flapFactor = plane.flaps ? 0.82 : 1;
  return base * cargoFactor * flapFactor;
}
export function maxSpeed(plane) { return plane.aircraft.maxKt * KT * (plane.boost ? 1.22 : 1); }

// Satu langkah fisika. input: {throttleDelta, pitchIn, rollIn, boost, flaps}
export function stepPlane(plane, input, env, dt) {
  const a = plane.aircraft;
  plane.time += dt;
  plane.throttle = clamp(plane.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  plane.boost = !!input.boost && plane.fuel > 0;
  plane.flaps = !!input.flaps;
  const wind = env.wind ? windVector(env.wind, plane.time) : { x: 0, y: 0, speed: 0 };
  const storm = stormIntensityAt(env.front, plane.time, plane.x, plane.y);
  const th = thermalLiftAt(env.thermals, plane.x, plane.y, plane.alt);

  // Kecepatan: thrust vs drag; menanjak menguras, menukik menambah.
  const thrust = plane.throttle * a.thrust * (plane.boost ? 1.45 : 1);
  const dragK = a.drag * (plane.flaps ? 1.35 : 1) * (1 + plane.cargoKg / 2600);
  const accel = thrust - dragK * plane.speed * plane.speed * 0.0045 - Math.sin(plane.pitch) * 9.81 * 0.55;
  plane.speed = clamp(plane.speed + accel * dt, 0, maxSpeed(plane) * 1.35);

  // Pitch/roll menuju input dengan respons pesawat.
  const pitchTarget = clamp((input.pitchIn || 0), -1, 1) * 0.42;
  const rollTarget = clamp((input.rollIn || 0), -1, 1) * 0.85;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 3.2 * a.agility);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.6 * a.agility);

  // Stall: pitch menanjak di bawah stall speed -> hidung jatuh.
  const vs = stallSpeed(plane);
  plane.stalled = plane.airborne && plane.speed < vs && plane.pitch > 0.06;
  if (plane.stalled) {
    plane.pitch -= dt * 1.4;
    plane.events.push('STALL');
  }
  plane.overspeed = plane.speed > a.maxKt * KT * 1.04;
  plane.shake = plane.overspeed ? 1 : storm * 0.8;
  if (plane.overspeed) plane.damage = clamp(plane.damage + dt * 1.6, 0, 100);

  // Belok dari roll; angin mendorong posisi.
  const turnRate = plane.airborne ? Math.tan(plane.roll) * 9.81 / Math.max(plane.speed, 12) * 0.62 : 0;
  plane.heading = wrapAngle(plane.heading + turnRate * dt);
  const vx = Math.cos(plane.heading) * plane.speed + wind.x;
  const vy = Math.sin(plane.heading) * plane.speed + wind.y;
  plane.x += vx * dt; plane.y += vy * dt;

  // Vertikal: lift dari pitch & kecepatan + termal - gravitasi saat stall.
  let climb = Math.sin(plane.pitch) * plane.speed * (plane.flaps ? 1.12 : 1);
  if (plane.stalled) climb -= 7.5;
  climb += th.lift;
  if (storm > 0) climb += Math.sin(plane.time * 7.3) * storm * 2.4;
  plane.sinkRate = -climb;
  plane.alt += climb * dt;

  // Fuel: boost jauh lebih boros; kargo menambah konsumsi.
  const burn = plane.throttle * (plane.boost ? 2.6 : 1) * (1 + plane.cargoKg / 1800) * dt * 0.16;
  plane.fuel = clamp(plane.fuel - burn, 0, a.fuel);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Badai: damage + turbulensi.
  if (storm > 0.05 && plane.airborne) {
    plane.damage = clamp(plane.damage + storm * 2.4 * dt, 0, 100);
    plane.roll += Math.sin(plane.time * 11.7) * storm * dt * 0.9;
  }
  plane.thermal = th.thermal; plane.thermalLift = th.lift; plane.storm = storm;

  // Touchdown hanya setelah lifted dan turun.
  const ground = env.terrainAt ? env.terrainAt(plane.x, plane.y) : 0;
  if (!plane.airborne && plane.speed > vs * 1.08 && plane.pitch > 0.08) plane.airborne = true;
  if (plane.airborne && plane.alt > ground + 6) plane.lifted = true;
  if (plane.airborne && plane.lifted && plane.alt <= ground + 0.5 && plane.sinkRate > -1) {
    plane.alt = ground;
    return touchdown(plane, env);
  }
  if (plane.alt < ground) plane.alt = ground;
  return null;
}

// Grading touchdown -> mulus/keras/crash + crosswindKt asli.
export function gradeLanding(plane, env) {
  const sink = Math.max(0, plane.sinkRate);
  const rw = env.runway;
  // Runway bisa dipakai dua arah: alignment diukur ke arah terdekat.
  const alignErr = rw ? Math.min(Math.abs(wrapAngle(plane.heading - rw.heading)), Math.abs(wrapAngle(plane.heading - rw.heading - Math.PI))) * 180 / Math.PI : 90;
  const latErr = rw ? Math.abs(lateralOffset(plane, rw)) : 999;
  const xw = env.wind ? Math.abs(crosswindKt(env.wind, plane.time, plane.heading)) : 0;
  let grade = 'mulus';
  if (sink > 9 || alignErr > 32 || latErr > 260 || plane.speed < stallSpeed(plane) * 0.7) grade = 'crash';
  else if (sink > 4.2 || alignErr > 14 || latErr > 90 || xw > 17) grade = 'keras';
  return { grade, sink, alignErr, latErr, crosswindKt: xw, speedKt: plane.speed / KT };
}
// Approach A/B/C dari deviasi glidepath + crosswind; glideOk = sink sehat.
export function approachGrade(info) {
  const sink = Math.max(0, info.sink || 0);
  const latErr = Math.abs(info.latErr || 0);
  const alignErr = Math.abs(info.alignErr || 0);
  const xw = Math.abs(info.crosswindKt || 0);
  // Sink di bawah ideal (greaser) dihukum 0.35x saja.
  const sinkDev = sink > 2.8 ? sink - 2.8 : (2.8 - sink) * 0.35;
  const glideDev = sinkDev + latErr / 55 + alignErr / 6 + Math.max(0, xw - 8) * 0.28;
  const grade = glideDev <= 2.4 ? 'A' : glideDev <= 6.0 ? 'B' : 'C';
  const value = grade === 'A' ? 400 : grade === 'B' ? 250 : 100;
  return {
    grade, value, glideDev,
    glideOk: sink >= 1.2 && sink <= 4.6,
    crosswindKt: xw, sink, latErr, alignErr,
  };
}
export function lateralOffset(plane, rw) {
  const dx = plane.x - rw.x, dy = plane.y - rw.y;
  return -Math.sin(rw.heading) * dx + Math.cos(rw.heading) * dy;
}
export function touchdown(plane, env) {
  const g = gradeLanding(plane, env);
  plane.landed = true; plane.airborne = false;
  if (g.grade === 'keras') plane.damage = clamp(plane.damage + 18, 0, 100);
  if (g.grade === 'crash') { plane.damage = clamp(plane.damage + 55, 0, 100); plane.crashed = true; }
  plane.landing = g;
  return g;
}

// Autopilot deterministik: kejar ring berurutan lalu approach runway.
export function autopilotInput(plane, target, opts = {}) {
  const dx = target.x - plane.x, dy = target.y - plane.y;
  const dist = Math.hypot(dx, dy);
  const desired = Math.atan2(dy, dx);
  const err = wrapAngle(desired - plane.heading);
  const rollIn = clamp(err * 2.2, -1, 1);
  const targetAlt = target.alt ?? 300;
  const altErr = targetAlt - plane.alt;
  let pitchIn = clamp(altErr / 220, -0.7, 0.7);
  const vs = stallSpeed(plane);
  if (plane.speed < vs * 1.25) pitchIn = Math.min(pitchIn, -0.15); // jaga dari stall
  const cruise = opts.cruiseSpeed ?? plane.aircraft.cruiseKt * KT;
  let wantSpeed = opts.approach ? Math.max(vs * 1.3, cruise * 0.62) : cruise;
  if (dist < 650 && Math.abs(err) > 0.5) wantSpeed *= 0.78; // pelan di belokan tajam dekat ring
  const throttleDelta = plane.speed < wantSpeed ? 1.6 : plane.speed > wantSpeed * 1.12 ? -1.2 : 0;
  return { throttleDelta, pitchIn, rollIn, boost: !!opts.boost, flaps: !!opts.approach, dist, headingErr: err };
}
