import * as THREE from './lib/three.module.js';
import { createDotSky } from './dot-sky.mjs';

export function buildSet(scene, camera, kit) {
const { pick, rnd, mat, box, canvasTex, building, ENV_DAY, person, walk, CL, camPlace, makeUfo, spinUfo, makeBeam, setBeam, grass, reseed } = kit;
const A = new THREE.Group(); scene.add(A); reseed(21);
const A_PEOPLE = [];
const BRONZE = mat('#4b5a49', 0.45, { metalness: 0.55, envMap: ENV_DAY });
let A_GRASS, A_DOTS, A_UFO, A_PHONE;
{
  const pave = canvasTex(256, 256, x => { x.fillStyle = '#cfc8bb'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#b3ab9d'; x.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, [16, 160]);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(60, 1400), mat('#ffffff', 0.92, { map: pave })); plaza.rotation.x = -Math.PI / 2; plaza.position.z = -400; plaza.receiveShadow = true; A.add(plaza);
  for (const s of [-1, 1]) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 1400), mat('#5f6266', 0.95)); road.rotation.x = -Math.PI / 2; road.position.set(s * 42, 0.01, -400); road.receiveShadow = true; A.add(road);
    for (let z = 40; z > -700; z -= 9) box(A, 0.25, 0.02, 4, mat('#e8e6df', 0.8), s * 42, 0.03, z, false);
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(10, 1400), mat('#b9b3a8', 0.9)); sw.rotation.x = -Math.PI / 2; sw.position.set(s * 59, 0.06, -400); sw.receiveShadow = true; A.add(sw);
    const cols = ['#d9d6cf', '#aeb8c2', '#8d99a6', '#e6e1d6', '#6f7f8f'];
    for (let z = 60; z > -520; z -= 30 + rnd() * 12) { const w = 24 + rnd() * 14; building(A, s * (66 + w / 2), z, w, 24, 35 + rnd() * 70, pick(cols)); }
    for (let z = 20; z > -400; z -= 14) { const tr = new THREE.Group(); box(tr, 0.3, 3, 0.3, mat('#5a4636'), 0, 1.5, 0); const crown = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 10), mat('#4f7a3e', 0.95)); crown.position.y = 4.4; crown.castShadow = true; tr.add(crown); tr.position.set(s * 27, 0, z); A.add(tr); }
  }
  // 이순신 장군 동상: 기단 10.5m + 동상 6.5m = 17m
  const stone = mat('#c9c4b8', 0.8);
  box(A, 9, 1.2, 9, stone, 0, 0.6, -40); box(A, 6, 1.6, 6, stone, 0, 2.0, -40); box(A, 3.6, 7.7, 3.6, mat('#d6d1c6', 0.75), 0, 6.65, -40);
  box(A, 4.2, 0.6, 4.2, stone, 0, 10.2, -40);
  const gen = person(A, 0, -40, 0, { skin: BRONZE, shirt: BRONZE, pants: BRONZE, hair: BRONZE, shoe: BRONZE, scale: 3.6, noFace: true });
  gen.g.position.y = 10.5; gen.arms[1].rotation.z = -0.15; gen.arms[0].rotation.z = 0.15; gen.arms[0].rotation.x = -0.5; gen.arms[0].userData.el.rotation.x = -0.9;
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 16, 1, true), BRONZE); robe.position.y = 0.55; robe.castShadow = true; gen.g.add(robe);
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.25, 12), BRONZE); helm.position.y = 1.86; gen.g.add(helm);
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.08), BRONZE); sword.position.set(-0.35, 0.9, 0.28); sword.rotation.x = 0.15; gen.g.add(sword);
  // 세종대왕 동상(멀리), 광화문, 북악산
  box(A, 6, 4, 8, stone, 0, 2, -260); const sj = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12), mat('#9a7a3a', 0.4, { metalness: 0.7, envMap: ENV_DAY })); sj.scale.set(1, 1.5, 1); sj.position.set(0, 7.2, -260); A.add(sj);
  const gate = new THREE.Group(); gate.position.set(0, 0, -600); A.add(gate);
  box(gate, 64, 12, 16, mat('#b9b2a4', 0.85), 0, 6, 0); for (const x of [-14, 0, 14]) box(gate, 6, 8, 16.4, mat('#2a2622', 0.9), x, 4, 0, false);
  box(gate, 40, 7, 11, mat('#8a3b2e', 0.8), 0, 15.5, 0);
  const roof = (y, w, d) => { const r = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), mat('#3d4247', 0.7)); r.rotation.y = Math.PI / 4; r.scale.set(w, 6, d); r.position.y = y; r.castShadow = true; gate.add(r); };
  roof(21.5, 34, 12); box(gate, 30, 5, 8, mat('#8a3b2e', 0.8), 0, 25.5, 0); roof(31, 28, 10);
  const mt = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat('#4f6e45', 1)); mt.scale.set(1.6, 0.42, 0.6); mt.position.set(-100, -20, -1500); A.add(mt);
  const mt2 = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat('#5b7a50', 1)); mt2.scale.set(1.8, 0.3, 0.6); mt2.position.set(500, -20, -1700); A.add(mt2);
  // 사람: 빛 기둥 아래 무리 + 흩어진 사람
  const beamsAt = [[-9, -26], [9, -18], [-3, -46]];
  for (const [bx, bz] of beamsAt) for (let i = 0; i < 5; i++) { const a = rnd() * 6.28, r = 0.6 + rnd() * 2.2; A_PEOPLE.push(person(A, bx + Math.cos(a) * r, bz + Math.sin(a) * r, rnd() * 6.28)); }
  for (let i = 0; i < 6; i++) A_PEOPLE.push(person(A, 3 + (rnd() - 0.5) * 6, -6 - rnd() * 22, rnd() * 6.28));
  for (let i = 0; i < 34; i++) { const near = i < 22; A_PEOPLE.push(person(A, (rnd() - 0.5) * (near ? 40 : 54), near ? -4 - rnd() * 40 : -50 - rnd() * 120, rnd() < 0.5 ? Math.PI * 0.5 * (rnd() < 0.5 ? 1 : -1) : rnd() * 6.28)); }
  A_UFO = makeUfo(130, ENV_DAY); A.add(A_UFO);
  // 풀(1년 뒤에만)
  A_GRASS = new THREE.Group(); A.add(A_GRASS);
  grass(A_GRASS, 2600, () => { const cx = (rnd() - 0.5) * 56, cz = 12 - rnd() * 220; return [cx + (rnd() - 0.5) * 1.2, cz + (rnd() - 0.5) * 1.2, 0.8 + rnd() * 1.6]; }, '#6d8f43');
  grass(A_GRASS, 1400, () => [(rnd() < 0.5 ? -1 : 1) * (29 + rnd() * 2), 12 - rnd() * 300, 1 + rnd() * 2], '#58803a');
  // 하늘 점 그림(아레시보 메시지를 닮게 단순화)
  A_DOTS = new THREE.Group(); A.add(A_DOTS);
  // 휴대폰
  const scr = canvasTex(300, 620, (x, w, h) => {
    x.fillStyle = '#10141c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '600 26px Pretendard'; x.fillText('15:00', 22, 42);
    x.fillStyle = '#e8eaee'; x.beginPath(); x.roundRect(16, 90, w - 32, 250, 22); x.fill();
    x.fillStyle = '#d7261e'; x.font = '800 30px Pretendard'; x.fillText('긴급 재난 알림', 34, 140);
    x.fillStyle = '#111'; x.font = '700 26px Pretendard'; ['광화문 상공에', '미확인 비행체.', '즉시 실내로', '대피하십시오.'].forEach((l, i) => x.fillText(l, 34, 190 + i * 36));
  });
  A_PHONE = new THREE.Group();
  const ph = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.152, 0.009), mat('#1b1d22', 0.4)); A_PHONE.add(ph);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.144), new THREE.MeshBasicMaterial({ map: scr })); sc.position.z = 0.0051; A_PHONE.add(sc);
  scene.add(A_PHONE);
}
const A_BEAMS = [0, 1, 2, 3].map(() => makeBeam(A));
// 무리의 절반 이상을 첫 카메라에서 4~26m 안에 배치한다.
A_PEOPLE.forEach((p, i) => { if (i < 30) { p.x0 = (rnd() - 0.5) * 20; p.z0 = 6 - rnd() * 18; p.g.position.set(p.x0, 0, p.z0); } });
const dots = createDotSky(A_DOTS, camera, kit);

return { group: A, update(t, shot, k, props) {
A_UFO.visible = props.has('ufo') && shot.id !== 'reversal'; A_UFO.position.set(0, 125, -160); spinUfo(A_UFO, t);
A_GRASS.visible = props.has('grass'); A_DOTS.visible = props.has('dot-sky'); dots(shot.id === 'reversal' ? k * 3 : -1);
A_PEOPLE.forEach(p => { walk(p, t, Math.sin(t * 0.2) * 1.5); p.g.visible = props.has('crowd') && !props.has('emptied'); });
A_BEAMS.forEach((b, i) => setBeam(b, [-9, 9, -3, 13][i], [-26, -18, -46, -30][i], 3.2, 115, props.has('beam') && shot.id !== 'reversal' ? 0.7 : 0));
A_PHONE.visible = props.has('phone') && shot.hand;
camPlace(A_PHONE, CL(0.05, -0.17, -0.5), -0.28, -0.18, 0.06);
} };
}
