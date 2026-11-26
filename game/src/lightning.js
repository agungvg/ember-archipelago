// Lightning: one jagged branched bolt + a flash that spikes and decays.
// The bolt is a thin LineSegments random walk from the cloud base down to
// the terrain, with two short side branches — never a pillar. The flash is
// a point light at the strike plus a sky-brightening level the world applies
// (world.flash), so the clouds light up with the bolt. In shot mode the
// caller freezes the flash at peak so the capture shows bolt + lit clouds.
import * as THREE from 'three';

const FLASH_DECAY = 0.4; // seconds from spike to dark

export function createLightning(scene, rng) {
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const geo = new THREE.BufferGeometry();
  const bolt = new THREE.LineSegments(geo, mat);
  bolt.visible = false;
  bolt.frustumCulled = false;
  scene.add(bolt);

  const light = new THREE.PointLight(0xcfe0ff, 0, 2200, 1.6);
  scene.add(light);

  let flash = 0;
  let frozen = false;

  function walk(x, y, z, steps, spread, down, pts) {
    let px = x, py = y, pz = z;
    const out = [];
    for (let i = 0; i < steps; i++) {
      const nx = px + (rng() - 0.5) * spread;
      const ny = py - down * (0.7 + rng() * 0.6);
      const nz = pz + (rng() - 0.5) * spread;
      out.push([px, py, pz], [nx, ny, nz]);
      px = nx; py = ny; pz = nz;
    }
    return { end: [px, py, pz], segs: out };
  }

  function strike(x, z, groundY) {
    const topY = 260; // cloud base
    const segs = [];
    // trunk: jagged walk down to the terrain
    let px = x, py = topY, pz = z;
    const trunkPts = [[px, py, pz]];
    while (py > groundY + 6) {
      const nx = px + (rng() - 0.5) * 18;
      const ny = Math.max(py - (9 + rng() * 9), groundY);
      const nz = pz + (rng() - 0.5) * 18;
      segs.push([px, py, pz], [nx, ny, nz]);
      trunkPts.push([nx, ny, nz]);
      px = nx; py = ny; pz = nz;
    }
    // two short branches off the upper/middle trunk
    for (const t of [0.3, 0.6]) {
      const i = Math.min(trunkPts.length - 2, Math.floor(trunkPts.length * t));
      const [bx, by, bz] = trunkPts[i];
      const b = walk(bx, by, bz, 4, 26, 8);
      segs.push(...b.segs);
    }
    const pos = new Float32Array(segs.length * 3);
    const col = new Float32Array(segs.length * 3);
    const white = new THREE.Color(1, 1, 1);
    const pale = new THREE.Color(0.62, 0.72, 1);
    const tmp = new THREE.Color();
    for (let i = 0; i < segs.length; i++) {
      const [sx, sy, sz] = segs[i];
      pos[i * 3] = sx; pos[i * 3 + 1] = sy; pos[i * 3 + 2] = sz;
      // brighter near the cloud, cooler toward the ground
      const f = Math.max(0, Math.min(1, (sy - groundY) / (topY - groundY)));
      tmp.copy(pale).lerp(white, f);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    light.position.set(x, (topY + groundY) / 2, z);
    flash = 1;
    frozen = false;
    bolt.visible = true;
  }

  return {
    strike,
    freezePeak() { flash = 1; frozen = true; },
    update(dt) {
      if (!frozen) flash = Math.max(0, flash - dt / FLASH_DECAY);
      mat.opacity = flash * 0.95;
      light.intensity = flash * 9000;
      if (flash <= 0) bolt.visible = false;
      return flash;
    },
  };
}
