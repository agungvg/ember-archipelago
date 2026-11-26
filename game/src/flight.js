// Flight model + six sorties + scoring. Arcade STOL: throttle sets target
// speed, bank turns, pitch climbs; fuel, hull and a G-limit turn each sortie
// into decisions. Landing quality = sink rate + centreline + speed.
import * as THREE from 'three';
import { STRIP, VILLAGE } from './world.js';

export const MISSIONS = [
  { id: 0, name: 'CALDERA RING RUN', goal: 'FLY THROUGH RINGS', type: 'rings',
    brief: 'Eight gold rings from the sea to the caldera gap. Smooth banks pay — jerky flying breaks the combo.',
    gLimit: 2.5, weather: 'golden', timer: 0,
    start: { x: -650, y: 60, z: 1250, hdg: 2.11, speed: 62, throttle: 0.72 } },
  { id: 1, name: 'ISLAND LANDING', goal: 'LAND AT RWY 09', type: 'landing',
    brief: 'Final approach to the island strip. Gear down, flaps land, sink under 600 fpm, on the centreline.',
    gLimit: 2.5, weather: 'golden', timer: 0,
    start: { x: -420, y: 95, z: -150, hdg: Math.PI / 2, speed: 48, throttle: 0.45 } },
  { id: 2, name: 'SUPPLY DROP', goal: 'DROP SUPPLIES (0/3)', type: 'drop',
    brief: 'Three drops over the village before the storm front closes the valley. Space to release under 200 m.',
    gLimit: 2.2, weather: 'storm', timer: 300,
    start: { x: -500, y: 160, z: 450, hdg: 2.07, speed: 60, throttle: 0.7 } },
  { id: 3, name: 'THE QUIET PASSENGER', goal: 'RESCUE · LAND & RETURN', type: 'rescue',
    brief: 'Pick up the patient from the far strip and bring them home. Max 1.4 G with the patient on board.',
    gLimit: 1.4, weather: 'golden', timer: 0,
    start: { x: -650, y: 60, z: 1250, hdg: 2.11, speed: 60, throttle: 0.7 } },
  { id: 4, name: 'NIGHT PATROL', goal: 'FLY THE LIT RINGS', type: 'nightrings',
    brief: 'Five lit rings after dark. Nav lights on, strip lights guide you home. Land to finish.',
    gLimit: 2.5, weather: 'night', timer: 0,
    start: { x: -650, y: 70, z: 1250, hdg: 2.11, speed: 58, throttle: 0.68 } },
  { id: 5, name: 'STORM WINDOW', goal: 'LAND BEFORE THE FRONT CLOSES', type: 'stormland',
    brief: 'Rain, gusts and a closing front. Follow the ground beacon to the strip and land before the timer runs out.',
    gLimit: 2.0, weather: 'storm', timer: 240,
    start: { x: -900, y: 170, z: 500, hdg: 2.08, speed: 62, throttle: 0.72 } },
];

const KT = 1.94384, FT = 3.28084;

export function createFlight(world) {
  const state = {
    mission: MISSIONS[0],
    pos: new THREE.Vector3(), hdg: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0.7, fuel: 100, hull: 100,
    gear: false, flaps: 0, // 0 up, 1 takeoff, 2 land
    g: 1, peakG: 1, score: 0, combo: 1, rings: 0, drops: 0,
    time: 0, timer: 0, phase: 'menu', // menu | flying | landed | crashed | done
    crashReason: '', landScore: 0, sinkAtTouch: 0, centreAtTouch: 0,
    pickedUp: false, delivered: false, vs: 0, stalled: false,
    banner: null, bannerT: 0, gust: 0, smooth: 0,
  };
  let ringTargets = [];
  let dropCooldown = 0;

  function reset(missionId) {
    const m = MISSIONS[missionId];
    state.mission = m;
    state.pos.set(m.start.x, m.start.y, m.start.z);
    state.hdg = m.start.hdg; state.speed = m.start.speed; state.throttle = m.start.throttle;
    state.pitch = 0; state.roll = 0; state.fuel = 100; state.hull = 100;
    state.gear = false; state.flaps = 0; state.g = 1; state.peakG = 1;
    state.score = 0; state.combo = 1; state.rings = 0; state.drops = 0;
    state.time = 0; state.timer = m.timer; state.phase = 'flying';
    state.crashReason = ''; state.landScore = 0; state.pickedUp = false; state.delivered = false;
    state.banner = null; state.smooth = 0;
    ringTargets = m.type === 'rings'
      ? [[-400, 58, 1100], [-100, 65, 850], [150, 80, 550], [350, 125, 250],
         [550, 140, 0], [800, 130, -350], [600, 130, -750], [200, 125, -900]]
      : m.type === 'nightrings'
        ? [[-400, 58, 1100], [-100, 65, 850], [150, 80, 550], [350, 125, 250], [550, 140, 0]]
        : [];
    world.setPreset(m.weather);
    if (m.type === 'rings') world.showRings(ringTargets);
    else if (m.type === 'nightrings') world.showNightRings();
    else world.hideRings();
    world.beamGroup.visible = (m.type === 'drop' || m.type === 'stormland');
  }

  function showBanner(big, sub) {
    state.banner = { big, sub }; state.bannerT = 2.4;
  }

  function crash(reason) {
    if (state.phase !== 'flying') return;
    state.phase = 'crashed'; state.crashReason = reason;
    state.score = Math.max(0, state.score - 400);
  }

  function landScoring() {
    const sinkFpm = -state.vs * 60 * FT;
    const u = state.pos.x - STRIP.x, v = state.pos.z - STRIP.z;
    const centre = Math.abs(v);
    const onStrip = Math.abs(u) < STRIP.len / 2 + 20 && centre < STRIP.wid / 2 + 6;
    const gearOk = state.gear;
    state.sinkAtTouch = sinkFpm; state.centreAtTouch = centre;
    if (!onStrip) { crash('OFF THE STRIP — no runway under you'); return false; }
    if (!gearOk) { crash('GEAR UP LANDING — belly on the asphalt'); return false; }
    if (sinkFpm > 900) { crash(`HARD LANDING — ${Math.round(sinkFpm)} fpm sink`); return false; }
    if (state.speed > 52) { crash('TOO FAST — ran off the end of the strip'); return false; }
    let s = 100;
    s -= Math.max(0, (sinkFpm - 200) / 12);
    s -= centre * 1.6;
    s -= Math.max(0, (state.speed - 38) * 1.5);
    state.landScore = Math.max(20, Math.round(s));
    state.score += state.landScore * 10;
    state.phase = 'landed';
    return true;
  }

  function update(dt, input) {
    if (state.phase !== 'flying') return;
    state.time += dt;
    if (state.timer > 0) {
      state.timer -= dt;
      if (state.timer <= 0) { state.timer = 0; crash('STORM FRONT CLOSED — out of time'); return; }
    }
    if (state.bannerT > 0) state.bannerT -= dt;
    dropCooldown = Math.max(0, dropCooldown - dt);

    // --- controls ---
    state.throttle = Math.max(0, Math.min(1, state.throttle + input.throttle * dt * 0.6));
    const storm = state.mission.weather === 'storm';
    const gustAmp = storm ? 0.35 : 0.05;
    state.gust = Math.sin(state.time * 1.7) * gustAmp + Math.sin(state.time * 3.1) * gustAmp * 0.4;
    const rollIn = input.roll + (input.mouseRoll || 0);
    const pitchIn = input.pitch + (input.mousePitch || 0);
    state.roll += (THREE.MathUtils.clamp(rollIn, -1, 1) * 0.9 - state.roll) * Math.min(1, dt * 3.2);
    state.pitch += (THREE.MathUtils.clamp(pitchIn, -1, 1) * 0.42 - state.pitch) * Math.min(1, dt * 2.6);
    // smooth-flying reward: small, steady inputs build the multiplier
    const jerk = Math.abs(rollIn) + Math.abs(pitchIn);
    state.smooth = Math.max(0, state.smooth + (jerk < 0.55 ? dt * 0.12 : -dt * 0.5));
    if (state.smooth > 1) { state.smooth = 0; state.combo = Math.min(5, state.combo + 1); }

    // --- speed / lift ---
    const flapSlow = state.flaps === 2 ? 9 : state.flaps === 1 ? 4 : 0;
    const gearSlow = state.gear ? 3 : 0;
    const target = 22 + state.throttle * 58 - flapSlow - gearSlow;
    state.speed += (target - state.speed) * Math.min(1, dt * 0.55);
    const stallSpeed = state.flaps === 2 ? 24 : 27;
    state.stalled = state.speed < stallSpeed;
    if (state.stalled) state.pitch -= dt * 0.25;

    // --- attitude -> motion ---
    const turnRate = (9.81 * Math.tan(state.roll)) / Math.max(20, state.speed);
    state.hdg += turnRate * dt + state.gust * dt * 0.12;
    const fwd = new THREE.Vector3(Math.sin(state.hdg), 0, Math.cos(state.hdg));
    state.vs = state.speed * Math.sin(state.pitch) - (state.stalled ? 6 : 0);
    state.pos.addScaledVector(fwd, state.speed * Math.cos(state.pitch) * dt);
    state.pos.y += state.vs * dt;
    state.pos.y = Math.max(state.pos.y, 1.2);
    state.g = Math.max(1, 1 / Math.max(0.35, Math.cos(state.roll)) + Math.abs(pitchIn) * 0.35);
    state.peakG = Math.max(state.peakG, state.g);
    if (state.g > state.mission.gLimit) {
      state.hull -= (state.g - state.mission.gLimit) * dt * 22;
      if (Math.random() < dt * 2) showBanner('OVER G', `LIMIT ${state.mission.gLimit.toFixed(1)}G — EASE OFF`);
    }
    state.fuel -= (0.055 + state.throttle * 0.075) * dt;
    if (state.fuel <= 0) { state.fuel = 0; state.throttle = Math.max(0, state.throttle - dt * 0.5); }
    if (state.hull <= 0) { state.hull = 0; crash('AIRFRAME FAILURE — over-stressed'); return; }

    // --- rings ---
    if (ringTargets.length && state.rings < ringTargets.length) {
      const r = new THREE.Vector3(...ringTargets[state.rings]);
      if (state.pos.distanceTo(r) < 22) {
        state.rings++;
        const pts = 500 * state.combo;
        state.score += pts;
        showBanner(`RING ${state.rings} / ${ringTargets.length}`, `+${pts} · COMBO ×${state.combo}`);
        if (state.rings === ringTargets.length) {
          state.score += 1500;
          state.phase = 'done';
        }
      }
    }

    // --- supply drop ---
    if (state.mission.type === 'drop' && input.drop && dropCooldown <= 0) {
      dropCooldown = 1.2;
      const d = Math.hypot(state.pos.x - VILLAGE.x, state.pos.z - VILLAGE.z);
      if (d < 160 && state.pos.y < 220) {
        state.drops++;
        state.score += 600 * state.combo;
        showBanner(`SUPPLIES ${state.drops} / 3`, `+${600 * state.combo} · ON TARGET`);
        if (state.drops >= 3) { state.score += 1500; state.phase = 'done'; }
      } else {
        showBanner('DROP MISSED', d < 160 ? 'TOO HIGH — BELOW 200 M' : 'NOT OVER THE VILLAGE');
      }
    }

    // --- rescue: land at the far strip, then return ---
    if (state.mission.type === 'rescue') {
      const far = { x: -500, z: 800 }; // flat beach on the far island, not its peak
      const dFar = Math.hypot(state.pos.x - far.x, state.pos.z - far.z);
      if (!state.pickedUp && dFar < 220 && state.pos.y < 40) {
        // touchdown on the far field counts as the pickup
        if (state.pos.y - world.heightAt(state.pos.x, state.pos.z) < 4) {
          state.pickedUp = true;
          state.score += 800;
          showBanner('PATIENT ON BOARD', 'MAX 1.4 G — FLY HOME TO RWY 09');
        }
      }
      if (state.pickedUp) {
        const u = state.pos.x - STRIP.x, v = state.pos.z - STRIP.z;
        if (Math.abs(u) < STRIP.len / 2 && Math.abs(v) < STRIP.wid / 2 + 6
          && state.pos.y - world.heightAt(state.pos.x, state.pos.z) < 4) {
          state.delivered = true; state.phase = 'done'; state.score += 2000;
        }
      }
    }

    // --- storm landing / night: finish by landing on the strip ---
    if ((state.mission.type === 'stormland' || state.mission.type === 'nightrings')
      && state.phase === 'flying') {
      const ground = world.heightAt(state.pos.x, state.pos.z);
      if (state.pos.y - ground < 4.2) {
        landScoring();
        if (state.phase === 'landed') state.phase = 'done';
      }
    }

    // --- ordinary landing mission ---
    if (state.mission.type === 'landing' && state.phase === 'flying') {
      const ground = world.heightAt(state.pos.x, state.pos.z);
      if (state.pos.y - ground < 4.2) landScoring();
    }

    // --- terrain / water ---
    const ground = world.heightAt(state.pos.x, state.pos.z);
    const nearFarField = state.mission.type === 'rescue'
      && Math.hypot(state.pos.x + 500, state.pos.z - 800) < 220;
    if ((state.pos.y - ground < 2.2 || (ground < 1.5 && state.pos.y < 1))
      && state.phase === 'flying' && !nearFarField) {
      if (ground < 1.5) crash('DITCHED IN THE SEA');
      else if (state.mission.type === 'landing' || state.mission.type === 'stormland' || state.mission.type === 'nightrings') {
        // handled above; if still flying here it was off-strip
        crash('TERRAIN STRIKE — hit the ground outside the strip');
      } else if (state.mission.type === 'rescue' && !state.pickedUp) {
        crash('TERRAIN STRIKE — hit the ground outside the strip');
      } else crash('TERRAIN STRIKE');
    }
    if (state.pos.y > 900) state.pos.y = 900;
  }

  function grade() {
    if (state.phase === 'crashed') return 'F';
    const base = state.landScore || 70;
    const fuelBonus = state.fuel > 25 ? 15 : 0;
    const hullBonus = state.hull > 90 ? 10 : 0;
    const total = base + fuelBonus + hullBonus - Math.max(0, (state.peakG - state.mission.gLimit)) * 12;
    if (total >= 95) return 'S';
    if (total >= 82) return 'A';
    if (total >= 68) return 'B';
    return 'C';
  }

  return {
    state, reset, update, grade, MISSIONS,
    hud() {
      const s = state;
      return {
        spdKt: Math.round(s.speed * KT), altFt: Math.round(s.pos.y * FT),
        aglFt: Math.round((s.pos.y - world.heightAt(s.pos.x, s.pos.z)) * FT),
        vsi: Math.round(s.vs * 60 * FT), hdg: ((s.hdg * 180 / Math.PI) % 360 + 360) % 360,
        thr: Math.round(s.throttle * 100), fuel: Math.round(s.fuel), hull: Math.round(s.hull),
        g: s.g, gear: s.gear, flaps: ['UP', 'T/O', 'LAND'][s.flaps],
        timer: s.timer, time: s.time, score: s.score, combo: s.combo,
      };
    },
  };
}
