// HUD: DOM tapes + bars, canvas gauges, radar minimap, warnings, banners.
import { ISLANDS, STRIP, VILLAGE } from './world.js';

const $ = (id) => document.getElementById(id);
const els = {};
['mTitle', 'mObj', 'mSub', 'mPress', 'hdgTicks', 'hdgVal', 'windVal', 'viewVal', 'spdScaleTop', 'spdScaleBot',
 'spdVal', 'thrVal', 'altScaleTop', 'altScaleBot', 'altVal', 'aglVal', 'vsiVal', 'fuelBar', 'fuelPct', 'hullBar', 'hullPct',
 'gearChip', 'flapChip', 'gChip', 'warn', 'banner', 'bannerBig', 'bannerSub',
 'ckThr', 'ckFuel', 'ckHull', 'ckGear', 'ckFlp', 'toast',
 'warnStall', 'warnGear', 'warnFuel', 'dataStrip'].forEach((id) => { els[id] = $(id); });

const CARDINALS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
function tickLabel(deg) {
  const d = ((Math.round(deg / 15) * 15) % 360 + 360) % 360;
  if (CARDINALS[d]) return CARDINALS[d];
  return String(d).padStart(2, '0');
}

function drawGauge(cv, kind, v) {
  const g = cv.getContext('2d');
  const W = cv.width, C = W / 2;
  g.clearRect(0, 0, W, W);
  g.beginPath(); g.arc(C, C, C - 4, 0, Math.PI * 2);
  g.fillStyle = '#0a0f1c'; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#3a4a6a'; g.stroke();
  if (kind === 'att') {
    g.save();
    g.beginPath(); g.arc(C, C, C - 8, 0, Math.PI * 2); g.clip();
    g.translate(C, C); g.rotate(-v.roll);
    g.translate(0, v.pitch * 90);
    g.fillStyle = '#3a8fd0'; g.fillRect(-C, -C, 2 * C, C);
    g.fillStyle = '#8a5a30'; g.fillRect(-C, 0, 2 * C, C);
    g.fillStyle = '#fff';
    g.fillRect(-52, -3, 104, 5);
    g.fillRect(-40, -28, 80, 3); g.fillRect(-40, 22, 80, 3);
    g.restore();
    g.fillStyle = '#ffd27a';
    g.beginPath(); g.moveTo(C - 8, C + 4); g.lineTo(C + 8, C + 4); g.lineTo(C, C - 8); g.fill();
    return;
  }
  if (kind === 'cmp') {
    g.save(); g.translate(C, C); g.rotate(-v.hdg * Math.PI / 180);
    g.fillStyle = '#dfe8ff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
    const pts = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
    for (const [t, deg] of pts) {
      const a = deg * Math.PI / 180;
      g.fillText(t, Math.sin(a) * (C - 26), -Math.cos(a) * (C - 26) + 5);
    }
    g.strokeStyle = '#7dffb0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -C + 10); g.lineTo(0, -C + 26); g.stroke();
    g.restore();
    g.fillStyle = '#7dffb0'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center';
    g.fillText(String(Math.round(v.hdg)).padStart(3, '0') + '°', C, C + 34);
    return;
  }
  // needle gauges: airspeed (0-200 kt) / altimeter (0-1000 ft) /
  // rpm (0-2700) / fuel (0-240 L) / vsi (-2000..+2000 fpm, centre zero)
  const NEEDLE = {
    air: { min: 0, max: 200 }, alt: { min: 0, max: 1000 },
    rpm: { min: 0, max: 2700 }, fuel: { min: 0, max: 240 },
    vsi: { min: -2000, max: 2000 },
  };
  if (kind === 'turn') {
    // turn coordinator: miniature wings bank with roll, ball slides in its
    // curved tube with the turn rate (proportional to tan(roll))
    g.save(); g.translate(C, C);
    g.strokeStyle = '#3a4a6a'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, C - 8, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#7d8aa8'; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, C - 22, Math.PI * 0.28, Math.PI * 0.72); g.stroke();
    const off = Math.max(-1, Math.min(1, Math.tan(v.roll))) * 0.38;
    const ba = Math.PI / 2 + off;
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(Math.cos(ba) * (C - 22), Math.sin(ba) * (C - 22), 6, 0, Math.PI * 2); g.fill();
    g.rotate(-v.roll);
    g.fillStyle = '#ffd27a';
    g.fillRect(-C + 16, -3, C - 22, 6);
    g.fillRect(6, -3, C - 22, 6);
    g.beginPath(); g.moveTo(0, 8); g.lineTo(-6, -4); g.lineTo(6, -4); g.closePath(); g.fill();
    g.restore();
    return;
  }
  const range = NEEDLE[kind];
  if (!range) return;
  const frac = Math.max(0, Math.min(1, (v.val - range.min) / (range.max - range.min)));
  const ang = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  g.strokeStyle = '#3a4a6a'; g.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const r1 = C - 12, r2 = C - (i % 5 === 0 ? 26 : 19);
    g.beginPath(); g.moveTo(C + Math.cos(a) * r2, C + Math.sin(a) * r2);
    g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); g.stroke();
  }
  g.strokeStyle = '#7dffb0'; g.lineWidth = 3;
  g.beginPath(); g.arc(C, C, C - 14, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(C, C);
  g.lineTo(C + Math.cos(ang) * (C - 26), C + Math.sin(ang) * (C - 26)); g.stroke();
  g.fillStyle = '#fff'; g.font = `bold ${W > 130 ? 17 : 13}px sans-serif`; g.textAlign = 'center';
  g.fillText(String(Math.round(v.val)), C, C + 44);
}

function drawAttMini(v) {
  const cv = $('attMini'); const g = cv.getContext('2d');
  const C = 26;
  g.clearRect(0, 0, 52, 52);
  g.save(); g.beginPath(); g.arc(C, C, 24, 0, Math.PI * 2); g.clip();
  g.translate(C, C); g.rotate(-v.roll); g.translate(0, v.pitch * 40);
  g.fillStyle = '#3a8fd0'; g.fillRect(-26, -26, 52, 26);
  g.fillStyle = '#8a5a30'; g.fillRect(-26, 0, 52, 26);
  g.restore();
  g.strokeStyle = '#7dffb0'; g.lineWidth = 2;
  g.beginPath(); g.arc(C, C, 24, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(C - 8, C); g.lineTo(C + 8, C); g.stroke();
}

function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawRadar(state, world, rings) {
  const cv = $('radar'); const g = cv.getContext('2d');
  const W = 150, S = W / 5200; // world 5200 m across
  g.clearRect(0, 0, W, W);
  g.fillStyle = '#0d2033'; g.fillRect(0, 0, W, W);
  const px = (x) => (x + 2600) * S, pz = (z) => (z + 2600) * S;
  for (const isl of ISLANDS) {
    g.fillStyle = isl.kind === 'volcano' ? '#5a4038' : '#2a6a3e';
    g.strokeStyle = isl.kind === 'volcano' ? '#8a6f5c' : '#d9b380';
    g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(px(isl.x), pz(isl.z), isl.r * S * 0.92, isl.r * S * 0.92, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.strokeStyle = '#ffd27a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(px(STRIP.x - 230), pz(STRIP.z)); g.lineTo(px(STRIP.x + 230), pz(STRIP.z)); g.stroke();
  g.fillStyle = '#ff9a2a';
  g.beginPath(); g.arc(px(VILLAGE.x), pz(VILLAGE.z), 3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 1;
  g.beginPath(); g.arc(px(VILLAGE.x), pz(VILLAGE.z), 4.5, 0, Math.PI * 2); g.stroke();
  for (const r of (rings || [])) {
    if (!r.visible) continue;
    g.fillStyle = '#ffd27a';
    g.beginPath(); g.arc(px(r.position.x), pz(r.position.z), 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0a1a2a'; g.lineWidth = 1;
    g.beginPath(); g.arc(px(r.position.x), pz(r.position.z), 3, 0, Math.PI * 2); g.stroke();
  }
  const p = state.pos;
  g.save(); g.translate(px(p.x), pz(p.z)); g.rotate(Math.PI - state.hdg);
  g.fillStyle = '#fff'; g.strokeStyle = '#0a1a2a'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.10)'; // faint inner range ring
  g.beginPath(); g.arc(W / 2, W / 2, W / 4, 0, Math.PI * 2); g.stroke();
}

let toastT = null;
export function toast(msg, ms = 2600) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  if (toastT) clearTimeout(toastT);
  toastT = setTimeout(() => { t.style.display = 'none'; }, ms);
}

export function setMissionCard(mission, extra) {
  els.mTitle.textContent = `SORTIE 0${mission.id + 1} · ${mission.name}`;
  els.mObj.textContent = mission.goal;
  const prefix = mission.weather === 'storm' ? 'STORM FRONT · '
    : mission.weather === 'night' ? 'NIGHT · ' : 'GOLDEN HOUR · ';
  els.mSub.textContent = `${extra || ''}${prefix}PILOT ARUN "EMBER" · CENDRAWASIH-7`.trim();
}

export function updateHUD(h, state, world, viewMode) {
  els.spdVal.textContent = h.spdKt;
  els.altVal.textContent = h.altFt;
  els.aglVal.textContent = h.aglFt;
  els.vsiVal.textContent = h.vsi;
  els.thrVal.textContent = h.thr + '%';
  els.hdgVal.textContent = `HDG ${String(Math.round(h.hdg)).padStart(3, '0')}° ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(h.hdg / 45) % 8]}`;
  els.hdgTicks.textContent = [-30, -15, 0, 15, 30].map((o) => tickLabel(h.hdg + o)).join('   ');
  els.fuelBar.style.width = h.fuel + '%'; els.fuelPct.textContent = h.fuel + '%';
  // low fuel reads red everywhere it appears: bar, % text, warning chip
  els.fuelBar.style.background = h.fuel < 20 ? '#ff5040' : '#39c6ff';
  els.fuelPct.style.color = h.fuel < 20 ? '#ff7a6a' : '';
  els.hullBar.style.width = h.hull + '%'; els.hullPct.textContent = h.hull + '%';
  els.gearChip.textContent = h.gear ? 'GEAR DN' : 'GEAR UP';
  els.flapChip.textContent = 'FLP ' + h.flaps;
  els.gChip.textContent = h.g.toFixed(1) + 'G';
  els.viewVal.textContent = viewMode === 'cockpit' ? 'COCKPIT (C)' : 'CHASE (C)';
  els.windVal.textContent = state.mission.weather === 'storm' ? 'WIND 18 KT · GUSTS' : 'WIND 5 KT';
  // tapes: numbers around the current value
  els.spdScaleTop.innerHTML = `${h.spdKt + 32}<br>${h.spdKt + 12}`;
  els.spdScaleBot.innerHTML = `${Math.max(0, h.spdKt - 12)}<br>${Math.max(0, h.spdKt - 32)}`;
  els.altScaleTop.innerHTML = `${h.altFt + 200}<br>${h.altFt + 100}`;
  els.altScaleBot.innerHTML = `${Math.max(0, h.altFt - 100)}<br>${Math.max(0, h.altFt - 200)}`;
  // warning
  const warns = [];
  if (state.stalled) warns.push('STALL — NOSE DOWN, ADD POWER');
  else if (h.fuel < 20) warns.push(`LOW FUEL — ${h.fuel}% LEFT`);
  else if (state.g > state.mission.gLimit) warns.push(`OVER G — LIMIT ${state.mission.gLimit.toFixed(1)}G`);
  else if (state.timer > 0 && state.timer < 60) warns.push(`FRONT CLOSES IN ${Math.ceil(state.timer)} S`);
  if (warns.length) { els.warn.textContent = warns[0]; els.warn.style.display = 'block'; }
  else els.warn.style.display = 'none';
  // banner
  if (state.banner && state.bannerT > 0) {
    els.banner.style.display = 'block';
    els.bannerBig.textContent = state.banner.big;
    els.bannerSub.textContent = state.banner.sub;
  } else els.banner.style.display = 'none';
  // mission objective live counts
  const m = state.mission;
  if (m.type === 'rings' || m.type === 'nightrings') els.mObj.textContent = `${m.goal} (${state.rings}/${m.type === 'rings' ? 8 : 5})`;
  else if (m.type === 'drop') els.mObj.textContent = `DROP SUPPLIES (${state.drops}/3) · FRONT ETA ${fmtClock(state.timer)}`;
  else if (m.type === 'rescue') els.mObj.textContent = state.pickedUp ? 'RETURN TO RWY 09' : 'LAND AT THE FAR FIELD';
  else if (m.type === 'stormland') els.mObj.textContent = `LAND BEFORE THE FRONT CLOSES · ${Math.ceil(state.timer)} S`;
  // storm pressure line: front ETA + low fuel + G-limit, all from the same
  // state the bars and gauges read, so the numbers can never disagree
  if (m.weather === 'storm') {
    const parts = [`STORM FRONT ETA ${fmtClock(state.timer)}`];
    if (h.fuel < 25) parts.push(`LOW FUEL ${h.fuel}%`);
    parts.push(`G ${h.g.toFixed(1)} / ${m.gLimit.toFixed(1)} LIMIT`);
    els.mPress.textContent = (h.fuel < 20 ? '⚠ ' : '') + parts.join(' · ');
    els.mPress.classList.toggle('hot', h.fuel < 20);
    els.mPress.style.display = 'block';
  } else els.mPress.style.display = 'none';
  // gauges
  drawGauge($('gAir'), 'air', { val: h.spdKt });
  drawGauge($('gAtt'), 'att', { roll: state.roll, pitch: state.pitch });
  drawGauge($('gAlt'), 'alt', { val: h.altFt });
  drawGauge($('gCmp'), 'cmp', { hdg: h.hdg });
  drawGauge($('gRpm'), 'rpm', { val: state.throttle * 2400 + 300 });
  drawGauge($('gFuel'), 'fuel', { val: state.fuel * 2.4 }); // 240 L tank
  drawGauge($('gVsi'), 'vsi', { val: h.vsi });
  drawGauge($('gTurn'), 'turn', { roll: state.roll });
  // cockpit warning lights + data strip
  els.warnStall.classList.toggle('lit', !!state.stalled);
  els.warnGear.classList.toggle('lit', !state.gear && h.aglFt < 900);
  els.warnFuel.classList.toggle('lit', h.fuel < 20);
  els.dataStrip.textContent = `CENDRAWASIH-7 · TRIM 0 · FLAPS ${h.flaps}`;
  drawAttMini({ roll: state.roll, pitch: state.pitch });
  $('ckThr').textContent = h.thr + '%'; $('ckFuel').textContent = h.fuel + '%';
  $('ckHull').textContent = h.hull + '%'; $('ckGear').textContent = h.gear ? 'DOWN' : 'UP';
  $('ckFlp').textContent = h.flaps;
  drawRadar(state, world, world.rings);
}
