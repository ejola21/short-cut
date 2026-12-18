import shots from './shots.mjs';
import { counterValue, paintCounter, paintCaption, paintCenterText } from '../_kit/hud.mjs';
import * as THREE from '../_kit/lib/three.module.js';
export function create(root, { params, size = { width: 1080, height: 1920 } }) {
const stage = document.createElement('div'); stage.className = 'stage';
root.append(stage);
stage.style.transformOrigin = 'top left';
stage.style.transform = `scale(${size.width / 1080}, ${size.height / 1920})`;
const style = document.createElement('style'); style.textContent = "\n.stage { margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: #000; font-family: 'Pretendard', sans-serif; }\ncanvas { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }\n.ov { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; pointer-events: none; }\n#dip { position: absolute; inset: 0; background: #000; opacity: 0; }\n#flash { position: absolute; inset: 0; background: #bff4ff; opacity: 0; }\n#hud { position: absolute; left: 72px; top: 300px; color: #fff; text-shadow: 0 2px 14px rgba(0,0,0,.6); }\n#hud .place { font-size: 30px; font-weight: 600; letter-spacing: -0.5px; }\n#hud .place b { display: inline-block; width: 14px; height: 14px; border-radius: 7px; background: #ff4b3e; margin-right: 12px; vertical-align: 3px; }\n#hud .lab { margin-top: 24px; font-size: 26px; font-weight: 500; opacity: .9; }\n#hud .lab small { font-size: 20px; opacity: .75; margin-left: 6px; }\n#hud .big { font-size: 104px; font-weight: 800; letter-spacing: -4px; line-height: 1.02; font-variant-numeric: tabular-nums; }\n#hud .big small { font-size: 44px; font-weight: 700; letter-spacing: -1px; margin-left: 8px; }\n#hud .row { margin-top: 12px; font-size: 24px; font-weight: 500; opacity: .9; }\n#hud .row span { display: block; font-size: 44px; font-weight: 700; letter-spacing: -1px; opacity: 1; font-variant-numeric: tabular-nums; }\n#jump { position: absolute; left: 0; width: 1080px; top: 760px; text-align: center; color: #fff; font-size: 128px; font-weight: 800; letter-spacing: -4px; text-shadow: 0 4px 30px rgba(0,0,0,.6); opacity: 0; }\n#title { position: absolute; left: 0; width: 1080px; top: 720px; text-align: center; color: #fff; font-size: 76px; font-weight: 800; letter-spacing: -2.5px; line-height: 1.24; text-shadow: 0 4px 26px rgba(0,0,0,.7), 0 0 8px rgba(0,0,0,.5); }\n#sub { position: absolute; left: 50px; width: 980px; top: 1150px; text-align: center; color: #fff; font-size: 58px; font-weight: 700; letter-spacing: -1.5px; line-height: 1.32; text-shadow: 0 3px 18px rgba(0,0,0,.8), 0 0 5px rgba(0,0,0,.75); }\n#endcard { position: absolute; inset: 0; background: #0b0d12; color: #fff; text-align: center; opacity: 0; }\n#endcard .q { position: absolute; top: 620px; width: 1080px; font-size: 76px; font-weight: 800; letter-spacing: -2.5px; line-height: 1.24; }\n#endcard .n { position: absolute; top: 960px; width: 1080px; font-size: 54px; font-weight: 700; color: #7fe8ff; line-height: 1.3; letter-spacing: -1px; }\n#endcard .src { position: absolute; top: 1500px; left: 60px; width: 960px; font-size: 26px; font-weight: 400; opacity: .62; line-height: 1.6; }\n"; root.append(style);
stage.innerHTML = "\n<div class=\"ov\">\n  <div id=\"hud\">\n    <div class=\"place\"><b></b><span id=\"place\"></span></div>\n    <div class=\"lab\"><span id=\"clab\"></span><small id=\"cnote\"></small></div>\n    <div class=\"big\" id=\"big\">0<small>명</small></div>\n    <div class=\"row\">지난 시간<span id=\"el\"></span></div>\n  </div>\n  <div id=\"jump\"></div>\n  <div id=\"title\">만약 외계인 침공 후<br>서울에 나만 남았다면?</div>\n  <div id=\"sub\"></div>\n  <div id=\"flash\"></div>\n  <div id=\"dip\"></div>\n  <div id=\"endcard\">\n    <div class=\"q\">만약 외계인 침공 후<br>서울에 나만 남았다면?</div>\n    <div class=\"n\">답장을 보내시겠어요,<br>계속 숨어 계시겠어요?</div>\n    <div class=\"src\">서울 인구: 행정안전부 주민등록 인구통계(2026년 8월, 9,281,625명)<br>이순신 장군 동상 17m: 서울시 미디어허브<br>생수 유통기한: 먹는물관리법(제조일로부터 6개월)<br>청계천 복원 구간 5.84km: 서울시설공단<br>아레시보 메시지(1974, 1,679비트): Icarus(1975)<br>외계인·남은 사람 수·하늘 그림은 가정입니다 · 3D 시뮬레이션</div>\n  </div>\n</div>\n";
let render;
let disposeScene = () => {};
const ready = (async () => {


await Promise.all(['500 26px Pretendard', '700 50px Pretendard', '800 80px Pretendard'].map(f => document.fonts.load(f)));

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * (params.scale ?? 1), H * (params.scale ?? 1), false);
renderer.shadowMap.enabled = params.shadows !== false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
disposeScene = () => {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  geometries.forEach(value => value.dispose());
  materials.forEach(value => value.dispose());
  textures.forEach(value => value.dispose());
  renderer.dispose();
};
const camera = new THREE.PerspectiveCamera(62, W / H, 0.02, 9000);
scene.add(camera);

// ---------- 공통 도구 ----------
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
function makeEnv(top, mid, bot) { const s = new THREE.Scene(); const m = skyMat.clone(); m.uniforms.top.value = new THREE.Color(top); m.uniforms.mid.value = new THREE.Color(mid); m.uniforms.bot.value = new THREE.Color(bot); s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m)); return new THREE.PMREMGenerator(renderer).fromScene(s).texture; }
const ENV_DAY = makeEnv('#5a87b8', '#c9d6e0', '#d8d2c4'), ENV_DUSK = makeEnv('#2b3a66', '#c77a6a', '#f2b27a');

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

// ---------- 세트 A: 광화문광장 (낮 · 해질녘 F 에도 씀) ----------
const A = new THREE.Group(); scene.add(A); seed = 21;
const A_PEOPLE = [], A_LIFT = [];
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
function beamA(i, t) { // [x, z, 세기]
  if (i === 0) return [-9, -26, clamp((t - 8.8) / 0.35)];
  if (i === 1) return [9, -18, clamp((t - 9.6) / 0.35)];
  if (i === 2) return [-3, -46, clamp((t - 10.2) / 0.35)];
  const k = ease((t - 11.2) / 1.8); return [lerp(13, 2.2, k), lerp(-30, 3, k), clamp((t - 11.2) / 0.3)];
}
// 사람마다 처음 빛에 닿는 시각(결정적으로 미리 구함)
A_PEOPLE.forEach(p => { p.lift = 99; for (let t = 8.6; t < 13; t += 0.02) { for (let i = 0; i < 4; i++) { const [x, z, a] = beamA(i, t); if (a > 0.5 && Math.hypot(p.x0 - x, p.z0 - z) < 3.4) { p.lift = Math.min(p.lift, t); } } if (p.lift < 99) break; } });

// 점 그림: 23칸 x 49줄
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
DOT.forEach(([r, c, col], i) => DOT_IM.setColorAt(i, new THREE.Color(col)));
A_DOTS.add(DOT_IM);
const DOT_HALO = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 20), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), DOT.length);
DOT.forEach(([r, c, col], i) => DOT_HALO.setColorAt(i, new THREE.Color(col)));
A_DOTS.add(DOT_HALO);
const DOT_X0 = 0, DOT_Y0 = 330, DOT_Z = -480, DOT_S = 4.2;
function dotsAt(t) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qc = camera.quaternion;
  DOT.forEach(([r, c], i) => { const k = ease((t - (49.75 + r * 0.055)) / 0.18); const p = V3(DOT_X0 + (c - 11) * DOT_S, DOT_Y0 - r * DOT_S, DOT_Z);
    m4.compose(p, q, V3(k, k, k)); DOT_IM.setMatrixAt(i, m4); m4.compose(p, qc, V3(k, k, k)); DOT_HALO.setMatrixAt(i, m4); });
  DOT_IM.instanceMatrix.needsUpdate = true; DOT_HALO.instanceMatrix.needsUpdate = true;
}

// ---------- 세트 B: 세종대로 (+3시간) ----------
const B = new THREE.Group(); B.position.set(2000, 0, 0); scene.add(B); seed = 31;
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

// ---------- 세트 C: 광화문역 지하 편의점 (+1일) ----------
const C = new THREE.Group(); C.position.set(4000, 0, 0); scene.add(C); seed = 41;
let C_HELD;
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
  const mk = (geo, m) => { const im = new THREE.InstancedMesh(geo, m, pos.length); const m4 = new THREE.Matrix4(); pos.forEach((p, i) => { m4.makeTranslation(...p); im.setMatrixAt(i, m4); }); im.castShadow = true; C.add(im); };
  mk(btlG, water); mk(capGeo, mat('#2a6fc9', 0.5)); mk(lblG, mat('#ffffff', 0.6, { map: lblTex }));
  // 아래·위 칸: 과자·컵라면 상자
  const snackC = ['#e2502f', '#f0b43a', '#3a8fd8', '#46a35a', '#d8d2c4', '#a8458e'];
  [0.2, 1.78].forEach(y => { for (let i = 0; i < 12; i++) box(C, 0.18, 0.24 + rnd() * 0.1, 0.3, mat(pick(snackC), 0.6), -1.15 + i * 0.21, y + 0.15, -0.85); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), new THREE.MeshBasicMaterial({ map: signTex('생수 · 음료', { bg: '#2a6fc9', fg: '#fff', h: 104, size: 60 }) })); sg.position.set(0, 2.2, -1.12); C.add(sg);
  // 왼쪽 냉장고(유리문)
  for (let i = 0; i < 4; i++) { box(C, 0.6, 2.2, 0.05, mat('#bcd6e4', 0.05, { metalness: 0.3, transparent: true, opacity: 0.35, envMap: ENV_DAY }), -4.1, 1.1, -2.4 + i * 0.95, false); box(C, 0.4, 2.2, 0.9, mat('#e9f4ff', 0.5, { emissive: '#9fc4e0', emissiveIntensity: 0.4 }), -4.0, 1.1, -2.4 + i * 0.95, false); }
  const stn = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ map: signTex('광화문 Gwanghwamun', { bg: '#8b50a4', fg: '#fff', w: 700, h: 160, size: 64 }) })); stn.position.set(4.14, 2.5, -1.5); stn.rotation.y = -Math.PI / 2; C.add(stn);
  // 손에 드는 생수병
  C_HELD = new THREE.Group(); C.add(C_HELD);
  const hb = new THREE.Mesh(btlG, water); C_HELD.add(hb); C_HELD.add(new THREE.Mesh(capGeo, mat('#2a6fc9', 0.5)));
  const bigLbl = canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#2a6fc9'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 62px Pretendard'; x.fillText('생수 500mL', w / 2, 70); x.font = '600 30px Pretendard'; x.fillText('제조일로부터 6개월', w / 2, 128); });
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.075, 24, 1, true, Math.PI * 0.0, Math.PI * 2), mat('#ffffff', 0.6, { map: bigLbl })); hl.position.y = 0.1; C_HELD.add(hl);
  bigLbl.repeat.set(1, 1); bigLbl.offset.set(0.12, 0);
  C_HELD.position.copy(C_BOTTLE_AT); C_HELD.position.y += 0.015;
}

// ---------- 세트 D: 광화문 빌딩 12층 (+1주) ----------
const D = new THREE.Group(); D.position.set(6000, 0, 0); scene.add(D); seed = 51;
let D_DIAL, D_UFOS = [];
{
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat('#6b6e72', 0.9)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; D.add(fl);
  box(D, 10, 0.1, 10, mat('#e8e8e6', 0.9), 0, 2.9, 0, false); box(D, 0.1, 2.9, 10, mat('#dedad2', 0.9), -3.5, 1.45, 0, false); box(D, 0.1, 2.9, 10, mat('#dedad2', 0.9), 3.5, 1.45, 0, false);
  box(D, 7, 0.5, 0.1, mat('#cfcac0', 0.8), 0, 0.25, -2.5, false); box(D, 7, 0.3, 0.12, mat('#4a4f55', 0.5), 0, 2.75, -2.5, false);
  for (let x = -3.5; x <= 3.5; x += 1.4) box(D, 0.08, 2.9, 0.12, mat('#4a4f55', 0.5), x, 1.45, -2.5, false);
  box(D, 1.8, 0.05, 0.9, mat('#c2a27c', 0.6), 0, 0.75, -1.65); for (const sx of [-0.85, 0.85]) box(D, 0.05, 0.75, 0.85, mat('#8a8f96', 0.5), sx, 0.375, -1.65);
  // 책상 위: 서류·컵
  box(D, 0.3, 0.01, 0.22, mat('#f6f6f2', 0.9), -0.5, 0.78, -1.5); const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 16), mat('#ffffff', 0.4)); cup.position.set(-0.25, 0.82, -1.8); D.add(cup);
  // 라디오
  const radio = new THREE.Group(); radio.position.set(0.08, 0.775, -1.55); radio.rotation.y = -0.12; D.add(radio);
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

// ---------- 세트 E: 청계천 (+6개월) ----------
const E = new THREE.Group(); E.position.set(8000, 0, 0); scene.add(E); seed = 61;
let E_POT, E_UFO;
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
  grass(E, 3500, () => { const s = rnd() < 0.5 ? -1 : 1; const z = 6 - rnd() * 140; let x = s * lerp(4.9, 5.7, rnd()); if (rnd() < 0.35) x = s * lerp(2.6, 2.9, rnd()); if (s < 0 && z > -4 && Math.abs(x) < 3) x = -5.3; return [x, z, 0.6 + rnd() * 1.0]; }, '#5f8f3e');
  grass(E, 700, () => [(rnd() < 0.5 ? -1 : 1) * (1.6 + rnd() * 0.8), 6 - rnd() * 140, 0.5 + rnd() * 0.7], '#6f9a48').position.y = -0.3;
  for (let i = 0; i < 40; i++) { const bush = new THREE.Mesh(new THREE.SphereGeometry(0.5 + rnd() * 0.6, 10, 8), mat(pick(['#4f7a3e', '#5b8a44', '#3f6a34']), 0.95)); bush.scale.y = 0.6; bush.position.set((rnd() < 0.5 ? -1 : 1) * (5.2 + rnd() * 0.5), 0.2, 6 - rnd() * 200); bush.castShadow = true; E.add(bush); }
  E_POT = new THREE.Group(); E_POT.scale.setScalar(0.72); E.add(E_POT);
  const pm = mat('#e2e6ea', 0.3, { metalness: 0.6, envMap: env, envMapIntensity: 1.4 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.12, 24, 1, true), pm); pot.material.side = THREE.DoubleSide; E_POT.add(pot);
  const pb = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), pm); pb.rotation.x = -Math.PI / 2; pb.position.y = -0.06; E_POT.add(pb);
  const pw = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), mat('#7fa6b0', 0.05, { metalness: 0.5, envMap: env })); pw.rotation.x = -Math.PI / 2; pw.position.y = 0.02; pw.name = 'w'; E_POT.add(pw);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), mat('#2a2a2a', 0.6)); handle.rotation.z = Math.PI / 2; handle.position.set(0.2, 0.03, 0); E_POT.add(handle);
  E_UFO = makeUfo(140, ENV_DAY); E_UFO.position.set(-80, 260, -380); E.add(E_UFO);
}

// ---------- 시간표 (work/script.json 과 같게) ----------
const groups = { A, B, C, D, E };
const SC = shots.map(shot => [shot.start, shot.end, groups[shot.set], shot.look, shot.label]);
const JUMPS = [[13, '+3시간'], [20, '+1일'], [29, '+1주'], [36, '+6개월'], [44, '+1년']];
const SUBS = [
  [3.0, 5.8, '오후 3시, 광화문광장이<br>갑자기 어두워집니다.'],
  [5.8, 8.6, '높이 17m 이순신 장군 동상<br>바로 위에 멈춰 섭니다.'],
  [8.6, 11.2, '서울 인구 약 928만 명.<br>빛에 닿으면 사라집니다.'],
  [13.9, 16.6, '세종대로의 차들은<br>문이 열린 채 멈췄습니다.'],
  [16.6, 19.4, '빛이 지나갈 때마다<br>버스 뒤에 숨습니다.'],
  [20.9, 23.4, '지하만큼은<br>빛이 닿지 않습니다.'],
  [23.4, 26.2, '이 생수, 언제까지<br>마실 수 있을까요?'],
  [26.2, 29.0, '생수 유통기한은 기본<br>제조일로부터 6개월입니다.'],
  [29.9, 32.8, '라디오를 아무리 돌려도<br>잡음만 들립니다.'],
  [32.8, 35.6, '창밖의 비행체는<br>어느새 일곱 대가 됐습니다.'],
  [36.9, 39.8, '청계천 물을 길어<br>끓여 마십니다.'],
  [39.8, 43.6, '복원 구간 5.84km,<br>이제 나 혼자 걷습니다.'],
  [44.9, 47.6, '1년 동안 비행체는<br>아무것도 하지 않았습니다.'],
  [49.6, 52.6, '그때, 비행체가 하늘에<br>점으로 그림을 그립니다.'],
  [52.6, 55.3, '실제로는 1974년, 인류가<br>먼저 우주로 그림을 보냈습니다.'],
  [55.3, 58.0, '1,679개 점으로 된<br>\'아레시보 메시지\'입니다.'],
];
const TITLE_END = 2.7, END = 58, DUR = 63;
const COUNTER = { label: '서울에 남은 사람', note: '(가정)', unit: '명' };
const CK = [[8.6, 9281625], [13, 2900000], [20, 52000], [29, 380], [33.2, 1]];
const counter = t => counterValue(t, CK);
const EL = [[0, 0], [13, 9], [13, 180], [20, 225], [20, 1440], [29, 1560], [29, 10080], [36, 10400], [36, 262080], [44, 263500], [44, 525600], [58, 525840]]; // 분
function elapsed(t) { let m = 0; for (let i = 1; i < EL.length; i++) if (t < EL[i][0] && EL[i][0] > EL[i - 1][0]) { m = lerp(EL[i - 1][1], EL[i][1], (t - EL[i - 1][0]) / (EL[i][0] - EL[i - 1][0])); break; } if (t >= 58) m = 525840;
  m = Math.floor(m); if (m < 60) return `${m}분`; if (m < 1440) return `${Math.floor(m / 60)}시간 ${m % 60}분`; return `${Math.floor(m / 1440)}일 ${Math.floor(m % 1440 / 60)}시간`; }
function look(k) {
  const L = {
    A: { top: '#5a87b8', mid: '#c9d6e0', bot: '#efe2cf', fog: ['#d9d6cc', 300, 2600], hemi: ['#f1ecdf', '#7d7466', 1.05], sun: ['#ffe2b8', 2.6, V3(-0.6, 0.75, 0.4)], exp: 0.95 },
    B: { top: '#5f86b2', mid: '#d8cfc0', bot: '#f0d2a8', fog: ['#dcc9ae', 250, 1600], hemi: ['#f8ecd8', '#a89a84', 1.7], sun: ['#ffcf98', 2.4, V3(-0.5, 0.7, 0.45)], exp: 1.05 },
    C: { top: '#ffffff', mid: '#ffffff', bot: '#ffffff', fog: ['#e8ecef', 40, 80], hemi: ['#ffffff', '#c9ccc8', 1.75], sun: ['#ffffff', 0.9, V3(0.2, 1, 0.5)], exp: 1.0 },
    D: { top: '#5a87b8', mid: '#c4d4e2', bot: '#e8e2d4', fog: ['#cfd6dc', 400, 3600], hemi: ['#eef2f6', '#8a8274', 1.25], sun: ['#fff0d8', 1.8, V3(0.3, 0.7, -0.6)], exp: 1.0 },
    E: { top: '#5a87b8', mid: '#c4d8e6', bot: '#e6ead8', fog: ['#d4dcd8', 200, 1400], hemi: ['#f0f4e8', '#6c7060', 1.1], sun: ['#fff1d6', 2.4, V3(-0.4, 0.85, 0.3)], exp: 0.98 },
    F: { top: '#41558f', mid: '#e3907a', bot: '#ffcf96', fog: ['#d49a84', 500, 3200], hemi: ['#f0c6b4', '#5a4a4c', 1.35], sun: ['#ffaa66', 1.9, V3(0.9, 0.22, -0.2)], exp: 1.18 },
  }[k];
  skyMat.uniforms.top.value.set(L.top); skyMat.uniforms.mid.value.set(L.mid); skyMat.uniforms.bot.value.set(L.bot);
  scene.fog.color.set(L.fog[0]); scene.fog.near = L.fog[1]; scene.fog.far = L.fog[2];
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; renderer.toneMappingExposure = L.exp; return L;
}
const $ = id => stage.querySelector(`#${id}`);
$('clab').textContent = COUNTER.label; $('cnote').textContent = COUNTER.note;
function setCam(cam, tgt, fov) { camera.position.copy(cam); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(tgt); camera.updateMatrixWorld(); }
const ARM_R = () => CL(0.32, -0.6, 0.05), ARM_L = () => CL(-0.32, -0.6, 0.05);

render = function (t) {
  const cur = SC.find(s => t >= s[0] && t < s[1]) || SC[SC.length - 1];
  const S = cur[2], key = cur[3], L = look(key);
  for (const s of [A, B, C, D, E]) s.visible = s === S;
  const o = S.position; let cam, tgt, fov = 62, shake = 0, flash = 0, expMul = 1;
  handR.visible = handL.visible = false; handR.up.set(0, 1, 0); handL.up.set(0, 1, 0);
  A_PHONE.visible = false; A_GRASS.visible = key === 'F'; A_DOTS.visible = key === 'F'; A_PEOPLE.forEach(p => p.g.visible = key === 'A');
  A_BEAMS.forEach(b => b.visible = false);

  if (key === 'A') {
    const dark = ease((t - 2.6) / 3.2);                    // 비행체 그림자
    sun.intensity = L.sun[1] * lerp(1, 0.12, dark); hemi.intensity = L.hemi[2] * lerp(1, 0.62, dark);
    const ux = 0, uz = lerp(-1100, -40, ease((t - 2.2) / 5.2)), uy = lerp(320, 125, ease((t - 2.2) / 5.2));
    A_UFO.position.set(ux, uy, uz); spinUfo(A_UFO, t);
    const up = ease((t - 3.4) / 2.6), back = ease((t - 11.2) / 1.8);
    cam = V3(1.4, 1.62, lerp(10, 12.5, back));
    const pitch = lerp(0.18, 0.62, up) - 0.42 * ease((t - 8.3) / 1.0) + 0.12 * back, yaw = lerp(0, -0.05, up) + 0.28 * ease((t - 11.0) / 1.6);
    tgt = cam.clone().add(V3(Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw)));
    if (t > 6.0) shake = 0.004 + 0.002 * Math.sin(t * 2);
    if (t > 11.2) shake = 0.006 + 0.02 * ease((t - 11.6) / 1.4);
    // 빛 기둥
    A_BEAMS.forEach((b, i) => { const [x, z, a] = beamA(i, t); setBeam(b, x, z, 3.2, uy - 10, 0.62 * a * (0.9 + 0.1 * Math.sin(t * 9 + i))); });
    // 사람: 서성임 → 올려다봄 → 달아남 / 빛에 닿으면 떠오름
    A_PEOPLE.forEach((p, idx) => {
      const lifting = t > p.lift;
      if (lifting) { const k = t - p.lift; walk(p, t, 0, false); p.g.position.y = 0.4 * k * k * 2.2 + k * 0.6; p.g.rotation.y = p.ry + k * 0.8; p.arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * 0.5; }); p.g.visible = p.g.position.y < 60; p.head.rotation.x = -0.4; return; }
      if (t < 8.6) { walk(p, t, t * 0.5 * p.sp, t < 5.5 || idx % 3 === 0); if (t > 4.5) p.head.rotation.x = -0.45 * ease((t - 4.5 - (idx % 5) * 0.2) / 0.8); }
      else { const away = Math.atan2(p.x0 - 1.4, p.z0 + 60); if (!p.fled) p.fled = 1; walk({ ...p, ry: idx % 2 ? Math.PI / 2 * Math.sign(p.x0 || 1) : Math.PI - 0.0 }, t, 8.6 * 0.5 * p.sp + (t - 8.6) * 3.2 * p.sp, true, 1.6); }
    });
    setCam(cam.clone().add(V3(noise(t, 31) * shake, noise(t, 27) * shake, 0)), tgt, 62);
    // 휴대폰(0~6초 들고 있다 내려감)
    const down = ease((t - 5.4) / 1.4);
    if (down < 0.99) { A_PHONE.visible = true; const pp = CL(0.1, -0.16 - down * 0.35, -0.5); camPlace(A_PHONE, pp, -0.28 - up * 0.3, -0.18, 0.06);
      curl(handR, 0.5); handR.up.set(0, 0, 1).applyQuaternion(camera.quaternion); aimHand(handR, CL(0.15, -0.26 - down * 0.35, -0.47), ARM_R()); }
    flash = 0.55 * ease((t - 12.3) / 0.7);
  } else if (key === 'B') {
    B_UFO.position.set(lerp(140, -60, ease((t - 13) / 7)), 240, -110); spinUfo(B_UFO, t);
    const bx = lerp(t < 16.6 ? 32 : 9, -12, ease((t - 16.6) / 3.2)); setBeam(B_BEAM, t < 16.6 ? lerp(32, 9, ease((t - 15.4) / 1.2)) : bx, -70, 4.6, 230, clamp((t - 15.4) / 0.4));
    if (t < 16.6) { const k = (t - 13) / 3.6; cam = V3(o.x - 0.6 - k * 1.2, 1.62 + Math.abs(Math.sin(t * 5.0)) * 0.03, lerp(13, 5, k)); tgt = cam.clone().add(V3(lerp(0.35, -0.1, k), 0.02, -1)); }
    else { const k = ease((t - 16.6) / 0.9); cam = V3(o.x + lerp(-2.0, -2.72, k), lerp(1.62, 1.3, k), lerp(5, 1.2, k)); tgt = cam.clone().add(V3(lerp(-0.1, -0.2, k), lerp(0.02, 0.1, k), -1)); shake = 0.004; }
    setCam(cam.clone().add(V3(noise(t, 31) * shake, noise(t, 27) * shake, 0)), tgt, 62);
    if (t > 16.7) { const k = ease((t - 16.7) / 0.6); handL.up.set(-1, 0, 0); curl(handL, 0.12);
      const palm = V3(o.x - 3.03, lerp(0.85, 1.22, k), camera.position.z - 0.62); aimHand(handL, palm, CL(-0.34, -0.66, 0.05)); }
  } else if (key === 'C') {
    cam = V3(o.x + 0.1 + Math.sin(t * 0.7) * 0.02, 1.6, 0.35); tgt = V3(o.x + 0.08, 1.12, -1.0);
    const reach = ease((t - 23.6) / 1.3), lift = ease((t - 25.1) / 1.1);
    if (t > 25.2) tgt = tgt.lerp(V3(o.x + 0.05, 1.35, -1.0), lift);
    setCam(cam, tgt, 60);
    const bottleW = C.localToWorld(C_BOTTLE_AT.clone());
    const holdW = CL(-0.02, -0.07, -0.5);
    if (t > 25.0) { const p = bottleW.clone().add(V3(0, 0.02, 0)).lerp(holdW, lift); camPlace(C_HELD, p, lerp(0, 0.1, lift), lerp(0, -0.25, lift) + Math.PI * 0.5 * lift * 0, 0); if (lift < 0.01) C_HELD.quaternion.identity(); }
    else { C_HELD.position.copy(C_BOTTLE_AT); C_HELD.position.y += 0.015; C_HELD.quaternion.identity(); }
    if (t > 23.4) { const rest = CL(0.3, -0.62, -0.45); const at = bottleW.clone().add(V3(0.06, 0.1, 0.06));
      let hp = rest.clone().lerp(at, reach); if (t > 25.0) hp = C_HELD.localToWorld(V3(0.06, 0.05, 0.03));
      curl(handR, lerp(0.2, 0.75, clamp((t - 24.8) / 0.25))); handR.up.set(0, 0, 1).applyQuaternion(camera.quaternion); aimHand(handR, hp, ARM_R()); }
  } else if (key === 'D') {
    const up = ease((t - 32.6) / 1.6);
    cam = V3(o.x - 0.05, lerp(1.22, 1.3, up), lerp(-0.85, -0.95, up));
    tgt = V3(o.x + lerp(0.05, 0.0, up), lerp(0.85, 1.75, up), lerp(-1.55, -3.2, up));
    if (up > 0) tgt = V3(o.x + lerp(0.05, -0.02, up), lerp(0.85, 1.32 + 0.33, up), lerp(-1.55, -4, up));
    setCam(cam, tgt, lerp(58, 64, up));
    D_DIAL.rotation.y = t * 1.6 - 29 * 1.6; D_UFOS.forEach((u, i) => spinUfo(u, t + i));
    if (up < 0.95) { const dw = D_DIAL.getWorldPosition(V3(0, 0, 0)); curl(handR, 0.55); handR.up.set(0, 1, 0); aimHand(handR, dw.add(V3(0.03, 0.04 - up * 0.3, 0.06 + up * 0.2)), ARM_R()); handR.rotateZ(Math.sin(t * 1.6) * 0.15); }
  } else if (key === 'E') {
    spinUfo(E_UFO, t);
    if (t < 39.8) { cam = V3(o.x - 3.0, lerp(1.6, 1.15, ease((t - 36) / 1.2)), 2.2); tgt = V3(o.x - 1.6, -0.3, 0.9); }
    else { const k = ease((t - 39.8) / 1.0), w = Math.max(0, t - 40.3); cam = V3(o.x - 3.6, lerp(0.95, 1.6, k) + Math.abs(Math.sin(t * 5)) * 0.03 * k, 2.2 - w * 1.2); tgt = V3(o.x - 3.2, lerp(-0.2, 2.6, k), cam.z - 6); }
    setCam(cam, tgt, 62);
    const potW = o.clone().add(V3(-2.15, -0.2 + 0.03 * Math.sin(t * 2), 1.75));
    const dip = ease((t - 37.2) / 1.0), raise = ease((t - 38.6) / 0.9);
    if (t < 40.4) { const p = CL(0.1, -0.34, -1.0).lerp(potW, dip).lerp(CL(0.04, -0.22, -0.95), raise); E_POT.visible = true; E_POT.position.copy(E.worldToLocal(p)); E_POT.rotation.set(0, 0.3, 0);
      E_POT.getObjectByName('w').visible = raise > 0.3;
      curl(handR, 0.7); E_POT.updateMatrixWorld(); aimHand(handR, E_POT.localToWorld(V3(0.31, 0.03, 0)), ARM_R()); }
    else { E_POT.visible = false; const sw = Math.sin(t * 2.6) * 0.03; curl(handR, 0.65); aimHand(handR, CL(0.22, -0.4 + sw, -0.5), ARM_R()); }
  } else { // F 해질녘 1년째 + 반전
    A_UFO.position.set(0, 400, -500); spinUfo(A_UFO, t); A_UFO.rotation.y = 0;
    const quiet = ease((t - 47.6) / 0.5) * (1 - ease((t - 49.55) / 0.15)); expMul = 1 - 0.32 * quiet;
    const lookUp = ease((t - 49.8) / 1.6), zoom = ease((t - 52.6) / 5.0);
    cam = V3(2.6, 1.62, 16 - (t - 44) * 0.12);
    const pitch = lerp(lerp(0.36, 0.3, lookUp), 0.24, zoom);
    tgt = cam.clone().add(V3(lerp(-0.06, -0.055, lookUp), Math.tan(pitch), -1));
    setCam(cam, tgt, lerp(62, 50, zoom));
    dotsAt(t);
    if (t < 49.6) { curl(handR, 0.55); aimHand(handR, CL(0.24, -0.5 + Math.sin(t * 1.3) * 0.01, -0.5), ARM_R()); }
  }
  renderer.toneMappingExposure = L.exp * expMul;
  const span = { A: 60, B: 50, C: 6, D: 6, E: 25, F: 60 }[key]; const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = 800; sc.updateProjectionMatrix();
  const focus = camera.position.clone().add(camera.getWorldDirection(V3(0, 0, 0)).setY(0).normalize().multiplyScalar(span * 0.4));
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(L.sun[2].clone().normalize(), 400);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);

  // ---------- 겹침 글자 ----------
  $('title').style.opacity = t < TITLE_END ? 1 : clamp(1 - (t - TITLE_END) / 0.3);
  $('hud').style.opacity = t < END ? clamp((t - 0.0) / 0.2) : 0;
  $('place').textContent = cur[4]; $('el').textContent = elapsed(t);
  paintCounter($('big'), counter(t), COUNTER.unit);
  const j = JUMPS.find(([a]) => t >= a - 0.05 && t < a + 1.3);
  paintCenterText($('jump'), j ? j[1] : '', j ? Math.min(clamp((t - j[0]) / 0.15), clamp((j[0] + 1.3 - t) / 0.25)) : 0);
  $('jump').style.transform = j ? `scale(${1.08 - 0.08 * clamp((t - j[0]) / 0.3)})` : '';
  const dj = JUMPS.reduce((m, [a]) => Math.min(m, Math.abs(t - a)), 9);
  $('dip').style.opacity = clamp(1 - dj / 0.22) * 0.85;
  $('flash').style.opacity = flash * (t < 13 ? 1 : 0);
  paintCaption($('sub'), t, SUBS);
  $('endcard').style.opacity = clamp((t - END) / 0.4);
};


render(0);

})();
return { ready, seek(t) { render(t); }, dispose() { disposeScene(); stage.remove(); style.remove(); } };
}
