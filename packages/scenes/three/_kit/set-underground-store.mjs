import * as THREE from './lib/three.module.js';

export function buildSet(scene, camera, kit) {
const { pick, rnd, V3, mat, box, canvasTex, signTex, ENV_DAY, CL, camPlace, reseed } = kit;
const C = new THREE.Group(); scene.add(C); reseed(41);
let C_HELD, stock;
const C_BOTTLE_AT = V3(0.12, 1.12, -0.72);
{
  const tile = canvasTex(128, 128, x => { x.fillStyle = '#d9dcd8'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#bfc3bf'; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); }, [16, 16]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), mat('#ffffff', 0.6, { map: tile })); fl.rotation.x = -Math.PI / 2; fl.position.z = -1; fl.receiveShadow = true; C.add(fl);
  const wall = mat('#eef0ee', 0.9);
  box(C, 10, 0.1, 12, wall, 0, 3.05, -1, false); box(C, 10, 3.1, 0.1, wall, 0, 1.55, -3.2, false); box(C, 0.1, 3.1, 12, wall, -4.2, 1.55, -1, false); box(C, 0.1, 3.1, 12, wall, 4.2, 1.55, -1, false); box(C, 10, 3.1, 0.1, wall, 0, 1.55, 4.5, false);
  for (const x of [-2.4, 0, 2.4]) for (const z of [-2, 1]) box(C, 1.6, 0.05, 0.18, new THREE.MeshBasicMaterial({ color: '#f4fbff' }), x, 2.99, z, false);
  // 앞 선반(카메라 정면) — 생수
  const shelfM = mat('#f2f2f0', 0.6), back = mat('#d8dde2', 0.7);
  box(C, 2.6, 1.9, 0.05, back, 0, 0.95, -1.15); box(C, 0.05, 1.9, 0.55, shelfM, -1.3, 0.95, -0.9); box(C, 0.05, 1.9, 0.55, shelfM, 1.3, 0.95, -0.9);
  const levels = [0.2, 0.62, 1.0, 1.4, 1.78];
  levels.forEach(y => { box(C, 2.6, 0.03, 0.55, shelfM, 0, y, -0.9); box(C, 2.6, 0.06, 0.02, mat('#ffd34d', 0.6), 0, y - 0.02, -0.62, false); });
  const btlG = new THREE.CylinderGeometry(0.036, 0.036, 0.2, 14); btlG.translate(0, 0.1, 0);
  const capGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.035, 10); capGeo.translate(0, 0.215, 0);
  const lblG = new THREE.CylinderGeometry(0.0375, 0.0375, 0.07, 14, 1, true); lblG.translate(0, 0.1, 0);
  const lblTex = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#2a6fc9'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '800 34px Pretendard'; x.textAlign = 'center'; x.fillText('생수', w * 0.25, 44); x.fillText('생수', w * 0.75, 44); });
  const water = mat('#d6ecf7', 0.08, { metalness: 0.1, transparent: true, opacity: 0.78, envMap: ENV_DAY });
  const pos = [];
  [1.0, 1.4, 0.62].forEach(y => { for (let i = 0; i < 26; i++) for (let r = 0; r < 4; r++) { const x = -1.2 + i * 0.094, z = -0.7 - r * 0.1; if (Math.abs(x - C_BOTTLE_AT.x) < 0.05 && r === 0 && y === 1.0) continue; pos.push([x, y + 0.015, z]); } });
  stock = new THREE.Group(); C.add(stock);
  const mk = (geo, m) => { const im = new THREE.InstancedMesh(geo, m, pos.length); const m4 = new THREE.Matrix4(); pos.forEach((p, i) => { m4.makeTranslation(...p); im.setMatrixAt(i, m4); }); im.castShadow = true; stock.add(im); };
  mk(btlG, water); mk(capGeo, mat('#2a6fc9', 0.5)); mk(lblG, mat('#ffffff', 0.6, { map: lblTex }));
  // 아래·위 칸: 과자·컵라면 상자
  const snackC = ['#e2502f', '#f0b43a', '#3a8fd8', '#46a35a', '#d8d2c4', '#a8458e'];
  [0.2, 1.78].forEach(y => { for (let i = 0; i < 12; i++) box(stock, 0.18, 0.24 + rnd() * 0.1, 0.3, mat(pick(snackC), 0.6), -1.15 + i * 0.21, y + 0.15, -0.85); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), new THREE.MeshBasicMaterial({ map: signTex('생수 · 음료', { bg: '#2a6fc9', fg: '#fff', h: 104, size: 60 }) })); sg.position.set(0, 2.2, -1.12); C.add(sg);
  // 왼쪽 냉장고(유리문)
  for (let i = 0; i < 4; i++) { box(C, 0.6, 2.2, 0.05, mat('#bcd6e4', 0.05, { metalness: 0.3, transparent: true, opacity: 0.35, envMap: ENV_DAY }), -4.1, 1.1, -2.4 + i * 0.95, false); box(C, 0.4, 2.2, 0.9, mat('#e9f4ff', 0.5, { emissive: '#9fc4e0', emissiveIntensity: 0.4 }), -4.0, 1.1, -2.4 + i * 0.95, false); }
  const stn = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ map: signTex('광화문 Gwanghwamun', { bg: '#8b50a4', fg: '#fff', w: 700, h: 160, size: 64 }) })); stn.position.set(4.14, 2.5, -1.5); stn.rotation.y = -Math.PI / 2; C.add(stn);
  // 손에 드는 생수병
  C_HELD = new THREE.Group(); C.add(C_HELD);
  const hb = new THREE.Mesh(btlG, water); C_HELD.add(hb); C_HELD.add(new THREE.Mesh(capGeo, mat('#2a6fc9', 0.5)));
  const bigLbl = canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#2a6fc9'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 62px Pretendard'; x.fillText('생수 500mL', w / 2, 70); x.font = '600 30px Pretendard'; x.fillText('맑은 물', w / 2, 128); });
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.075, 24, 1, true, 0, Math.PI * 2), mat('#ffffff', 0.6, { map: bigLbl })); hl.position.y = 0.1; C_HELD.add(hl);
  bigLbl.repeat.set(1, 1); bigLbl.offset.set(0.12, 0);
  C_HELD.position.copy(C_BOTTLE_AT); C_HELD.position.y += 0.015;
}

return { group: C, update(t, shot, k, props) {
stock.visible = !props.has('emptied'); C_HELD.visible = props.has('bottle');
C_HELD.position.copy(C_BOTTLE_AT); C_HELD.position.y += 0.015; C_HELD.quaternion.identity();
if (shot.hand && props.has('bottle')) camPlace(C_HELD, CL(-0.02, -0.15, -0.5), 0.1, -0.25, 0);
} };
}
