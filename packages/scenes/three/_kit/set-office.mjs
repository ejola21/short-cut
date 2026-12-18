import * as THREE from './lib/three.module.js';

export function buildSet(scene, camera, kit) {
const { pick, rnd, mat, box, canvasTex, building, ENV_DAY, makeUfo, spinUfo, reseed } = kit;
const D = new THREE.Group(); scene.add(D); reseed(51);
let D_DIAL, radio, D_UFOS = [];
{
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat('#6b6e72', 0.9)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; D.add(fl);
  box(D, 10, 0.1, 10, mat('#e8e8e6', 0.9), 0, 2.9, 0, false); box(D, 0.1, 2.9, 10, mat('#dedad2', 0.9), -3.5, 1.45, 0, false); box(D, 0.1, 2.9, 10, mat('#dedad2', 0.9), 3.5, 1.45, 0, false);
  box(D, 7, 0.5, 0.1, mat('#cfcac0', 0.8), 0, 0.25, -2.5, false); box(D, 7, 0.3, 0.12, mat('#4a4f55', 0.5), 0, 2.75, -2.5, false);
  for (let x = -3.5; x <= 3.5; x += 1.4) box(D, 0.08, 2.9, 0.12, mat('#4a4f55', 0.5), x, 1.45, -2.5, false);
  box(D, 1.8, 0.05, 0.9, mat('#c2a27c', 0.6), 0, 0.75, -1.65); for (const sx of [-0.85, 0.85]) box(D, 0.05, 0.75, 0.85, mat('#8a8f96', 0.5), sx, 0.375, -1.65);
  // 책상 위: 서류·컵
  box(D, 0.3, 0.01, 0.22, mat('#f6f6f2', 0.9), -0.5, 0.78, -1.5); const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 16), mat('#ffffff', 0.4)); cup.position.set(-0.25, 0.82, -1.8); D.add(cup);
  // 라디오
  radio = new THREE.Group(); radio.position.set(0.08, 0.775, -1.55); radio.rotation.y = -0.12; D.add(radio);
  box(radio, 0.34, 0.19, 0.11, mat('#c9572f', 0.5), 0, 0.095, 0);
  const grill = canvasTex(128, 128, x => { x.fillStyle = '#3a3230'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1e1a19'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { x.beginPath(); x.arc(6 + i * 10.5, 6 + j * 10.5, 3, 0, 7); x.fill(); } });
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.14), mat('#ffffff', 0.8, { map: grill })); gp.position.set(-0.07, 0.095, 0.0555); radio.add(gp);
  const scale = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#f3ead2'; x.fillRect(0, 0, w, h); x.fillStyle = '#333'; x.font = '600 20px Pretendard'; ['88', '92', '96', '100', '104', '108'].forEach((s, i) => x.fillText(s, 8 + i * 41, 40)); for (let i = 0; i < 26; i++) x.fillRect(10 + i * 9.4, 48, 2, i % 5 ? 8 : 14); x.fillStyle = '#d0261e'; x.fillRect(120, 4, 3, 56); });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.035), mat('#ffffff', 0.6, { map: scale })); sp.position.set(0.085, 0.14, 0.0556); radio.add(sp);
  D_DIAL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 20), mat('#d8d4cc', 0.35, { metalness: 0.6, envMap: ENV_DAY })); D_DIAL.rotation.x = Math.PI / 2; D_DIAL.position.set(0.11, 0.06, 0.066); radio.add(D_DIAL);
  box(D_DIAL, 0.006, 0.026, 0.05, mat('#333', 0.5), 0, 0, 0.0, false).position.set(0, 0.002, 0.024);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.45, 6), mat('#d8d8d8', 0.3, { metalness: 0.8 })); ant.position.set(0.14, 0.38, -0.03); ant.rotation.z = -0.4; radio.add(ant);
  // 창밖 도시(아래 40m)
  const cityFl = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat('#8d9096', 1)); cityFl.rotation.x = -Math.PI / 2; cityFl.position.set(0, -40, -1500); D.add(cityFl);
  const cols = ['#d4cfc4', '#9aa6b2', '#7d8a98', '#e2dccf', '#5e6c7c', '#b7aa98'];
  for (let i = 0; i < 260; i++) { const w = 18 + rnd() * 26, x = (rnd() - 0.5) * 1400, z = -30 - rnd() * 1800; if (Math.abs(x) < 40 && z > -80) continue; building(D, x, z, w, w * (0.7 + rnd() * 0.6), 15 + rnd() * (z < -600 ? 110 : 60), pick(cols), -40); }
  const mt = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), mat('#58744c', 1)); mt.scale.set(1.8, 0.4, 0.5); mt.position.set(200, -60, -2600); D.add(mt);
  [[-120, 200, -700, 90], [180, 260, -900, 120], [-20, 330, -1500, 150], [-320, 230, -1300, 110], [360, 380, -1800, 140], [60, 160, -480, 60], [-450, 360, -2100, 150]].forEach(([x, y, z, r]) => { const u = makeUfo(r, ENV_DAY); u.position.set(x, y, z); D.add(u); D_UFOS.push(u); });
}

return { group: D, update(t, shot, k, props) {
radio.visible = props.has('radio'); D_DIAL.rotation.y = t * 1.6;
D_UFOS.forEach((u, i) => { u.visible = props.has('ufo'); spinUfo(u, t + i); });
} };
}
