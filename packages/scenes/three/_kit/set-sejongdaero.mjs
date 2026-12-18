import * as THREE from './lib/three.module.js';

export function buildSet(scene, camera, kit) {
const { pick, rnd, mat, box, building, signTex, ENV_DAY, person, walk, makeUfo, spinUfo, makeBeam, setBeam, reseed } = kit;
const B = new THREE.Group(); scene.add(B); reseed(31);
let B_UFO, B_BEAM;
const GLASS = mat('#2b3a4c', 0.15, { metalness: 0.7, envMap: ENV_DAY });
function car(g, x, z, ry, color, door = 0) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
  const body = mat(color, 0.35, { metalness: 0.5, envMap: ENV_DAY });
  box(c, 1.82, 0.72, 4.5, body, 0, 0.62, 0); box(c, 1.6, 0.6, 2.3, GLASS, 0, 1.25, -0.15); box(c, 1.62, 0.06, 2.2, body, 0, 1.57, -0.15);
  for (const sx of [-0.85, 0.85]) for (const sz of [-1.45, 1.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16), mat('#1a1a1c', 0.8)); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.33, sz); c.add(w); }
  box(c, 1.5, 0.14, 0.05, mat('#e8e2c8', 0.3, { emissive: '#3a3420' }), 0, 0.75, 2.26);
  if (door) { const hinge = new THREE.Group(); hinge.position.set(0.91, 0, 0.55); c.add(hinge); box(hinge, 0.06, 1.0, 1.15, body, 0, 0.95, -0.57); hinge.rotation.y = door; }
  return c;
}
{
  const road = new THREE.Mesh(new THREE.PlaneGeometry(56, 1600), mat('#7b7e82', 0.95)); road.rotation.x = -Math.PI / 2; road.position.z = -600; road.receiveShadow = true; B.add(road);
  for (const x of [-21, -14, -7, 7, 14, 21]) for (let z = 40; z > -900; z -= 10) box(B, 0.22, 0.02, 4.5, mat('#e9e7e0', 0.8), x, 0.02, z, false);
  box(B, 0.4, 0.02, 1600, mat('#e5c53a', 0.8), 0, 0.02, -600, false);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(12, 1600), mat('#bab3a6', 0.9)); sw.rotation.x = -Math.PI / 2; sw.position.set(s * 34, 0.08, -600); B.add(sw);
    const cols = ['#cfcac0', '#9aa6b2', '#7d8a98', '#e2dccf', '#5e6c7c'];
    for (let z = 40; z > -900; z -= 26 + rnd() * 12) { const w = 22 + rnd() * 12; building(B, s * (40 + w / 2), z, w, 22, 40 + rnd() * 90, pick(cols)); } }
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshStandardMaterial({ map: signTex('세종대로', { bg: '#1f5fb0', fg: '#fff' }), roughness: 0.6 })); sg.position.set(0, 7.6, -60); B.add(sg);
  box(B, 0.3, 7.6, 0.3, mat('#6b6f74', 0.5), -4.6, 3.8, -60); box(B, 0.3, 7.6, 0.3, mat('#6b6f74', 0.5), 4.6, 3.8, -60);
  const CC = ['#e9e9e9', '#20242a', '#8d949c', '#9a2c2c', '#c9ccd0', '#2c3f64', '#f2f2ee'];
  for (const lx of [-17.5, -10.5, 3.5, 10.5, 17.5, -24.5]) for (let z = 18; z > -260; z -= 8.5 + rnd() * 5) { if (lx === -10.5 && z > -14 && z < 4) continue; car(B, lx + (rnd() - 0.5) * 0.8, z, (rnd() - 0.5) * 0.25 + (lx > 0 ? 0 : Math.PI), pick(CC), rnd() < 0.35 ? 0.9 + rnd() * 0.3 : 0); }
  car(B, 1.9, 4, 0.08, '#e9e9e9', 1.05); car(B, -1.7, -16, Math.PI - 0.1, '#2c3f64', 1.1);
  // 버스(카메라 옆)
  const bus = new THREE.Group(); bus.position.set(-4.3, 0, -6.5); B.add(bus);
  const bm = mat('#3b74c4', 0.4, { metalness: 0.3, envMap: ENV_DAY });
  box(bus, 2.5, 2.7, 11.5, bm, 0, 1.75, 0); box(bus, 2.54, 0.9, 10.6, GLASS, 0, 2.3, 0.2); box(bus, 2.56, 0.18, 11.52, mat('#f4f4f0', 0.5), 0, 1.25, 0);
  const bsign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.4), new THREE.MeshBasicMaterial({ map: signTex('광화문', { bg: '#111', fg: '#ffb43a', h: 120, size: 70 }) })); bsign.position.set(0, 2.95, -5.77); bsign.rotation.y = Math.PI; bus.add(bsign);
  for (const sz of [-3.8, 3.8]) for (const sx of [-1.2, 1.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), mat('#1a1a1c', 0.8)); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.5, sz); bus.add(w); }
  B_UFO = makeUfo(150, ENV_DAY); B.add(B_UFO); B_BEAM = makeBeam(B);
}
const people = []; for (let i = 0; i < 18; i++) people.push(person(B, i % 2 ? -7 : 7, 2 - rnd() * 12, 0));

return { group: B, update(t, shot, k, props) {
B_UFO.visible = props.has('ufo'); B_UFO.position.set(40, 240, -210); spinUfo(B_UFO, t);
setBeam(B_BEAM, 9 - k * 20, -70, 4.6, 230, props.has('beam') && shot.id !== 'reversal' ? 0.7 : 0);
people.forEach(p => { walk(p, t, Math.sin(t * 0.3)); p.g.visible = props.has('crowd') && !props.has('emptied'); });
} };
}
