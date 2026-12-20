// Skybound Lantern Post: flight model, sortie logic and the frame loop.
// ?shot=start|play|end&seed=N freezes a representative frame for screenshots.
import { PLANE, RUNWAY, clamp, wrapAngle } from './config.js';
import { buildWorld, terrainHeight } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const world = buildWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function freshState() {
  return {
    phase: 'title', camera: 'chase', paused: false,
    x: 0, y: 120, z: -260, heading: 0, speed: PLANE.cruiseSpeed,
    throttle: 0.62, roll: 0, pitch: 0, vy: 0,
    fuel: PLANE.fuelSeconds, objective: 0, score: 0, elapsed: 0,
    message: '', messageUntil: 0, endLine: '', warned: false,
  };
}
let state = freshState();

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  status.textContent = text;
}
function startSortie() {
  const camera = state.camera;
  state = freshState();
  state.camera = camera;
  state.phase = 'play';
  for (const ring of world.rings) ring.taken = false;
  audio.unlock();
  say('Ring 1 ahead — Harbour Gate', 3);
}
function finish(landed, line) {
  state.phase = landed ? 'landed' : 'crashed';
  state.endLine = line;
  if (landed) {
    state.score += 400 + Math.round(state.fuel) * 2;
    audio.landed();
  } else audio.crash();
  audio.engine(0, false);
  status.textContent = line;
}

function step(dt, now) {
  if (state.phase !== 'play' || state.paused) return;
  const axis = input.axis();
  state.elapsed += dt;
  state.throttle = clamp(state.throttle + axis.throttle * dt * 0.55, 0, 1);
  const targetSpeed = PLANE.minSpeed + state.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.7);
  state.roll += (axis.roll - state.roll) * Math.min(1, dt * 5);
  state.pitch += (axis.pitch - state.pitch) * Math.min(1, dt * 4);
  const authority = clamp(state.speed / PLANE.cruiseSpeed, 0.45, 1.25);
  state.heading = wrapAngle(state.heading + state.roll * PLANE.turnRate * authority * dt);
  // Pitch trades speed for height; thermals give free lift; stall drops the nose.
  let vy = state.pitch * PLANE.climbRate * authority;
  for (const th of world.thermals) {
    if (Math.hypot(state.x - th.x, state.z - th.z) < th.r && state.y < 330) {
      vy += th.lift;
      if (!state.warned) { say('Thermal lift — free altitude', 2); state.warned = true; }
    }
  }
  if (state.speed < PLANE.stallSpeed) vy -= 18;
  state.vy = vy;
  state.y += vy * dt;
  state.x += Math.sin(state.heading) * state.speed * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;
  state.y = Math.min(state.y, 520);
  state.fuel = Math.max(0, state.fuel - dt * (0.55 + state.throttle * 0.8));
  if (state.fuel === 0) state.throttle = Math.max(0, state.throttle - dt * 0.2);
  audio.engine(state.throttle, true);
  if (now > state.messageUntil) state.message = '';

  // Ring capture: pass through the hoop volume in order.
  const ring = world.rings[state.objective];
  if (ring && Math.hypot(state.x - ring.x, state.y - ring.y, state.z - ring.z) < PLANE.ringRadius) {
    ring.taken = true;
    state.objective += 1;
    state.score += 250;
    audio.ring();
    say(state.objective < world.rings.length
      ? `✦ ${ring.label} threaded · +250`
      : '✦ All rings threaded — bring her home to Runway 09', 3.2);
  }

  // Ground contact: a gentle arrival on the strip is a landing, else a splash.
  const ground = Math.max(terrainHeight(state.x, state.z), 0);
  if (state.y <= ground + 4) {
    const onStrip = Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2 + 14
      && Math.abs(state.z - RUNWAY.z) < RUNWAY.length / 2 + 30;
    const aligned = Math.abs(wrapAngle(state.heading)) < 0.42;
    if (onStrip && aligned && state.speed < 78 && state.vy > -16 && state.objective >= world.rings.length) {
      finish(true, 'Four lanterns delivered and a smooth arrival on Runway 09.');
    } else if (onStrip && state.objective < world.rings.length) {
      finish(false, 'You landed early — the lanterns are still out there.');
    } else if (onStrip) {
      finish(false, 'Too fast or too steep for the strip. Ease the throttle back.');
    } else {
      finish(false, ground > 2 ? 'You clipped the island. Climb earlier next sortie.' : 'A gentle ditching among the harbour boats.');
    }
  }
  if (state.fuel <= 0 && state.y > ground + 60 && !state.warned) {
    state.warned = true; audio.warn(); say('Fuel dry — glide her home', 3);
  }
}

// Screenshot staging: representative, deterministic frames of real gameplay.
function stageShot(kind) {
  state = freshState();
  if (kind === 'start') {
    state.phase = 'title';
    state.x = -60; state.y = 150; state.z = 180; state.heading = 0.06; state.roll = 0.18;
  } else if (kind === 'play') {
    state.phase = 'play';
    state.x = -260; state.y = 198; state.z = 800; state.heading = -0.38; state.roll = -0.5;
    state.speed = 82; state.throttle = 0.78; state.fuel = 164; state.score = 250;
    state.objective = 1; world.rings[0].taken = true;
    state.message = '✦ Ring 1 · Harbour Gate threaded · +250';
    state.messageUntil = Infinity;
  } else if (kind === 'cockpit') {
    state.phase = 'play'; state.camera = 'cockpit';
    state.x = 240; state.y = 180; state.z = 1520; state.heading = 0.28; state.roll = 0.3;
    state.speed = 74; state.throttle = 0.7; state.fuel = 121; state.score = 500;
    state.objective = 2; world.rings[0].taken = world.rings[1].taken = true;
  } else {
    state.phase = 'play';
    state.x = 26; state.y = 64; state.z = 2520; state.heading = -0.03; state.roll = 0.08;
    state.speed = 58; state.throttle = 0.42; state.fuel = 88; state.score = 1000;
    state.objective = 4;
    for (const ring of world.rings) ring.taken = true;
    state.message = '✦ All rings threaded — bring her home to Runway 09';
    state.messageUntil = Infinity;
  }
  status.textContent = `Skybound Lantern Post ${kind} frame ready`;
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    if (input.take('enter') || input.take('pointer')) {
      if (state.phase === 'title') startSortie();
      else audio.unlock();
    }
    if (input.take('r') && state.phase !== 'title') startSortie();
    if (input.take('c')) state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    if (input.take('p')) state.paused = !state.paused;
    if (input.take('m')) say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
    step(dt, now);
    if (state.phase === 'title') {
      // Attract mode: drift forward over the harbour behind the title.
      state.z += 22 * dt; state.roll = Math.sin(now * 0.5) * 0.16;
      if (state.z > 900) { state.z = -260; state.x = 0; }
    }
  }
  renderer.draw(state, world, shot ? 12.5 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
