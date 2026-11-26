// Ember Archipelago — entry point. Renderer, loop, cameras, input, menus,
// debrief, deterministic shots. Written fresh for the rebuild.
import * as THREE from 'three';
import { createWorld, mulberry32 } from './world.js';
import { createPlane } from './plane.js';
import { createFlight, MISSIONS } from './flight.js';
import { updateHUD, setMissionCard, toast } from './hud.js';
import { createRain } from './weather.js';
import { createLightning } from './lightning.js';
import { createAudio } from './audio.js';
import { applyShot, SHOT_NAMES } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shotName = params.get('shot');
const shotMode = SHOT_NAMES.includes(shotName);

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.__frameTimes = [];
window.__perf = { p50: 0, p95: 0, n: 0 };
// debug hook: drop-marker screen position (NDC) for shot verification
window.__dropScreen = () => {
  const v = world.beamGroup.position.clone(); v.y += 6;
  v.project(camera);
  return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3),
           pos: world.beamGroup.position.toArray().map(n => +n.toFixed(1)),
           vis: world.beamGroup.visible };
};
window.__planeScreen = () => {
  const v = planeObj.group.position.clone().project(camera);
  return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3),
           pos: planeObj.group.position.toArray().map(n => +n.toFixed(1)),
           cam: camera.position.toArray().map(n => +n.toFixed(1)),
           vis: planeObj.group.visible };
};

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 20000);

const world = createWorld(scene, seed);
scene.environment = world.buildEnvironment(renderer);

const planeObj = createPlane();
scene.add(planeObj.group);
// Storm rim light: a cool fill from the camera side, storm-only. In a dark
// storm sky the plane would otherwise read as a black silhouette; this
// keeps its teal/white livery readable without lighting the whole scene.
const rim = new THREE.DirectionalLight(0x9ab8ff, 0);
scene.add(rim); scene.add(rim.target);
// Golden-hour chase fill: warm light from the camera side so the plane's
// camera-facing rear is lit, not backlit dark against the sun.
const fill = new THREE.DirectionalLight(0xffc080, 0);
scene.add(fill); scene.add(fill.target);
const flight = createFlight(world);
const rain = createRain(scene);
const lightning = createLightning(scene, mulberry32(seed));
const audio = createAudio();
let nextStrike = 3; // seconds until the next live-play strike (storm only)

let viewMode = 'chase';
let paused = false;
let selectedMission = 0;
let framesRendered = 0;
let camSnapped = false;
let lastT = performance.now();
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const tmpV = new THREE.Vector3();

// ---------- overlays ----------
const $ = (id) => document.getElementById(id);
function hideOverlays() {
  $('menu').style.display = 'none';
  $('debrief').style.display = 'none';
  $('debrief').style.justifyContent = 'flex-start';
  $('debrief').classList.remove('split');
  $('mapPanel').style.display = 'none';
  $('helpCard').style.display = 'none';
}
function hudVisible(v) {
  $('hud').style.display = v ? 'block' : 'none';
  $('cockpit').style.display = (v && viewMode === 'cockpit') ? 'block' : 'none';
}
function setView(v) {
  viewMode = v;
  $('cockpit').style.display = (v === 'cockpit' && $('hud').style.display !== 'none') ? 'block' : 'none';
  // in cockpit the panel already shows fuel/hull/gear/flaps; the chase
  // fuel box and radar would overlap the gauge labels
  $('fuelBox').style.display = v === 'cockpit' ? 'none' : '';
  $('radarBox').style.display = v === 'cockpit' ? 'none' : '';
  // the taller (37%) cockpit panel reaches up to where the side tapes end,
  // so in cockpit the tapes ride higher and clear the switch row + chips
  $('spdTape').style.top = v === 'cockpit' ? '42%' : '';
  $('altTape').style.top = v === 'cockpit' ? '42%' : '';
}

function buildMenu() {
  const list = $('sortieList');
  list.innerHTML = '';
  MISSIONS.forEach((m, i) => {
    const d = document.createElement('div');
    d.className = 'sortie' + (i === selectedMission ? ' sel' : '');
    d.innerHTML = `<span><span class="nm">${i + 1} · ${m.name}</span><br><span class="ds">${m.brief}</span></span><span class="ds">${m.weather.toUpperCase()}</span>`;
    d.onclick = () => { selectedMission = i; audio.init(); buildMenu(); $('flyBtn').textContent = `FLY SORTIE ${i + 1} ▸`; };
    list.appendChild(d);
  });
}

function startMission(id) {
  selectedMission = id;
  flight.reset(id);
  camSnapped = false;
  setMissionCard(MISSIONS[id]);
  rain.lines.visible = MISSIONS[id].weather === 'storm';
  hideOverlays();
  hudVisible(true);
  $('status').textContent = `Sortie ${id + 1}: ${MISSIONS[id].name}. ${MISSIONS[id].brief}`;
  toast(MISSIONS[id].name + ' — ' + MISSIONS[id].goal);
  audio.init();
}

function showDebrief() {
  const s = flight.state;
  const g = flight.grade();
  $('dbGrade').textContent = g;
  $('dbTitle').textContent = s.phase === 'crashed' ? 'SORTIE LOST' : 'SORTIE COMPLETE';
  $('dbLine').textContent = s.phase === 'crashed'
    ? s.crashReason
    : (s.mission.type === 'landing' || s.mission.type === 'stormland' || s.mission.type === 'nightrings')
      ? `Landed on RWY 09 — sink ${Math.round(s.sinkAtTouch)} fpm, ${Math.round(s.centreAtTouch)} m off centreline.`
      : `${s.mission.name} — objective complete.`;
  const rows = [
    ['Landing score', s.landScore ? `${s.landScore} / 100` : '—'],
    ['Sink rate', s.sinkAtTouch ? `${Math.round(s.sinkAtTouch)} fpm` : '—'],
    ['Centreline', s.centreAtTouch !== undefined && s.landScore ? `${Math.round(s.centreAtTouch)} m` : '—'],
    ['Rings / drops', s.mission.type === 'drop' ? `${s.drops} / 3`
      : (s.mission.type === 'rings' || s.mission.type === 'nightrings') ? `${s.rings} / ${s.mission.type === 'rings' ? 8 : 5}` : '—'],
    ['Fuel left', `${Math.round(s.fuel)}%`],
    ['Hull', `${Math.round(s.hull)}%`],
    ['Peak G', `${s.peakG.toFixed(1)} (limit ${s.mission.gLimit.toFixed(1)})`],
    ['Flight time', `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`],
  ];
  $('dbStats').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('');
  $('dbScore').textContent = s.score.toLocaleString('en-US');
  $('debrief').style.display = 'flex';
  $('status').textContent = `Sortie complete, grade ${g}, score ${s.score}.`;
}

$('flyBtn').onclick = () => startMission(selectedMission);
$('nextBtn').onclick = () => startMission((selectedMission + 1) % MISSIONS.length);
$('againBtn').onclick = () => startMission(selectedMission);
$('hangarBtn').onclick = () => { hideOverlays(); $('menu').style.display = 'flex'; buildMenu(); flight.state.phase = 'menu'; };
$('helpClose').onclick = () => { $('helpCard').style.display = 'none'; };
buildMenu();

// ---------- input ----------
const keys = new Set();
let drag = null, mouseRoll = 0, mousePitch = 0, dropQueued = false;
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  audio.init();
  if (e.code === 'KeyC') setView(viewMode === 'chase' ? 'cockpit' : 'chase');
  if (e.code === 'KeyG' && flight.state.phase === 'flying') { flight.state.gear = !flight.state.gear; toast(flight.state.gear ? 'GEAR DOWN' : 'GEAR UP'); }
  if (e.code === 'KeyF' && flight.state.phase === 'flying') { flight.state.flaps = (flight.state.flaps + 1) % 3; toast('FLAPS ' + ['UP', 'T/O', 'LAND'][flight.state.flaps]); }
  if (e.code === 'Space') { dropQueued = true; e.preventDefault(); }
  if (e.code === 'KeyR') startMission(selectedMission);
  if (e.code === 'KeyH') $('helpCard').style.display = $('helpCard').style.display === 'flex' ? 'none' : 'flex';
  if (e.code === 'KeyP') { paused = !paused; toast(paused ? 'PAUSED' : 'RESUMED'); }
  if (/^Digit[1-6]$/.test(e.code) && $('menu').style.display !== 'none') {
    selectedMission = Number(e.code.slice(5)) - 1; buildMenu();
    $('flyBtn').textContent = `FLY SORTIE ${selectedMission + 1} ▸`;
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; audio.init(); });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  mouseRoll = THREE.MathUtils.clamp((e.clientX - drag.x) / 160, -1, 1);
  mousePitch = THREE.MathUtils.clamp(-(e.clientY - drag.y) / 160, -1, 1);
});
window.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', (e) => {
  flight.state.throttle = THREE.MathUtils.clamp(flight.state.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
  e.preventDefault();
}, { passive: false });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- per-frame ----------
const ctx = {
  flight, world, lightning, setView, showDebrief, hideOverlays,
  hudVisible: (v) => hudVisible(v),
};
if (shotMode) {
  applyShot(shotName, ctx);
  camSnapped = false;
  rain.lines.visible = flight.state.mission.weather === 'storm';
  setMissionCard(flight.state.mission);
  if (shotName === 'map-debrief') {
    // closer + aimed above the parked plane, so the plane reads large in
    // the dusk band below the map (left) and debrief (right) cards
    camera.position.set(185, 20, -100);
    camera.lookAt(250, 30, -150);
  }
} else {
  flight.state.phase = 'menu';
  flight.reset(0);
  flight.state.phase = 'menu';
  setMissionCard(MISSIONS[0]);
}

let lastPhase = flight.state.phase;
let debriefShown = false;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  const input = { throttle: 0, pitch: 0, roll: 0, mouseRoll: 0, mousePitch: 0, drop: false };
  if (!paused && flight.state.phase === 'flying') {
    if (keys.has('KeyW')) input.throttle += 1;
    if (keys.has('KeyS')) input.throttle -= 1;
    if (keys.has('ArrowUp')) input.pitch += 1;
    if (keys.has('ArrowDown')) input.pitch -= 1;
    if (keys.has('ArrowLeft')) input.roll -= 1;
    if (keys.has('ArrowRight')) input.roll += 1;
    input.mouseRoll = mouseRoll; input.mousePitch = mousePitch;
    if (dropQueued) { input.drop = true; dropQueued = false; }
    const prevRings = flight.state.rings, prevDrops = flight.state.drops;
    flight.update(dt, input);
    if (flight.state.rings > prevRings || flight.state.drops > prevDrops) audio.chime();
    if (!drag) { mouseRoll *= 0.9; mousePitch *= 0.9; }
  } else dropQueued = false;

  const s = flight.state;
  // plane mesh follows the flight state
  planeObj.group.position.copy(s.pos);
  planeObj.group.rotation.order = 'YXZ';
  planeObj.group.rotation.y = s.hdg;
  planeObj.group.rotation.x = -s.pitch;
  planeObj.group.rotation.z = -s.roll;
  for (const p of planeObj.props) p.rotation.z += dt * (16 + s.throttle * 46);
  planeObj.nav[2].visible = (t % 1.2) < 0.18; // tail strobe
  planeObj.nav[0].material.color.setHex(0xff2222);
  planeObj.nav[1].material.color.setHex(0x22ff66);

  world.update(dt, t, s.pos);
  rain.update(dt, camera.position);
  // storm rim light follows the camera, aimed at the plane
  rim.intensity = (s.mission.weather === 'storm') ? 1.6 : 0;
  if (rim.intensity > 0) {
    rim.position.copy(camera.position);
    rim.target.position.copy(s.pos);
    rim.target.updateMatrixWorld();
  }
  // golden-hour chase fill: warm light from the camera side, chase only
  fill.intensity = (s.mission.weather !== 'storm' && viewMode === 'chase' && s.phase !== 'menu') ? 1.1 : 0;
  if (fill.intensity > 0) {
    fill.position.copy(camera.position);
    fill.target.position.copy(s.pos);
    fill.target.updateMatrixWorld();
  }
  // lightning: random strikes ahead of the plane while the mission weather
  // is storm; in shot mode the strike is frozen at flash peak by shots.js
  if (!shotMode && s.mission.weather === 'storm' && s.phase === 'flying') {
    nextStrike -= dt;
    if (nextStrike <= 0) {
      nextStrike = 4 + Math.random() * 5;
      const fx = Math.sin(s.hdg), fz = Math.cos(s.hdg);
      const ax = s.pos.x + fx * (110 + Math.random() * 90) + (Math.random() - 0.5) * 160;
      const az = s.pos.z + fz * (110 + Math.random() * 90) + (Math.random() - 0.5) * 160;
      lightning.strike(ax, az, world.heightAt(ax, az));
      audio.thunder();
    }
  }
  world.flash(lightning.update(dt));
  audio.update(s.throttle, s.speed);

  // cameras
  const fwd = tmpV.set(Math.sin(s.hdg), 0, Math.cos(s.hdg));
  const right = new THREE.Vector3(Math.cos(s.hdg), 0, -Math.sin(s.hdg));
  if (viewMode === 'cockpit') {
    camera.position.copy(s.pos).addScaledVector(fwd, 2.1).add(new THREE.Vector3(0, 1.35, 0));
    camTarget.copy(s.pos).addScaledVector(fwd, 120).add(new THREE.Vector3(0, -4 + s.pitch * 40, 0));
    camera.lookAt(camTarget);
  } else if (shotMode && shotName === 'map-debrief') {
    camera.position.set(185, 20, -100);
    camera.lookAt(250, 30, -150);
  } else if (s.phase === 'done' || s.phase === 'landed' || s.phase === 'crashed') {
    const a = t * 0.12;
    camera.position.set(s.pos.x + Math.cos(a) * 34, s.pos.y + 12, s.pos.z + Math.sin(a) * 34);
    camera.lookAt(s.pos.x, s.pos.y + 2, s.pos.z);
  } else {
    // chase camera closer than the brief's first pass: the plane was small
    // and backlit on the cover, so it sits ~1.4x larger in frame now
    const desired = new THREE.Vector3().copy(s.pos)
      .addScaledVector(fwd, -19).addScaledVector(right, 5).add(new THREE.Vector3(0, 5.5, 0));
    if (!camSnapped) { camera.position.copy(desired); camSnapped = true; }
    else camera.position.lerp(desired, 1 - Math.exp(-dt * 4.5));
    camTarget.copy(s.pos).addScaledVector(fwd, 34).add(new THREE.Vector3(0, 1.5, 0));
    camera.lookAt(camTarget);
  }

  // HUD + debrief transitions
  if (!shotMode) {
    updateHUD(flight.hud(), s, world, viewMode);
    if ((s.phase === 'done' || s.phase === 'landed' || s.phase === 'crashed') && !debriefShown) {
      debriefShown = true; showDebrief();
    }
    if (s.phase === 'flying') debriefShown = false;
  } else {
    updateHUD(flight.hud(), s, world, viewMode);
  }
  if (s.phase !== lastPhase) lastPhase = s.phase;

  renderer.render(scene, camera);
  framesRendered++;
  // raw frame time (unclamped): the sim dt above is clamped at 50 ms, so it
  // cannot measure real frame cost. Record the wall-clock delta instead.
  const nowMs = performance.now();
  window.__frameTimes.push(nowMs - lastT);
  lastT = nowMs;
  if (window.__frameTimes.length > 300) window.__frameTimes.shift();
  if (framesRendered % 60 === 0) {
    const arr = [...window.__frameTimes].sort((a, b) => a - b);
    window.__perf = { p50: +arr[Math.floor(arr.length * 0.5)].toFixed(1), p95: +arr[Math.floor(arr.length * 0.95)].toFixed(1), n: arr.length };
  }
  if (shotMode && framesRendered === 6) {
    const arr = [...window.__frameTimes].sort((a, b) => a - b);
    window.__perf = { p50: +arr[Math.floor(arr.length * 0.5)].toFixed(1), p95: +arr[Math.floor(arr.length * 0.95)].toFixed(1), n: arr.length };
    setTimeout(() => { window.__shotReady = true; }, 350);
  }
  // Deterministic shots: freeze after 8 frames so the capture tool's CDP
  // calls are not stuck behind slow software-rendered frames. The last
  // presented frame is the shot.
  if (shotMode && framesRendered >= 8) {
    const arr = [...window.__frameTimes].sort((a, b) => a - b);
    window.__perf = { p50: +arr[Math.floor(arr.length * 0.5)].toFixed(1), p95: +arr[Math.floor(arr.length * 0.95)].toFixed(1), n: arr.length };
    return;
  }
  requestAnimationFrame(animate);
}
animate();
