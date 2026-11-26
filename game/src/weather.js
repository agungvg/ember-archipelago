// Weather: rain as slanted LineSegments streaks (never square confetti),
// drifting with the wind around the plane.
import * as THREE from 'three';

export function createRain(scene, count = 1400) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    speeds[i] = 55 + Math.random() * 35;
    pos[i * 6] = (Math.random() - 0.5) * 180;
    pos[i * 6 + 1] = Math.random() * 120;
    pos[i * 6 + 2] = (Math.random() - 0.5) * 180;
    pos[i * 6 + 3] = pos[i * 6] - 3.5;
    pos[i * 6 + 4] = pos[i * 6 + 1] - 14;
    pos[i * 6 + 5] = pos[i * 6 + 2] + 1.8;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xbfd4e8, transparent: true, opacity: 0.85 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.visible = false;
  lines.frustumCulled = false;
  scene.add(lines);
  return {
    lines,
    update(dt, centre) {
      if (!lines.visible) return;
      const a = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        a[i * 6 + 1] -= speeds[i] * dt;
        a[i * 6] -= 8 * dt; a[i * 6 + 2] += 4 * dt;
        a[i * 6 + 3] = a[i * 6] - 3.5;
        a[i * 6 + 4] = a[i * 6 + 1] - 14;
        a[i * 6 + 5] = a[i * 6 + 2] + 1.8;
        // wrap inside a box centred on the plane
        let dx = a[i * 6] - centre.x, dy = a[i * 6 + 1] - centre.y, dz = a[i * 6 + 2] - centre.z;
        if (dy < -60) dy += 120;
        if (dx > 90) dx -= 180; else if (dx < -90) dx += 180;
        if (dz > 90) dz -= 180; else if (dz < -90) dz += 180;
        a[i * 6] = centre.x + dx; a[i * 6 + 1] = centre.y + dy; a[i * 6 + 2] = centre.z + dz;
        a[i * 6 + 3] = a[i * 6] - 3.5; a[i * 6 + 4] = a[i * 6 + 1] - 14; a[i * 6 + 5] = a[i * 6 + 2] + 1.8;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
