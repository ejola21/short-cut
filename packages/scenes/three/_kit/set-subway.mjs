import * as THREE from './lib/three.module.js';

export function buildSet(scene, camera, kit) {
const { mat, box, canvasTex, person, walk, reseed } = kit;
const A = new THREE.Group(); scene.add(A);
const A_LIGHT = [];
{
  const wallM = mat('#e3e6e8', 0.6), floorM = mat('#7d8288', 0.8), seatM = mat('#3a9a5f', 0.6), stripe = mat('#2fae5a', 0.5);
  const metal = mat('#c9ced3', 0.25, { metalness: 0.9 });
  box(A, 3.1, 0.05, 40, floorM, 0, -0.025, 0);
  box(A, 3.1, 0.05, 40, wallM, 0, 2.3, 0);
  for (let z = -19; z < 20; z += 2.5) { const l = box(A, 0.25, 0.03, 1.8, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.8, 2.27, z, false); const l2 = l.clone(); l2.position.x = -0.8; A.add(l2); A_LIGHT.push(l.material); }
  for (const s of [-1, 1]) {
    box(A, 0.08, 0.95, 40, wallM, s * 1.55, 0.475, 0); box(A, 0.08, 0.45, 40, wallM, s * 1.55, 2.08, 0);
    box(A, 0.09, 0.06, 40, stripe, s * 1.53, 0.93, 0, false);
    for (let z = -19.5; z < 20; z += 2.4) box(A, 0.1, 0.92, 0.32, wallM, s * 1.55, 1.4, z);
    for (let z = -18; z < 19; z += 4.8) { box(A, 0.45, 0.12, 3.6, seatM, s * 1.28, 0.45, z); box(A, 0.1, 0.5, 3.6, seatM, s * 1.48, 0.7, z); }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 40, 8), metal); rail.rotation.x = Math.PI / 2; rail.position.set(s * 0.95, 1.88, 0); A.add(rail);
    for (let z = -19; z < 20; z += 0.55) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 3), mat('#f2f2f2', 0.5)); st.position.set(s * 0.95, 1.74, z); st.rotation.y = Math.PI / 2; A.add(st); }
  }
  { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 10), mat('#c9ced3', 0.25, { metalness: 0.9 })); p.position.set(-0.26, 1.15, 3.6); A.add(p); }
  for (let z = -16.6; z < 18; z += 4.8) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 10), metal); p.position.set(s * 0.6, 1.15, z); A.add(p); }
  // 창유리(오른쪽)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.92), new THREE.MeshStandardMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2 }));
  glass.rotation.y = -Math.PI / 2; glass.position.set(1.52, 1.4, 0); A.add(glass);
}
// 승강장(열차가 들어오며 움직임)
const PLAT = new THREE.Group(); A.add(PLAT);
{
  const tile = canvasTex(256, 256, (x) => { x.fillStyle = '#d9d4ca'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#bfb8ac'; x.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, [3, 60]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 240), mat('#ffffff', 0.7, { map: tile })); fl.rotation.x = -Math.PI / 2; fl.position.set(5.6, -0.02, 0); fl.receiveShadow = true; PLAT.add(fl);
  box(PLAT, 0.4, 0.04, 240, mat('#f2c230', 0.6), 1.85, 0.0, 0, false);
  const wallT = canvasTex(256, 256, (x) => { x.fillStyle = '#e8e2d4'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d8d0bf'; for (let i = 0; i < 256; i += 32) x.fillRect(0, i, 256, 2); }, [60, 2]);
  box(PLAT, 0.2, 4, 240, mat('#ffffff', 0.8, { map: wallT }), 9.6, 2, 0);
  box(PLAT, 8, 0.1, 240, mat('#d3d6d8', 0.8), 5.6, 3.3, 0, false);
  for (let z = -118; z < 120; z += 6) box(PLAT, 0.3, 0.04, 2.2, new THREE.MeshBasicMaterial({ color: '#fffaf0' }), 5.6, 3.24, z, false);
  // 스크린도어
  const frame = mat('#9aa3ab', 0.4, { metalness: 0.6 });
  for (let z = -118; z < 120; z += 2.2) box(PLAT, 0.08, 2.3, 0.1, frame, 2.4, 1.15, z);
  box(PLAT, 0.1, 0.25, 240, frame, 2.4, 2.4, 0);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(240, 2.2), new THREE.MeshStandardMaterial({ color: '#d8ecf2', transparent: true, opacity: 0.1, roughness: 0.05 })); sg.rotation.y = -Math.PI / 2; sg.position.set(2.4, 1.1, 0); PLAT.add(sg);
  // 역 이름판
  const sign = canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#2fae5a'; x.fillRect(0, h - 26, w, 26); x.beginPath(); x.arc(70, 66, 40, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 50px Pretendard'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('2', 70, 68); x.fillStyle = '#111'; x.font = 'bold 74px Pretendard'; x.fillText('강남', 270, 58); x.font = '500 26px Pretendard'; x.fillStyle = '#555'; x.fillText('Gangnam', 270, 112); }, [1, 1]);
  for (let z = -100; z < 110; z += 18) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 })); s.rotation.y = -Math.PI / 2; s.position.set(9.48, 2.1, z); PLAT.add(s); }
  // 기둥
  for (let z = -114; z < 120; z += 9) box(PLAT, 0.6, 3.3, 0.6, mat('#e2ddd2', 0.8), 7.2, 1.65, z);
}
const people = []; reseed(21); for (let i = 0; i < 20; i++) people.push(person(A, i % 2 ? -0.75 : 0.75, -2 - i * 0.8, i % 2 ? 0 : Math.PI));

return { group: A, update(t, shot, k, props) {
PLAT.position.z = -8 * Math.sin(t * 0.12);
people.forEach(p => { walk(p, t, 0, false); p.g.visible = props.has('crowd') && !props.has('emptied'); });
} };
}
