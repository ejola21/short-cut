import * as THREE from './lib/three.module.js';
export function createBuilders(scene, camera, renderer, environmentFactory) {
const envTargets = [];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = x => { x = clamp(x); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const noise = (t, f) => Math.sin(t * f) * 0.6 + Math.sin(t * f * 2.3 + 1.7) * 0.4;
function box(g, w, h, d, m, x, y, z, shadow = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; }
function canvasTex(w, h, draw, rep = [1, 1]) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t; }
const winTex = canvasTex(64, 64, x => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#5f7389'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x.fillRect(i * 16 + 3, j * 16 + 4, 10, 9); });
function building(g, x, z, w, d, h, color, y0 = 0) { const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 7), Math.max(1, h / 7)); return box(g, w, h, d, mat(color, 0.8, { map: t }), x, y0 + h / 2, z); }
function signTex(text, { bg = '#ffffff', fg = '#111111', w = 512, h = 160, size = 74 } = {}) { return canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `800 ${size}px Pretendard`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4); }); }

const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#4f8fd0') }, mid: { value: new THREE.Color('#a9cbe8') }, bot: { value: new THREE.Color('#e9eef2') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.12? mix(mid,top,smoothstep(0.12,0.7,h)) : mix(bot,mid,smoothstep(-0.05,0.12,h)); gl_FragColor=vec4(c,1.); }' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), skyMat); scene.add(sky);
scene.fog = new THREE.Fog('#cfdbe6', 200, 2500);
const hemi = new THREE.HemisphereLight('#e6f1ff', '#8a8170', 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
function makeEnv(top, mid, bot) {
  if (environmentFactory) return environmentFactory(top, mid, bot);
  const s = new THREE.Scene(), m = skyMat.clone();
  m.uniforms.top.value.set(top); m.uniforms.mid.value.set(mid); m.uniforms.bot.value.set(bot);
  const geometry = new THREE.SphereGeometry(100, 32, 16); s.add(new THREE.Mesh(geometry, m));
  const generator = new THREE.PMREMGenerator(renderer), target = generator.fromScene(s);
  generator.dispose(); geometry.dispose(); m.dispose(); envTargets.push(target); return target.texture;
}
const ENV_DAY = makeEnv('#5a87b8', '#c9d6e0', '#d8d2c4');

// ---------- 사람 ----------
const SKINS = ['#e3b896', '#c99a77', '#f0c9a8', '#a87a5a'].map(c => mat(c, 0.75)), HAIRS = ['#1d1a18', '#4a3a2c', '#2b2420'].map(c => mat(c, 0.95));
const SHIRTS = ['#3f5a7a', '#c9c3b5', '#7a5d4a', '#2f3a52', '#b04a3a', '#e6e2d8', '#4f6150', '#d7a43c', '#8b6aa8'].map(c => mat(c, 0.9)), PANTS = ['#2f3640', '#3b3430', '#26282c', '#4a4f5a', '#5a6a80'].map(c => mat(c, 0.9));
const SHOE = mat('#1c1c1e', 0.7), EYE = mat('#1a1a1a', 0.5), MOUTH = mat('#7a3a32', 1);
const capG = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
const G = { thigh: capG(0.085, 0.36), shin: capG(0.07, 0.36), body: capG(0.2, 0.42), uarm: capG(0.06, 0.24), farm: capG(0.05, 0.24), head: new THREE.SphereGeometry(0.135, 18, 14),
  hair: new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hand: new THREE.SphereGeometry(0.052, 10, 8), shoe: new THREE.BoxGeometry(0.11, 0.08, 0.24), neck: new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), eye: new THREE.SphereGeometry(0.014, 8, 6) };
const pick = a => a[Math.floor(rnd() * a.length)];
function person(parent, x, z, ry, o = {}) {
  const g = new THREE.Group(); const sk = o.skin || pick(SKINS), sm = o.shirt || pick(SHIRTS), pm = o.pants || pick(PANTS);
  g.scale.setScalar(o.scale || (0.92 + rnd() * 0.16));
  const hips = new THREE.Group(); hips.position.y = 0.9; g.add(hips);
  const legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.1, 0, 0); const th = new THREE.Mesh(G.thigh, pm); th.position.y = -0.22; p.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.44; p.add(knee); const sh = new THREE.Mesh(G.shin, pm); sh.position.y = -0.2; knee.add(sh);
    const shoe = new THREE.Mesh(G.shoe, o.shoe || SHOE); shoe.position.set(0, -0.42, 0.05); knee.add(shoe); p.userData.knee = knee; hips.add(p); return p; });
  const torso = new THREE.Group(); hips.add(torso);
  const body = new THREE.Mesh(G.body, sm); body.scale.set(1, 1, 0.72); body.position.y = 0.33; torso.add(body);
  const neck = new THREE.Mesh(G.neck, sk); neck.position.y = 0.68; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.8; torso.add(head);
  const skull = new THREE.Mesh(G.head, sk); skull.scale.set(0.92, 1.1, 1.0); head.add(skull);
  const hr = new THREE.Mesh(G.hair, o.hair || pick(HAIRS)); hr.position.y = 0.02; hr.rotation.x = -0.25; hr.scale.set(1, 1.1, 1.05); head.add(hr);
  if (!o.noFace) { for (const s of [-1, 1]) { const e = new THREE.Mesh(G.eye, EYE); e.position.set(s * 0.045, 0.02, 0.122); head.add(e); }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.02), MOUTH); mouth.position.set(0, -0.06, 0.118); head.add(mouth); }
  const arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.25, 0.56, 0); const ua = new THREE.Mesh(G.uarm, sm); ua.position.y = -0.15; p.add(ua);
    const el = new THREE.Group(); el.position.y = -0.3; p.add(el); const fa = new THREE.Mesh(G.farm, sm); fa.position.y = -0.14; el.add(fa);
    const hd = new THREE.Mesh(G.hand, sk); hd.scale.set(0.9, 1.2, 0.6); hd.position.y = -0.31; el.add(hd); p.userData.el = el; torso.add(p); return p; });
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  return { g, legs, arms, torso, head, ph: rnd() * 6.28, sp: o.sp ?? (0.8 + rnd() * 0.4), x0: x, z0: z, ry };
}
function walk(p, t, dist, walking = true, run = 1) {
  const w = walking ? run : 0.15, ph = t * 5.5 * p.sp * (run > 1 ? 1.5 : 1) + p.ph;
  p.legs[0].rotation.x = Math.sin(ph) * 0.45 * w; p.legs[1].rotation.x = -Math.sin(ph) * 0.45 * w;
  p.legs[0].userData.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.6 * w + 0.05; p.legs[1].userData.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.6 * w + 0.05;
  p.arms.forEach((a, i) => { a.rotation.x = (i ? 1 : -1) * Math.sin(ph) * 0.35 * w; a.rotation.z = (i ? -1 : 1) * 0.08; a.userData.el.rotation.x = -0.2 - (run > 1 ? 0.9 : 0); });
  p.torso.rotation.x = run > 1 ? 0.2 : 0.04; p.head.rotation.y = Math.sin(t * 0.4 + p.ph) * 0.15; p.head.rotation.x = 0;
  p.g.position.set(p.x0 + Math.sin(p.ry) * dist, Math.abs(Math.sin(ph)) * 0.03 * w, p.z0 + Math.cos(p.ry) * dist);
}

// ---------- 1인칭 손 ----------
const SKIN = mat('#efbd98', 0.65), SLEEVE = mat('#33405a', 0.9);
function makeHand(side) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.7, 14), SLEEVE); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.43; g.add(sleeve);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.095), SKIN); palm.position.set(0, 0, -0.01); g.add(palm);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.06, 12), SKIN); wrist.rotation.x = Math.PI / 2; wrist.position.z = 0.06; g.add(wrist);
  const fingers = [];
  for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.position.set((i - 1.5) * 0.021, 0, -0.055); const m = new THREE.Mesh(capG(0.0105, 0.05), SKIN); m.rotation.x = Math.PI / 2; m.position.z = -0.032; f.add(m); g.add(f); fingers.push(f); }
  const th = new THREE.Group(); th.position.set(-side * 0.045, -0.004, 0.0); const tm = new THREE.Mesh(capG(0.012, 0.04), SKIN); tm.rotation.x = Math.PI / 2; tm.position.z = -0.028; th.add(tm); g.add(th); th.rotation.y = side * 0.7;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { fingers, th, side }; scene.add(g); return g;
}
function curl(h, k) { h.userData.fingers.forEach((f, i) => f.rotation.x = k * (1.5 + i * 0.05)); h.userData.th.rotation.x = k * 0.8; }
function aimHand(h, palm, elbow) { h.visible = true; h.position.copy(palm); h.lookAt(elbow); }
const handR = makeHand(1), handL = makeHand(-1);
const CL = (x, y, z) => camera.localToWorld(V3(x, y, z));   // 카메라 기준 자리 → 세상 자리
const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler();
function camPlace(obj, p, rx = 0, ry = 0, rz = 0) { obj.position.copy(obj.parent === scene ? p : obj.parent.worldToLocal(p.clone())); obj.quaternion.copy(camera.quaternion).multiply(qTmp.setFromEuler(eTmp.set(rx, ry, rz))); }

// ---------- 비행체·빛 기둥 ----------
const GLOW = new THREE.MeshBasicMaterial({ color: '#8ff3ff', fog: false });
function makeUfo(r, env) {
  const g = new THREE.Group();
  const hull = mat('#8d96a3', 0.32, { metalness: 0.85, envMap: env, envMapIntensity: 1.1, fog: false });
  const dark = mat('#3c424c', 0.5, { metalness: 0.6, envMap: env, fog: false });
  const disc = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 20), hull); disc.scale.y = 0.1; g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, r * 0.018, 10, 96), dark); rim.rotation.x = Math.PI / 2; g.add(rim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), hull); dome.scale.y = 0.55; dome.position.y = r * 0.06; g.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.02, 8, 80), dark); ring.rotation.x = Math.PI / 2; ring.position.y = -r * 0.07; g.add(ring);
  const core = new THREE.Mesh(new THREE.CircleGeometry(r * 0.2, 48), GLOW); core.rotation.x = Math.PI / 2; core.position.y = -r * 0.085; g.add(core);
  const lights = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(r * 0.022, 8, 6), GLOW); l.position.set(Math.cos(a) * r * 0.78, -r * 0.05, Math.sin(a) * r * 0.78); g.add(l); lights.push(l); }
  g.userData.lights = lights; return g;
}
function spinUfo(u, t) { u.rotation.y = t * 0.05; u.userData.lights.forEach((l, i) => l.scale.setScalar(0.7 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4 - i * 0.6)))); }
const BEAM_G = new THREE.CylinderGeometry(0.62, 1, 1, 40, 1, true); BEAM_G.translate(0, 0.5, 0);
function makeBeam(parent) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const c = new THREE.Mesh(BEAM_G, m); g.add(c);
  const core = new THREE.Mesh(BEAM_G, new THREE.MeshBasicMaterial({ color: '#d8fbff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); core.scale.set(0.35, 1, 0.35); g.add(core);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: '#9ff6ff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.06; g.add(pool);
  g.userData = { m, core, pool }; g.visible = false; parent.add(g); return g;
}
function setBeam(b, x, z, r, h, a) { b.visible = a > 0.01; b.position.set(x, 0, z); b.scale.set(r, h, r); b.userData.pool.scale.set(1, 1, 1); b.userData.m.opacity = 0.32 * a; b.userData.core.material.opacity = 0.35 * a; b.userData.pool.material.opacity = 0.55 * a; }
// 풀(인스턴스): 1년·6개월 뒤 돌 틈 풀
const BLADE = new THREE.ConeGeometry(0.035, 0.42, 4); BLADE.translate(0, 0.21, 0);
function grass(parent, n, fx, color = '#5f8f3e') {
  const im = new THREE.InstancedMesh(BLADE, mat(color, 0.9), n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const [x, z, s] = fx(i); q.setFromEuler(e.set((rnd() - 0.5) * 0.6, rnd() * 6, (rnd() - 0.5) * 0.6)); m4.compose(V3(x, 0, z), q, V3(s, s * (0.7 + rnd() * 0.9), s)); im.setMatrixAt(i, m4); }
  im.receiveShadow = true; parent.add(im); return im;
}


return { pick, rnd, clamp, ease, lerp, V3, mat, noise, box, canvasTex, building, signTex, makeEnv, ENV_DAY, person, walk, makeHand, curl, aimHand, handR, handL, CL, camPlace, makeUfo, spinUfo, makeBeam, setBeam, grass, sky, skyMat, sun, hemi,
 reseed(value) { seed = value; },
 dispose() { envTargets.forEach(target => target.dispose()); [winTex, ...SKINS, ...HAIRS, ...SHIRTS, ...PANTS, SHOE, EYE, MOUTH, SKIN, SLEEVE, GLOW, BEAM_G, BLADE, ...Object.values(G)].forEach(value => value.dispose()); skyMat.dispose(); }
};
}
