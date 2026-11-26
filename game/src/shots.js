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
    s.pos.set(-150, 150, 350); s.hdg = 2.28; s.speed = 58; s.throttle = 0.68;
    s.roll = 0.12;
    setView('chase');
    ctx.hudVisible(true);
  } else if (name === 'map-debrief') {
    flight.reset(1);
    s.phase = 'done'; s.landScore = 92; s.score = 11850; s.fuel = 69; s.hull = 96;
    s.peakG = 1.2; s.time = 214; s.rings = 0; s.sinkAtTouch = 210; s.centreAtTouch = 3;
    // parked on the strip, nose east; camera west of the strip looking east
    // into the sunset, plane fully visible beside the card
    s.pos.set(STRIP.x, 14.1, STRIP.z); s.hdg = Math.PI / 2; s.speed = 0; s.throttle = 0;
    s.gear = true; s.pitch = 0; s.roll = 0;
    world.setPreset('dusk');
    setView('debrief');
    ctx.hudVisible(false);
    showDebrief();
  }
  return name;
}
