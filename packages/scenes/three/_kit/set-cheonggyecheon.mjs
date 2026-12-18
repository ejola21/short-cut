import * as THREE from './lib/three.module.js';

export function buildSet(scene, camera, kit) {
const { pick, rnd, lerp, mat, box, canvasTex, building, makeEnv, ENV_DAY, CL, camPlace, makeUfo, spinUfo, grass, reseed } = kit;
const E = new THREE.Group(); scene.add(E); reseed(61);
let E_POT, E_UFO; const vegetation = [];
{
  const stoneT = canvasTex(256, 128, x => { x.fillStyle = '#b8b0a2'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#8f877a'; x.lineWidth = 3; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) x.strokeRect(c * 64 + (r % 2) * 32, r * 32, 64, 32); }, [60, 2]);
  const env = makeEnv('#5a87b8', '#b9d2e4', '#6c7d70');
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5, 900), mat('#3d5a5c', 0.08, { metalness: 0.75, envMap: env, envMapIntensity: 1.1 })); water.rotation.x = -Math.PI / 2; water.position.set(0, -0.25, -400); E.add(water);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(5, 900), mat('#5d5a4e', 1)); bed.rotation.x = -Math.PI / 2; bed.position.set(0, -0.6, -400); E.add(bed);
  for (const s of [-1, 1]) {
    box(E, 3.2, 0.3, 900, mat('#c9c2b4', 0.9), s * 4.1, -0.05, -400); box(E, 0.3, 0.45, 900, mat('#a59d8f', 0.9), s * 2.55, -0.15, -400);
    const wl = box(E, 0.8, 5.6, 900, mat('#ffffff', 0.95, { map: stoneT }), s * 6.1, 2.7, -400); wl.castShadow = false;
    box(E, 12, 0.3, 900, mat('#b4ada0', 0.9), s * 12.4, 5.5, -400);
    const cols = ['#d4cfc4', '#9aa6b2', '#7d8a98', '#e2dccf', '#5e6c7c'];
    for (let z = 30; z > -500; z -= 22 + rnd() * 10) { const w = 18 + rnd() * 10; building(E, s * (22 + w / 2), z, w, 18, 25 + rnd() * 70, pick(cols), 5.5); }
  }
  for (let z = -8; z > -300; z -= 34) for (let i = 0; i < 6; i++) box(E, 0.7, 0.35, 0.55, mat('#c4bcae', 0.9), -2 + i * 0.8, -0.12, z);
  vegetation.push(grass(E, 3500, () => { const s = rnd() < 0.5 ? -1 : 1; const z = 6 - rnd() * 140; let x = s * lerp(4.9, 5.7, rnd()); if (rnd() < 0.35) x = s * lerp(2.6, 2.9, rnd()); if (s < 0 && z > -4 && Math.abs(x) < 3) x = -5.3; return [x, z, 0.6 + rnd() * 1.0]; }, '#5f8f3e'));
  const lowGrass = grass(E, 700, () => [(rnd() < 0.5 ? -1 : 1) * (1.6 + rnd() * 0.8), 6 - rnd() * 140, 0.5 + rnd() * 0.7], '#6f9a48'); lowGrass.position.y = -0.3; vegetation.push(lowGrass);
  for (let i = 0; i < 40; i++) { const bush = new THREE.Mesh(new THREE.SphereGeometry(0.5 + rnd() * 0.6, 10, 8), mat(pick(['#4f7a3e', '#5b8a44', '#3f6a34']), 0.95)); bush.scale.y = 0.6; bush.position.set((rnd() < 0.5 ? -1 : 1) * (5.2 + rnd() * 0.5), 0.2, 6 - rnd() * 200); bush.castShadow = true; E.add(bush); vegetation.push(bush); }
  E_POT = new THREE.Group(); E_POT.scale.setScalar(0.72); E.add(E_POT);
  const pm = mat('#e2e6ea', 0.3, { metalness: 0.6, envMap: env, envMapIntensity: 1.4 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.12, 24, 1, true), pm); pot.material.side = THREE.DoubleSide; E_POT.add(pot);
  const pb = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), pm); pb.rotation.x = -Math.PI / 2; pb.position.y = -0.06; E_POT.add(pb);
  const pw = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), mat('#7fa6b0', 0.05, { metalness: 0.5, envMap: env })); pw.rotation.x = -Math.PI / 2; pw.position.y = 0.02; pw.name = 'w'; E_POT.add(pw);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), mat('#2a2a2a', 0.6)); handle.rotation.z = Math.PI / 2; handle.position.set(0.2, 0.03, 0); E_POT.add(handle);
  E_UFO = makeUfo(140, ENV_DAY); E_UFO.position.set(-80, 260, -380); E.add(E_UFO);
}

return { group: E, update(t, shot, k, props) {
E_UFO.visible = props.has('ufo'); spinUfo(E_UFO, t);
vegetation.forEach(o => { o.visible = props.has('grass'); });
E_POT.visible = props.has('pot') && shot.hand;
camPlace(E_POT, CL(0.05, -0.23, -0.65), 0, 0.3, 0);
} };
}
