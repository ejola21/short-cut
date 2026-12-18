import * as THREE from './lib/three.module.js';
export function createDotSky(group, camera, { ease, V3 }) {
const DOT = [];
{
  const add = (r, c, col) => { if (c >= 0 && c < 23) DOT.push([r, c, col]); };
  const WH = '#ffffff', PU = '#b98cff', GR = '#6dff8a', BL = '#5ab0ff', RD = '#ff6a5a', YE = '#ffd34d';
  for (let n = 1; n <= 10; n++) { const c = 1 + (n - 1) * 2; for (let b = 0; b < 4; b++) if (n >> b & 1) add(3 - b, c, WH); add(4, c, WH); }
  [1, 6, 7, 8, 15].forEach((n, k) => { const c = 3 + k * 4; for (let b = 0; b < 4; b++) if (n >> b & 1) add(10 - b, c, PU); add(11, c, PU); add(11, c + 1, PU); });
  for (let r = 14; r <= 30; r++) { const s = Math.round(6 * Math.sin((r - 14) * 0.42)); add(r, 11 + s, GR); add(r, 11 - s, GR); if (r % 2 === 0) add(r, 11, BL); }
  [[31, 10], [31, 11], [31, 12], [32, 10], [32, 12], [33, 11], [34, 8], [34, 9], [34, 10], [34, 11], [34, 12], [34, 13], [34, 14], [35, 11], [36, 11], [37, 10], [37, 12], [38, 9], [38, 13]].forEach(([r, c]) => add(r, c, RD));
  for (let r = 31; r <= 38; r++) add(r, 3, BL); add(31, 2, BL); add(38, 2, BL);
  [[32, 19], [33, 18], [33, 20], [34, 19], [35, 20], [36, 18], [36, 19]].forEach(([r, c]) => add(r, c, WH));
  for (let c = 1; c <= 21; c += 2) add(c === 5 ? 40 : 41, c, YE); add(41, 0, YE); add(40, 0, YE);
  for (let c = 3; c <= 19; c++) add(48 - Math.round(5 * (1 - ((c - 11) / 8) ** 2)), c, PU);
  for (let r = 43; r <= 47; r++) add(r, 11, PU); add(42, 10, PU); add(42, 12, PU);
}
const DOT_IM = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 10, 8), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), DOT.length);
DOT.forEach(([, , col], i) => DOT_IM.setColorAt(i, new THREE.Color(col)));
group.add(DOT_IM);
const DOT_HALO = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 20), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), DOT.length);
DOT.forEach(([, , col], i) => DOT_HALO.setColorAt(i, new THREE.Color(col)));
group.add(DOT_HALO);
const DOT_X0 = 0, DOT_Y0 = 330, DOT_Z = -280, DOT_S = 4.2;
function dotsAt(t) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qc = camera.quaternion;
  DOT.forEach(([r, c], i) => { const k = ease((t - (49.75 + r * 0.055)) / 0.18); const p = V3(DOT_X0 + (c - 11) * DOT_S, DOT_Y0 - r * DOT_S, DOT_Z);
    m4.compose(p, q, V3(k, k, k)); DOT_IM.setMatrixAt(i, m4); m4.compose(p, qc, V3(k, k, k)); DOT_HALO.setMatrixAt(i, m4); });
  DOT_IM.instanceMatrix.needsUpdate = true; DOT_HALO.instanceMatrix.needsUpdate = true;
}


return t => dotsAt(49.75 + t);
}
