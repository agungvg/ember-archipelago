// Cendrawasih-7 — twin-prop STOL, built as a machine: tapered fuselage,
// dihedral wings with rounded tips, nacelles, gear, translucent prop-blur
// discs (never grey circles), nav lights, teal/amber livery. No text decals.
import * as THREE from 'three';

function propTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0, 'rgba(200,205,210,0.0)');
  grad.addColorStop(0.12, 'rgba(200,205,210,0.16)');
  grad.addColorStop(0.45, 'rgba(190,195,200,0.08)');
  grad.addColorStop(0.8, 'rgba(180,185,190,0.09)');
  grad.addColorStop(1, 'rgba(170,175,180,0.03)');
  g.fillStyle = grad; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  // faint blade ghosts so the disc reads as a spinning prop
  g.strokeStyle = 'rgba(120,125,130,0.12)'; g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.beginPath(); g.moveTo(128, 128);
    g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

export function createPlane() {
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f0e8, roughness: 0.45, metalness: 0.25 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x0f7a7a, roughness: 0.4, metalness: 0.3 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xff9a2a, roughness: 0.45, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 0.6, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a4a66, roughness: 0.12, metalness: 0.7 });

  // fuselage: lathe profile, nose (+Z) to tail
  const pts = [];
  const prof = [[0.02, -5.4], [0.55, -5.2], [0.95, -4.2], [1.12, -2.6], [1.18, -0.8],
    [1.12, 0.8], [0.95, 2.4], [0.62, 3.9], [0.28, 4.9], [0.06, 5.4]];
  for (const [r, z] of prof) pts.push(new THREE.Vector2(r, z));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), white);
  fus.rotation.x = Math.PI / 2; // lathe axis Y -> Z, nose toward +Z
  fus.castShadow = true;
  group.add(fus);

  // teal belly stripe + amber cheatline (thin half-cylinders hugging the fuselage)
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.13, 6.4, 18, 1, true, Math.PI * 0.95, Math.PI * 0.55), teal);
  stripe.rotation.x = Math.PI / 2; stripe.rotation.z = Math.PI; stripe.position.z = -0.4;
  group.add(stripe);
  const cheat = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 5.6, 18, 1, true, Math.PI * 1.15, Math.PI * 0.16), amber);
  cheat.rotation.x = Math.PI / 2; cheat.rotation.z = Math.PI; cheat.position.z = -0.4;
  group.add(cheat);

  // canopy glass
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), glass);
  canopy.scale.set(1, 0.62, 1.7); canopy.position.set(0, 0.55, 2.6);
  group.add(canopy);

  // wings: extruded planform with rounded tips, dihedral
  function wingShape(span, root, tip) {
    const s = new THREE.Shape();
    s.moveTo(0, -1.5); s.lineTo(span - 0.8, -1.05); s.quadraticCurveTo(span, -0.9, span, -0.3);
    s.quadraticCurveTo(span, 0.55, span - 0.8, 0.75); s.lineTo(0, 1.1); s.closePath();
    return s;
  }
  const wingGeo = new THREE.ExtrudeGeometry(wingShape(6.6, 1.5, 0.9), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.08, bevelSegments: 2 });
  wingGeo.rotateX(Math.PI / 2); // shape +Y (leading edge) -> +Z (nose)
  const wingR = new THREE.Mesh(wingGeo, white);
  wingR.position.set(0.6, 0.28, 0.4); wingR.rotation.z = -0.07; wingR.castShadow = true;
  const wingL = new THREE.Mesh(wingGeo, white);
  wingL.scale.x = -1; wingL.position.set(-0.6, 0.28, 0.4); wingL.rotation.z = 0.07; wingL.castShadow = true;
  group.add(wingR, wingL);
  // amber wingtip bands
  const tipGeo = new THREE.BoxGeometry(0.5, 0.3, 1.7);
  const tipR = new THREE.Mesh(tipGeo, amber); tipR.position.set(6.9, 0.75, 0.4); group.add(tipR);
  const tipL = new THREE.Mesh(tipGeo, amber); tipL.position.set(-6.9, 0.75, 0.4); group.add(tipL);

  // tailplane + fin (teal)
  const tailGeo = new THREE.ExtrudeGeometry(wingShape(2.6, 1.0, 0.6), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 1 });
  tailGeo.rotateX(Math.PI / 2);
  const tailR = new THREE.Mesh(tailGeo, teal); tailR.position.set(0.2, 0.35, -4.6); tailR.castShadow = true;
  const tailL = new THREE.Mesh(tailGeo, teal); tailL.scale.x = -1; tailL.position.set(-0.2, 0.35, -4.6);
  group.add(tailR, tailL);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(1.5, 0.15); finShape.quadraticCurveTo(1.9, 1.4, 1.2, 1.9);
  finShape.lineTo(0.35, 1.95); finShape.lineTo(0, 0.4); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.16, bevelEnabled: false });
  finGeo.rotateY(Math.PI / 2); // chord (shape X) -> -Z (tail), thickness -> X
  const fin = new THREE.Mesh(finGeo, teal);
  fin.position.set(-0.08, 0.5, -3.6); fin.castShadow = true;
  group.add(fin);

  // engine nacelles + prop discs
  const propTex = propTexture();
  const props = [];
  for (const s of [-1, 1]) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 2.6, 12), white);
    nac.rotation.x = Math.PI / 2; nac.position.set(s * 2.6, 0.05, 1.4); nac.castShadow = true;
    group.add(nac);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.55, 28),
      new THREE.MeshBasicMaterial({ map: propTex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    disc.position.set(s * 2.6, 0.05, 2.85);
    group.add(disc); props.push(disc);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), amber);
    spinner.rotation.x = Math.PI / 2; spinner.position.set(s * 2.6, 0.05, 2.9);
    group.add(spinner);
  }

  // fixed gear + wheels
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(s * 1.5, -1.15, 1.2); group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(s * 1.5, -1.7, 1.2); group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), dark);
  tailWheel.rotation.z = Math.PI / 2; tailWheel.position.set(0, -0.9, -4.4); group.add(tailWheel);

  // nav lights: red left, green right, white tail
  const nav = [];
  const mkLight = (color, x, y, z) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color }));
    l.position.set(x, y, z); group.add(l); nav.push(l);
    return l;
  };
  mkLight(0xff2222, -7.1, 0.75, 0.4);
  mkLight(0x22ff66, 7.1, 0.75, 0.4);
  mkLight(0xffffff, 0, 0.6, -5.45);

  group.traverse((o) => { if (o.isMesh) o.castShadow = o.castShadow || false; });
  return { group, props, nav };
}
