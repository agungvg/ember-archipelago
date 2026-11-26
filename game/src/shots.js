// Deterministic dossier shots: ?shot=<name>&seed=1 sets the scene, the
// camera and the overlays, then main.js raises window.__shotReady.
import * as THREE from 'three';
import { STRIP, VILLAGE } from './world.js';

export const SHOT_NAMES = ['chase-ring', 'cockpit-landing', 'storm-drop', 'map-debrief'];

export function applyShot(name, ctx) {
  const { flight, world, setView, showDebrief, hideOverlays } = ctx;
  const s = flight.state;
  hideOverlays();
  if (name === 'chase-ring') {
    flight.reset(0);
    s.roll = 0.28; s.pitch = 0.02;
    setView('chase');
    ctx.hudVisible(true);
  } else if (name === 'cockpit-landing') {
    flight.reset(1);
    // final approach from the west, over the sea, heading east into the low
    // sun — runway centred, sun disc visible through the glass, like the
    // Solstice cockpit shot (the island dome hides the strip from the east).
    // Close on final (500 m out) so the strip reads at full size.
    s.pos.set(-250, 45, -150); s.hdg = Math.PI / 2; s.speed = 46; s.throttle = 0.45;
    s.gear = true; s.flaps = 2; s.pitch = -0.03;
    setView('cockpit');
    ctx.hudVisible(true);
  } else if (name === 'storm-drop') {
    flight.reset(2);
    // lower + further out than the first pass (was -150, 150, 350): at 150 m
    // the village floor sat ~38 deg below the horizon, past the frame's
    // bottom edge, so the ground drop marker was off-screen and only the
    // old beam's top showed. At 100 m and ~178 m out the village floor is
    // ~24 deg down — inside the frame, below the plane.
    s.pos.set(-140, 100, 380); s.hdg = 2.28; s.speed = 58; s.throttle = 0.68;
    // gust bank: the plane flies visibly banked into the gale, not level
    s.roll = 0.22;
    // pressure is visible, not just coded: fuel already low (14%), the
    // front 2:48 out (timer 168 of 300, 132 s flown), hull worn to 88%.
    // HUD bar, % text, fuel gauge, warning chip and pressure line all read
    // this same state, so the numbers agree everywhere.
    s.fuel = 14; s.hull = 88; s.timer = 168; s.time = 132;
    // lightning frozen at flash peak: strike ~130 m ahead-left of the plane,
    // toward the village, so the bolt + lit clouds are in frame at capture
    const fx = Math.sin(s.hdg), fz = Math.cos(s.hdg);
    const sx = s.pos.x + fx * 130 - Math.cos(s.hdg) * 35;
    const sz = s.pos.z + fz * 130 + Math.sin(s.hdg) * 35;
    ctx.lightning.strike(sx, sz, ctx.world.heightAt(sx, sz));
    ctx.lightning.freezePeak();
    setView('chase');
    ctx.hudVisible(true);
  } else if (name === 'map-debrief') {
    flight.reset(1);
    s.phase = 'done'; s.landScore = 92; s.score = 11850; s.fuel = 69; s.hull = 96;
    s.peakG = 1.2; s.time = 214; s.rings = 0; s.sinkAtTouch = 210; s.centreAtTouch = 3;
    // parked on the strip, nose east; camera west of the strip looking east
    // into the sunset, plane fully visible beside the card. Parked west of
    // centre (x 220, not 250) so it lands in the open band below the map
    // card instead of hiding behind the debrief card's left edge.
    s.pos.set(220, 14.1, STRIP.z); s.hdg = Math.PI / 2; s.speed = 0; s.throttle = 0;
    s.gear = true; s.pitch = 0; s.roll = 0;
    world.setPreset('dusk');
    setView('debrief');
    ctx.hudVisible(false);
    // campaign map left + debrief card right (split layout); the parked
    // plane stays visible in the dusk gap below the two cards
    document.getElementById('mapPanel').style.display = 'block';
    // inline justify-content beats the stylesheet .split rule, so set it
    // here too: debrief goes right, map stays left, no overlap
    document.getElementById('debrief').style.justifyContent = 'flex-end';
    document.getElementById('debrief').classList.add('split');
    showDebrief();
  }
  return name;
}
