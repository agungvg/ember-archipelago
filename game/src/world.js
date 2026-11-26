// Ember Archipelago — world: low islands, glittering sea, golden-hour sky.
// Own words, written fresh for the rebuild. No code copied from the old entry.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Low islands only — max ~120 m. The volcano is a far, hazy background island.
export const ISLANDS = [
  { x: 350, z: -150, r: 750, h: 115, kind: 'main' },      // strip + village + turbines
  { x: -950, z: 450, r: 560, h: 95, kind: 'green' },
  { x: 1050, z: 750, r: 480, h: 72, kind: 'green' },
  { x: -450, z: -1250, r: 620, h: 100, kind: 'green' },
  { x: 1500, z: -950, r: 520, h: 82, kind: 'green' },
  { x: 2200, z: -2000, r: 900, h: 260, kind: 'volcano' }, // far + hazy, never the frame
  { x: -2200, z: -800, r: 420, h: 48, kind: 'far' },
  { x: 2600, z: 700, r: 440, h: 55, kind: 'far' },
];

export const STRIP = { x: 250, z: -150, len: 460, wid: 36, hdg: Math.PI / 2 }; // runway 09, east
export const VILLAGE = { x: 0, z: 270 };

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function heightAt(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (isl.kind === 'volcano') {
      const d = Math.sqrt(d2);
      h += isl.h * Math.pow(Math.max(0, 1 - d), 1.35);
      h -= 46 * Math.exp(-(dx * dx + dz * dz) / (130 * 130)); // crater dip
    } else {
      h += isl.h * Math.exp(-d2 * 3.2); // steep falloff: narrow beach, sea right up to the hills
    }
  }
  // rolling noise, small against the island shapes
  const n = Math.sin(x * 0.011 + 1.7) * Math.sin(z * 0.013 - 0.6)
    + 0.5 * Math.sin(x * 0.031 - z * 0.027 + 2.3)
    + 0.25 * Math.sin(x * 0.071 + z * 0.053);
  h += n * 4.5 * Math.min(1, h / 40);
  // sea floor: the far field sits 3 m under the water plane, so the sea is
  // unambiguously water — before this the ~0 m skirt z-fought with the
  // water plane and rendered as dry brown sand in some runs
  h -= 3;
  // flatten the strip so the runway sits on level ground
  const u = x - STRIP.x, v = z - STRIP.z;
  const inU = 1 - smoothstep(230, 280, Math.abs(u));
  const inV = 1 - smoothstep(30, 70, Math.abs(v));
  const f = inU * inV;
  if (f > 0) h = h * (1 - f) + 10 * f;
  // open approach valley west of the strip: a flat coastal plain so the
  // runway is visible on final instead of hiding behind the island dome
  const vf = (1 - smoothstep(90, 170, Math.abs(v)))
    * smoothstep(-750, -550, x) * (1 - smoothstep(180, 300, x));
  if (vf > 0) h = h * (1 - vf) + 12 * vf;
  return h;
}

function blobTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const blobs = [[70, 70, 52], [130, 60, 62], [190, 74, 48], [110, 88, 44], [170, 92, 40]];
  for (const [x, y, r] of blobs) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,220,150,1)');
  grad.addColorStop(0.35, 'rgba(255,170,90,0.55)');
  grad.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const SKY_PRESETS = {
  golden: {
    zenith: new THREE.Color(0x4a3a8c), mid: new THREE.Color(0xf2828f),
    horizon: new THREE.Color(0xffa64d), fog: new THREE.Color(0xffa64d),
    fogDensity: 0.00042, sunI: 2.6, hemiI: 0.95, exposure: 1.05, cloudTint: 0xffc4a0, cloudOp: 0.75,
  },
  dusk: {
    zenith: new THREE.Color(0x1c1445), mid: new THREE.Color(0x9a4a7a),
    horizon: new THREE.Color(0xe07038), fog: new THREE.Color(0xe07038),
    fogDensity: 0.0005, sunI: 1.7, hemiI: 0.6, exposure: 1.0, cloudTint: 0xe89a90, cloudOp: 0.7,
  },
  night: {
    zenith: new THREE.Color(0x0a0824), mid: new THREE.Color(0x3a2350),
    horizon: new THREE.Color(0x8a3a30), fog: new THREE.Color(0x8a3a30),
    fogDensity: 0.0006, sunI: 0.7, hemiI: 0.35, exposure: 0.95, cloudTint: 0x8a7aa8, cloudOp: 0.55,
  },
  storm: {
    // TRUE storm dark: near-black blue zenith, dark slate mid, NO orange
    // horizon — the old warm preset + flash wash is why the storm shot
    // read as a pale pink day instead of a thunderstorm.
    zenith: new THREE.Color(0x08070f), mid: new THREE.Color(0x181425),
    horizon: new THREE.Color(0x241f30), fog: new THREE.Color(0x1a1822),
    fogDensity: 0.0011, sunI: 0.15, hemiI: 0.28, exposure: 0.9, cloudTint: 0x232030, cloudOp: 0.85,
  },
};

export function createWorld(scene, seed = 1) {
  const rng = mulberry32(seed);
  const sunDir = new THREE.Vector3(0.766, 0.17, -0.643).normalize(); // low sun, azimuth ~130 deg: ahead-left on the ring run and the landing approach, so the glitter path and the disc sit top-left in both

  scene.fog = new THREE.FogExp2(0xff9e46, 0.00042);

  // ---- lights: one warm key + cool fill ----
  const sun = new THREE.DirectionalLight(0xffb36b, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -700; sun.shadow.camera.right = 700;
  sun.shadow.camera.top = 700; sun.shadow.camera.bottom = -700;
  sun.shadow.camera.near = 200; sun.shadow.camera.far = 7000;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 2.0;
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0x8a7fd0, 0x5a3a28, 0.85);
  scene.add(hemi);

  // ---- sky dome: 3-stop gradient + visible sun disc + halo ----
  // sunVis kills the disc/halo/glow in storm: a thunderstorm sky has the
  // sun behind the cloud deck, never a bright disc in frame.
  const skyUniforms = {
    sunDir: { value: sunDir.clone() },
    sunVis: { value: 1.0 },
    zenith: { value: new THREE.Color(0x3a2a6e) },
    mid: { value: new THREE.Color(0xe86a8a) },
    horizon: { value: new THREE.Color(0xff9e46) },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(8800, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 sunDir, zenith, mid, horizon; uniform float sunVis; varying vec3 vDir;
        void main(){
          float y = clamp(vDir.y, -0.08, 1.0);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.18, y));
          col = mix(col, zenith, smoothstep(0.12, 0.42, y));
          float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          col += vec3(1.0, 0.75, 0.45) * pow(d, 350.0) * 0.9 * sunVis;    // halo
          col += vec3(1.0, 0.6, 0.3) * pow(d, 24.0) * 0.22 * sunVis;     // wide glow
          col += vec3(1.0, 0.85, 0.55) * pow(d, 8.0) * 0.30 * sunVis;    // warm wash around the sun
          col += vec3(1.0, 0.95, 0.8) * smoothstep(0.9995, 0.9998, d) * 2.2 * sunVis; // disc
          if (vDir.y < 0.0) col = mix(col, horizon * 0.55, clamp(-vDir.y * 6.0, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  scene.add(sky);

  // ---- terrain: heightfield with biome bands + noise ----
  const SIZE = 4200, SEG = 220;
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xd9b380), wetSand = new THREE.Color(0xb98f5e);
  const grassA = new THREE.Color(0x4a7a33), grassB = new THREE.Color(0x6a9a42);
  const scrub = new THREE.Color(0x6b7a35), rock = new THREE.Color(0x8a6f5c);
  const basalt = new THREE.Color(0x3a3230), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    // slope from neighbours
    const sx = heightAt(x + 8, z) - heightAt(x - 8, z);
    const sz = heightAt(x, z + 8) - heightAt(x, z - 8);
    const slope = Math.sqrt(sx * sx + sz * sz) / 16;
    const j = (Math.sin(x * 0.37 + z * 0.53) * 0.5 + Math.sin(x * 0.11 - z * 0.19) * 0.5) * 0.14;
    const dv = new THREE.Vector3(x - 2200, 0, z + 2000).length();
    if (h < 3) tmp.copy(wetSand);
    else if (h < 2.5) tmp.copy(sand);
    else if (dv < 520) tmp.copy(basalt);
    else if (h > 105 || slope > 1.15) tmp.copy(rock);
    else if (slope > 0.8) tmp.copy(scrub).lerp(grassB, 0.35); // steep but vegetated valley walls, not bare brown rock
    else if (h > 55) tmp.copy(scrub);
    else tmp.copy(grassA).lerp(grassB, Math.max(0, Math.min(1, h / 60 + j)));
    const b = 1 + j;
    colors[i * 3] = tmp.r * b; colors[i * 3 + 1] = tmp.g * b; colors[i * 3 + 2] = tmp.b * b;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0.0,
  }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ---- sea: analytic waves, sun-glitter path, foam rings at shorelines ----
  const islandUniforms = ISLANDS.map((isl) => new THREE.Vector4(
    isl.x, isl.z, isl.r, isl.r * 1.12)); // foam radius where the gaussian meets the water
  const waterUniforms = {
    time: { value: 0 },
    sunDir: { value: sunDir.clone() },
    horizon: { value: new THREE.Color(0xff9e46) },
    glitter: { value: 1.0 }, // storm kills the sun-glitter path (sun is behind cloud)
    islands: { value: islandUniforms },
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms, fog: false,
      vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0);
        vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float time; uniform vec3 sunDir, horizon; uniform vec4 islands[8];
        uniform float glitter;
        varying vec3 vWorld;
        float waveH(vec2 p, float t){
          return sin(p.x*0.021 + t*0.9)*0.55 + sin(p.y*0.017 - t*0.7)*0.5
               + sin((p.x+p.y)*0.011 + t*0.5)*0.7 + sin(p.x*0.045 - t*1.3)*0.22;
        }
        void main(){
          vec2 p = vWorld.xz;
          float e = 2.0;
          float hx = waveH(p+vec2(e,0.0), time) - waveH(p-vec2(e,0.0), time);
          float hz = waveH(p+vec2(0.0,e), time) - waveH(p-vec2(0.0,e), time);
          vec3 n = normalize(vec3(-hx*0.22, 1.0, -hz*0.22));
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
          vec3 deep = vec3(0.035, 0.19, 0.24);
          vec3 shal = vec3(0.07, 0.38, 0.42);
          vec3 col = mix(deep, shal, clamp(waveH(p, time)*0.35+0.5, 0.0, 1.0));
          vec3 skyRef = mix(horizon*0.9, vec3(0.35,0.25,0.5), clamp(viewDir.y*2.0, 0.0, 1.0));
          col = mix(col, skyRef, clamp(fres*0.5+0.05, 0.0, 1.0)); // sea stays teal; only the glitter path goes orange
          vec3 refl = reflect(-normalize(sunDir), n);
          float g = max(dot(refl, viewDir), 0.0);
          col += vec3(1.0, 0.62, 0.28) * pow(g, 600.0) * 3.2 * glitter; // glitter path
          col += vec3(1.0, 0.6, 0.28) * pow(g, 150.0) * 0.8 * glitter;  // mid glitter
          col += vec3(1.0, 0.55, 0.25) * pow(g, 48.0) * 0.3 * glitter;  // broad sheen
          float foam = 0.0;
          for (int i = 0; i < 8; i++) {
            float d = distance(p, islands[i].xy);
            float band = 1.0 - smoothstep(0.0, 16.0, abs(d - islands[i].w));
            foam = max(foam, band * (0.55 + 0.45*sin(d*0.9 + time*1.4)));
          }
          col = mix(col, vec3(0.95, 0.96, 0.92), foam * 0.75);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  scene.add(water);

  // ---- clouds: billboard groups, pink-orange undersides ----
  const blobTex = blobTexture();
  const clouds = [];
  const cloudGroup = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const grp = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.SpriteMaterial({
        map: blobTex, color: 0xffc4a0, transparent: true, opacity: 0.7, fog: false, depthWrite: false,
      });
      const s = new THREE.Sprite(m);
      s.position.set((rng() - 0.5) * 320, (rng() - 0.5) * 26, (rng() - 0.5) * 120);
      s.scale.set(260 + rng() * 260, 70 + rng() * 60, 1);
      grp.add(s);
    }
    grp.position.set((rng() - 0.5) * 5200, 320 + rng() * 220, (rng() - 0.5) * 5200);
    grp.userData.speed = 2 + rng() * 3;
    clouds.push(grp); cloudGroup.add(grp);
  }
  scene.add(cloudGroup);

  // ---- storm cloud masses (hidden until storm preset) ----
  // Dense dark deck: 16 big overlapping masses so the storm sky reads as
  // a solid thunderhead ceiling, not a few grey puffs over a bright sky.
  const stormGroup = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const m = new THREE.SpriteMaterial({
      map: blobTex, color: 0x191820, transparent: true, opacity: 0.85, fog: false, depthWrite: false,
    });
    const s = new THREE.Sprite(m);
    s.position.set((rng() - 0.5) * 3600, 240 + rng() * 200, (rng() - 0.5) * 3600);
    s.scale.set(600 + rng() * 500, 170 + rng() * 120, 1);
    stormGroup.add(s);
  }
  stormGroup.visible = false;
  scene.add(stormGroup);

  // ---- trees: two instanced meshes, clustered in valleys ----
  const treeSpots = [];
  const clusters = [];
  for (let c = 0; c < 42; c++) {
    const isl = ISLANDS[Math.floor(rng() * 5)]; // not the volcano / far islands
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * isl.r * 0.85;
    const cx = isl.x + Math.cos(a) * rr, cz = isl.z + Math.sin(a) * rr;
    const h = heightAt(cx, cz);
    if (h < 9 || h > 72) continue;
    clusters.push([cx, cz]);
  }
  for (const [cx, cz] of clusters) {
    const n = 22 + Math.floor(rng() * 22);
    for (let i = 0; i < n; i++) {
      const x = cx + (rng() - 0.5) * 130, z = cz + (rng() - 0.5) * 130;
      const h = heightAt(x, z);
      if (h < 7 || h > 78) continue;
      treeSpots.push([x, h, z, 0.7 + rng() * 0.9, rng() * Math.PI * 2]);
    }
  }
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 4.5, 5);
  const canopyGeo = new THREE.ConeGeometry(3.4, 10, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 1 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const greens = [new THREE.Color(0x2f6b2a), new THREE.Color(0x3f7d33), new THREE.Color(0x55853a), new THREE.Color(0x6b8f3a)];
  treeSpots.forEach(([x, h, z, s, rot], i) => {
    q.setFromAxisAngle(up, rot);
    m4.compose(new THREE.Vector3(x, h + 2.2 * s, z), q, new THREE.Vector3(s, s, s));
    trunks.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, h + (4.5 + 4.2) * s, z), q, new THREE.Vector3(s, s, s));
    canopies.setMatrixAt(i, m4);
    canopies.setColorAt(i, greens[Math.floor(rng() * greens.length)]);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  scene.add(trunks); scene.add(canopies);

  // wind lean: in a storm every tree bends ~10 deg downwind; upright otherwise.
  // Recomposes the same instanced matrices with a lean quaternion premultiplied.
  const leanQ = new THREE.Quaternion();
  function applyTreeLean(lean) {
    leanQ.setFromEuler(new THREE.Euler(0, 0, -lean));
    treeSpots.forEach(([x, h, z, s, rot], i) => {
      q.setFromAxisAngle(up, rot).premultiply(leanQ);
      m4.compose(new THREE.Vector3(x, h + 2.2 * s, z), q, new THREE.Vector3(s, s, s));
      trunks.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, h + (4.5 + 4.2) * s, z), q, new THREE.Vector3(s, s, s));
      canopies.setMatrixAt(i, m4);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
  }

  // ---- village: instanced houses with varied roof colours ----
  const houseSpots = [];
  for (let i = 0; i < 46; i++) {
    const x = VILLAGE.x + (rng() - 0.5) * 260, z = VILLAGE.z + (rng() - 0.5) * 170;
    const h = heightAt(x, z);
    if (h < 6 || h > 40) continue;
    houseSpots.push([x, h, z, rng() * Math.PI]);
  }
  for (let i = 0; i < 18; i++) { // scattered shore houses on island B
    const a = rng() * Math.PI * 2, rr = 300 + rng() * 180;
    const x = -950 + Math.cos(a) * rr, z = 450 + Math.sin(a) * rr;
    const h = heightAt(x, z);
    if (h < 6 || h > 40) continue;
    houseSpots.push([x, h, z, rng() * Math.PI]);
  }
  const wallGeo = new THREE.BoxGeometry(7, 4.2, 6);
  const roofGeo = new THREE.ConeGeometry(5.4, 3.2, 4);
  const walls = new THREE.InstancedMesh(wallGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), houseSpots.length);
  const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), houseSpots.length);
  const wallCols = [new THREE.Color(0xf2e6c8), new THREE.Color(0xe8dcc0), new THREE.Color(0xdfe8ee)];
  const roofCols = [new THREE.Color(0xc0452f), new THREE.Color(0x2f5a8a), new THREE.Color(0xd08030), new THREE.Color(0xe8e4da)];
  houseSpots.forEach(([x, h, z, rot], i) => {
    q.setFromAxisAngle(up, rot);
    m4.compose(new THREE.Vector3(x, h + 2.1, z), q, new THREE.Vector3(1, 1, 1));
    walls.setMatrixAt(i, m4);
    walls.setColorAt(i, wallCols[Math.floor(rng() * wallCols.length)]);
    m4.compose(new THREE.Vector3(x, h + 5.8, z), q, new THREE.Vector3(1, 1, 1));
    roofs.setMatrixAt(i, m4);
    roofs.setColorAt(i, roofCols[Math.floor(rng() * roofCols.length)]);
  });
  walls.instanceMatrix.needsUpdate = true; roofs.instanceMatrix.needsUpdate = true;
  walls.castShadow = true;
  scene.add(walls); scene.add(roofs);

  // village lights (warm points, shown at dusk / night / storm)
  const lightGeo = new THREE.BufferGeometry();
  const lightPos = new Float32Array(houseSpots.length * 3);
  houseSpots.forEach(([x, h, z], i) => { lightPos[i * 3] = x; lightPos[i * 3 + 1] = h + 3; lightPos[i * 3 + 2] = z; });
  lightGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3));
  const villageLights = new THREE.Points(lightGeo, new THREE.PointsMaterial({
    color: 0xffc060, size: 7, sizeAttenuation: false, transparent: true, opacity: 0,
  }));
  scene.add(villageLights);

  // ---- wind turbines on the main island ridge ----
  const turbineHubs = [];
  const turbineSpots = [[520, -330], [590, -280], [660, -330], [730, -270]];
  for (const [tx, tz] of turbineSpots) {
    const th = heightAt(tx, tz);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 36, 8),
      new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.5, metalness: 0.3 }));
    pole.position.y = 18; pole.castShadow = true; g.add(pole);
    const hub = new THREE.Group(); hub.position.y = 36;
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 15, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45 }));
      blade.position.y = 7.5;
      const holder = new THREE.Group(); holder.rotation.z = (b / 3) * Math.PI * 2;
      holder.add(blade); hub.add(holder);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.5 }));
    hub.add(nose);
    g.add(hub); turbineHubs.push(hub);
    g.position.set(tx, th, tz);
    g.rotation.y = Math.PI / 2.6;
    scene.add(g);
  }

  // ---- lighthouse on the point ----
  const lh = new THREE.Group();
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.8 }));
  lhBase.position.y = 10; lh.add(lhBase);
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 3.4, 12),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.8 }));
  lhBand.position.y = 12; lh.add(lhBand);
  const lhLamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffc040, emissiveIntensity: 2.2 }));
  lhLamp.position.y = 21.5; lh.add(lhLamp);
  const glowTex = glowTexture();
  const lhGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd080, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  lhGlow.scale.set(26, 26, 1); lhGlow.position.y = 21.5; lh.add(lhGlow);
  lh.position.set(980, heightAt(980, -520), -520);
  scene.add(lh);

  // ---- river winding DOWN the main island to the shore (never uphill) ----
  const riverPts = [];
  const riverPath = [[400, -350], [600, -420], [800, -480], [1000, -560], [1150, -620]];
  for (const [rx, rz] of riverPath) riverPts.push(new THREE.Vector3(rx, 0, rz));
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 48, 7, 5, false);
  riverGeo.scale(1, 0.12, 1);
  const river = new THREE.Mesh(riverGeo, new THREE.MeshStandardMaterial({
    color: 0x2f8f96, roughness: 0.25, metalness: 0.1, emissive: 0x0a3038, emissiveIntensity: 0.4,
  }));
  // lay the ribbon on the terrain
  const rp = riverGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), z = rp.getZ(i);
    rp.setY(i, Math.max(1.2, heightAt(x, z) + 0.6));
  }
  riverGeo.computeVertexNormals();
  scene.add(river);

  // ---- runway: asphalt, centreline, edge lights, windsock ----
  const stripGroup = new THREE.Group();
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(STRIP.len, STRIP.wid),
    new THREE.MeshStandardMaterial({ color: 0x2e3138, roughness: 0.95 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 12.45; asphalt.receiveShadow = true;
  stripGroup.add(asphalt);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf2f2ea });
  for (let d = -200; d <= 200; d += 40) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), dashMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(d, 12.55, 0); stripGroup.add(dash);
  }
  for (const s of [-1, 1]) {
    for (let d = -210; d <= 210; d += 70) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.2), dashMat);
      bar.rotation.x = -Math.PI / 2; bar.position.set(d, 12.55, s * 13); stripGroup.add(bar);
    }
  }
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffc040, emissiveIntensity: 1.6 });
  for (const s of [-1, 1]) for (let d = -220; d <= 220; d += 44) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), edgeMat);
    lamp.position.set(d, 12.9, s * 18.5); stripGroup.add(lamp);
  }
  const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 9, 6),
    new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.6 }));
  sockPole.position.set(-240, 14.5, 26); stripGroup.add(sockPole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.7, side: THREE.DoubleSide }));
  sock.rotation.z = Math.PI / 2; sock.position.set(-236, 18.4, 26); stripGroup.add(sock);
  stripGroup.position.set(STRIP.x, 0, STRIP.z);
  scene.add(stripGroup);

  // ---- volcano crater glow + light smoke column ----
  const crater = new THREE.Mesh(new THREE.CircleGeometry(95, 24),
    new THREE.MeshBasicMaterial({ color: 0xff5a1e }));
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(2200, heightAt(2200, -2000) + 2, -2000);
  scene.add(crater);
  const smokeGroup = new THREE.Group();
  const smokeSprites = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.SpriteMaterial({
      map: blobTex, color: 0xd8a08a, transparent: true, opacity: 0.16, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(m);
    s.position.set(2200 + (rng() - 0.5) * 60, heightAt(2200, -2000) + 40 + i * 26, -2000 + (rng() - 0.5) * 60);
    s.scale.set(70 + i * 14, 34 + i * 6, 1);
    smokeSprites.push(s); smokeGroup.add(s);
  }
  scene.add(smokeGroup);

  // ---- gold rings (sortie 1 / night) ----
  const rings = [];
  const ringPaths = {
    ringRun: [
      [-400, 58, 1100], [-100, 65, 850], [150, 80, 550], [350, 125, 250],
      [550, 140, 0], [800, 130, -350], [600, 130, -750], [200, 125, -900],
    ],
    night: [
      [-400, 58, 1100], [-100, 65, 850], [150, 80, 550], [350, 125, 250], [550, 140, 0],
    ],
  };
  function makeRing(x, y, z) {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(17, 1.3, 12, 42),
      new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff9a00, emissiveIntensity: 1.4, roughness: 0.35, metalness: 0.4 }));
    g.add(torus);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffc050, transparent: true, opacity: 0.5, depthWrite: false,
    }));
    glow.scale.set(70, 70, 1); g.add(glow);
    g.position.set(x, y, z);
    g.visible = false;
    scene.add(g);
    return g;
  }
  for (const p of ringPaths.ringRun) rings.push(makeRing(...p));
  const nightRings = ringPaths.night.map((p) => makeRing(...p));

  // ---- drop-zone marker over the village: GROUND ONLY, no light column ----
  // The old vertical beam read as a lightsaber / second lightning bolt, so
  // it is gone entirely: no cylinder, no core, no glow pillar. The drop
  // zone is marked on the ground alone — a flat painted ring, a supply
  // crate sitting on the dirt, a small blinking beacon, thin smoke.
  const dropGroup = new THREE.Group();
  const dropY = heightAt(VILLAGE.x, VILLAGE.z);
  const dropRing = new THREE.Mesh(new THREE.RingGeometry(10, 14, 32),
    new THREE.MeshBasicMaterial({ color: 0xffb63d, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  dropRing.rotation.x = -Math.PI / 2; dropRing.position.y = 1.0; dropGroup.add(dropRing);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(11, 6, 11),
    new THREE.MeshStandardMaterial({ color: 0xd08020, roughness: 0.85 }));
  crate.position.y = 3; crate.castShadow = true; dropGroup.add(crate);
  const crateLid = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.1, 11.6),
    new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.85 }));
  crateLid.position.y = 6.5; dropGroup.add(crateLid);
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x3a2a10, roughness: 0.9 });
  for (const [w, d, px, pz] of [[1.6, 12, 0, 0], [12, 1.6, 0, 0]]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), strapMat);
    strap.position.set(px, 7.2, pz); dropGroup.add(strap);
  }
  const beaconPole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 10, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.7 }));
  beaconPole.position.set(16, 5, 0); dropGroup.add(beaconPole);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x881111, emissive: 0xff2222, emissiveIntensity: 2, roughness: 0.4,
  });
  const beaconLamp = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), beaconMat);
  beaconLamp.position.set(16, 10.4, 0); dropGroup.add(beaconLamp);
  const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff4444, transparent: true, opacity: 0.6, depthWrite: false,
  }));
  beaconGlow.scale.set(26, 26, 1); beaconGlow.position.set(16, 10.4, 0); dropGroup.add(beaconGlow);
  const dropSmoke = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.SpriteMaterial({
      map: blobTex, color: 0x9aa0a8, transparent: true, opacity: 0.3, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(m);
    s.position.set(-6 + i * 6, 9 + i * 8, 4 - i * 4);
    s.scale.set(22 + i * 8, 12 + i * 5, 1);
    dropSmoke.push(s); dropGroup.add(s);
  }
  dropGroup.position.set(VILLAGE.x, dropY, VILLAGE.z);
  dropGroup.visible = false;
  scene.add(dropGroup);

  // warm apron floodlight over the strip — only on in the dusk preset
  // (the debrief shot): the parked plane is backlit at dusk, so without
  // it the plane vanishes against the dark dome behind the strip
  const parkLight = new THREE.SpotLight(0xffa050, 0, 220, 0.55, 0.6, 2);
  parkLight.position.set(250, 35, -120);
  parkLight.target.position.set(250, 12, -150);
  scene.add(parkLight); scene.add(parkLight.target);

  let presetName = 'golden';
  // lightning flash: base preset colours are remembered so flash(f) can
  // brighten the sky toward white and restore it exactly at f = 0
  const baseSky = {
    zenith: SKY_PRESETS.golden.zenith.clone(), mid: SKY_PRESETS.golden.mid.clone(),
    horizon: SKY_PRESETS.golden.horizon.clone(), fog: SKY_PRESETS.golden.fog.clone(),
    cloud: new THREE.Color(SKY_PRESETS.golden.cloudTint),
    stormCloud: new THREE.Color(0x191820), // storm masses keep their own dark base
    sunI: SKY_PRESETS.golden.sunI, hemiI: SKY_PRESETS.golden.hemiI,
  };
  const WHITE = new THREE.Color(0xffffff);
  const FLASH_TINT = new THREE.Color(0x8a90b8); // cool slate-blue, NOT white
  function flash(f) {
    // In a storm the flash lights the bolt and the clouds from within but
    // the sky stays DARK — even the reduced wash still lifted the whole
    // frame toward grey at flash peak, so the storm lerps are cut again
    // (sky 0.16, clouds 0.22): the bolt stays the bright thing, not the sky.
    f = Math.max(0, Math.min(1, f));
    const isStorm = presetName === 'storm';
    const tint = isStorm ? FLASH_TINT : WHITE;
    const skyLerp = isStorm ? 0.16 : 0.55;
    skyUniforms.zenith.value.copy(baseSky.zenith).lerp(tint, f * skyLerp);
    skyUniforms.mid.value.copy(baseSky.mid).lerp(tint, f * skyLerp);
    skyUniforms.horizon.value.copy(baseSky.horizon).lerp(tint, f * (isStorm ? 0.12 : 0.5));
    scene.fog.color.copy(baseSky.fog).lerp(tint, f * (isStorm ? 0.10 : 0.4));
    sun.intensity = baseSky.sunI + f * (isStorm ? 0.15 : 2.0);
    hemi.intensity = baseSky.hemiI + f * (isStorm ? 0.12 : 1.4);
    for (const c of clouds) for (const s of c.children) s.material.color.copy(baseSky.cloud).lerp(tint, f * 0.5);
    for (const s of stormGroup.children) s.material.color.copy(baseSky.stormCloud).lerp(tint, f * (isStorm ? 0.22 : 0.45));
  }
  function setPreset(name) {
    presetName = name;
    const p = SKY_PRESETS[name] || SKY_PRESETS.golden;
    const isStorm = name === 'storm';
    baseSky.zenith.copy(p.zenith); baseSky.mid.copy(p.mid); baseSky.horizon.copy(p.horizon);
    baseSky.fog.copy(p.fog); baseSky.cloud.setHex(p.cloudTint);
    baseSky.stormCloud.setHex(isStorm ? 0x191820 : 0x23222e);
    baseSky.sunI = p.sunI; baseSky.hemiI = p.hemiI;
    skyUniforms.zenith.value.copy(p.zenith);
    skyUniforms.mid.value.copy(p.mid);
    skyUniforms.horizon.value.copy(p.horizon);
    skyUniforms.sunVis.value = (name === 'storm') ? 0 : 1; // sun behind the storm deck
    waterUniforms.horizon.value.copy(p.horizon);
    waterUniforms.glitter.value = (name === 'storm') ? 0.12 : 1;
    scene.fog.color.copy(p.fog);
    scene.fog.density = p.fogDensity;
    sun.intensity = p.sunI;
    hemi.intensity = p.hemiI;
    // the environment map is baked from the golden sky; in a storm it must
    // not keep flooding the scene with golden-hour ambient light
    scene.environmentIntensity = (name === 'storm') ? 0.15 : 0.6;
    // storm ground must match the black sky: bright green terrain against
    // a near-black sky was the other half of the mismatch, so the ground
    // materials are darkened (multiplied from their own base colours) and
    // the trees lean downwind while the storm preset is active.
    if (!setPreset._bases) setPreset._bases = {
      terrain: terrain.material.color.clone(), canopy: canopyMat.color.clone(),
      trunk: trunkMat.color.clone(), walls: walls.material.color.clone(),
      roofs: roofs.material.color.clone(), river: river.material.color.clone(),
    };
    const b = setPreset._bases, f = isStorm ? 0.45 : 1;
    terrain.material.color.copy(b.terrain).multiplyScalar(f);
    canopyMat.color.copy(b.canopy).multiplyScalar(isStorm ? 0.5 : 1);
    trunkMat.color.copy(b.trunk).multiplyScalar(isStorm ? 0.6 : 1);
    walls.material.color.copy(b.walls).multiplyScalar(isStorm ? 0.55 : 1);
    roofs.material.color.copy(b.roofs).multiplyScalar(isStorm ? 0.55 : 1);
    river.material.color.copy(b.river).multiplyScalar(isStorm ? 0.6 : 1);
    applyTreeLean(isStorm ? 0.22 : 0);
    stormGroup.visible = (name === 'storm');
    villageLights.material.opacity = (name === 'night' || name === 'dusk' || name === 'storm') ? 0.95 : 0.15;
    parkLight.intensity = (name === 'dusk') ? 3500 : 0;
    for (const c of clouds) for (const s of c.children) {
      s.material.color.setHex(p.cloudTint);
      // golden-hour clouds are hidden under the storm deck
      s.material.opacity = name === 'storm' ? 0 : p.cloudOp;
    }
    for (const s of stormGroup.children) s.material.opacity = name === 'storm' ? 0.85 : 0.55;
    return p;
  }

  function update(dt, t, planePos) {
    waterUniforms.time.value = t;
    sun.position.copy(planePos).addScaledVector(sunDir, 3200);
    sun.target.position.copy(planePos);
    sun.target.updateMatrixWorld();
    for (const grp of clouds) {
      grp.position.x += grp.userData.speed * dt;
      if (grp.position.x > 3200) grp.position.x = -3200;
    }
    for (const hub of turbineHubs) hub.rotation.z += dt * (presetName === 'storm' ? 3.6 : 1.6);
    for (let i = 0; i < smokeSprites.length; i++) {
      const s = smokeSprites[i];
      s.position.y += dt * 3;
      if (s.position.y > heightAt(2200, -2000) + 320) s.position.y = heightAt(2200, -2000) + 40;
    }
    // drop beacon blinks; drop smoke rises thin and loops
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
    beaconMat.emissiveIntensity = 0.8 + pulse * 2.6;
    beaconGlow.material.opacity = 0.25 + pulse * 0.55;
    for (const s of dropSmoke) {
      s.position.y += dt * 1.6;
      if (s.position.y > 28) s.position.y = 6;
      s.material.opacity = 0.26 * (1 - (s.position.y - 6) / 24);
    }
  }

  function showRings(list) {
    rings.forEach((r, i) => { r.visible = !!list && i < list.length; });
    nightRings.forEach((r) => { r.visible = false; });
  }
  function showNightRings() {
    rings.forEach((r) => { r.visible = false; });
    nightRings.forEach((r) => { r.visible = true; });
  }
  function hideRings() {
    rings.forEach((r) => { r.visible = false; });
    nightRings.forEach((r) => { r.visible = false; });
  }

  return {
    sunDir, heightAt, setPreset, flash, update, showRings, showNightRings, hideRings,
    rings, nightRings, beamGroup: dropGroup, stripGroup, villageLights,
    get preset() { return presetName; },
    buildEnvironment(renderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.add(sky.clone());
      const tex = pmrem.fromScene(envScene, 0.04).texture;
      pmrem.dispose();
      return tex;
    },
  };
}
