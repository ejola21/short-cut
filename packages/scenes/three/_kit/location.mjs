import * as THREE from './lib/three.module.js';
import { createBuilders } from './builders.mjs';
import { createHud } from './hud.mjs';

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, k) => a.map((value, i) => value + (b[i] - value) * k);

export function validateTimeline(params, paths) {
  const known = new Set(paths.map(path => path.id));
  let end = 0;
  for (const shot of params.shots) {
    if (!known.has(shot.name) || shot.start < end || shot.end <= shot.start ||
        !Number.isFinite(shot.start) || !Number.isFinite(shot.end)) {
      throw new Error('카메라 경로의 이름과 겹치지 않는 시간 구간을 확인해 주세요.');
    }
    end = shot.end;
  }
  for (const keys of [params.counter?.values, params.captions?.map(cue => [cue.t]), params.center?.map(cue => [cue.t])]) {
    if (!keys) continue;
    if (keys.some(([t], i) => !Number.isFinite(t) || t < 0 || (i > 0 && t <= keys[i - 1][0]))) {
      throw new Error('숫자판과 문구의 시각은 중복 없이 시간순으로 적어 주세요.');
    }
  }
}

export function cameraAt(t, timeline, paths) {
  // 빈 구간은 직전 경로의 끝을 유지하고, 첫 구간 전에는 첫 화면을 유지한다.
  const cue = timeline.find(cue => t >= cue.start && t < cue.end) ??
    timeline.findLast(cue => cue.start <= t) ?? timeline[0];
  const shot = paths.find(path => path.id === cue.name);
  const progress = clamp((t - cue.start) / (cue.end - cue.start));
  const k = progress * progress * (3 - 2 * progress);
  const position = mix(shot.from, shot.to, k);
  if (shot.bob) position[1] += Math.abs(Math.sin(t * 5.2)) * 0.03;
  return { shot, k, position, target: mix(shot.targetFrom, shot.targetTo, k) };
}

function disposeGraph(scene) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  scene.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry) geometries.add(object.geometry);
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
    object.shadow?.dispose();
  });
  geometries.forEach(value => value.dispose());
  materials.forEach(value => value.dispose());
  textures.forEach(value => value.dispose());
}

export function createLocation(root, { params, start = 0, size = { width: 1080, height: 1920 } }, paths, build) {
  validateTimeline(params, paths);
  const stage = document.createElement('div');
  Object.assign(stage.style, { position: 'absolute', width: '1080px', height: '1920px', overflow: 'hidden',
    transformOrigin: 'top left', transform: `scale(${size.width / 1080}, ${size.height / 1920})` });
  root.append(stage);
  const hud = createHud(stage, params, start);
  let renderer, scene, kit, location, disposed = false;
  function cleanup() {
    if (scene) disposeGraph(scene);
    kit?.dispose(); renderer?.dispose(); stage.remove();
  }
  const ready = (async () => {
    await Promise.all(['500 26px Pretendard', '700 50px Pretendard', '800 80px Pretendard'].map(font => document.fonts.load(font)));
    if (disposed) return;
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '1080px', height: '1920px' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    stage.prepend(renderer.domElement);
    scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 1080 / 1920, 0.02, 9000); scene.add(camera);
    kit = createBuilders(scene, camera, renderer);
    location = build(scene, camera, kit);
    const props = new Set(params.props ?? []);
    const indoor = paths.some(path => path.indoor);
    const time = params.time ?? 'day';
    const palettes = {
      day: ['#5a87b8', '#c9d6e0', '#efe2cf', '#fff0d8', 2.4, 1.15],
      dusk: ['#3c4671', '#c18b83', '#f2b27a', '#ffc494', 1.25, 1.3],
      night: ['#233550', '#617899', '#a3acc0', '#bddeff', 0.7, 1.5],
    };
    const [top, mid, bot, light, intensity, exposure] = palettes[time];
    kit.skyMat.uniforms.top.value.set(top); kit.skyMat.uniforms.mid.value.set(mid); kit.skyMat.uniforms.bot.value.set(bot);
    scene.fog.color.set(mid); scene.fog.near = indoor ? 20 : 180; scene.fog.far = indoor ? 2600 : 3000;
    kit.hemi.intensity = indoor ? 1.8 : 1.2; kit.sun.color.set(light); kit.sun.intensity = intensity;
    renderer.toneMappingExposure = exposure;
    location.seek = t => {
      const { shot, k, position, target } = cameraAt(t, params.shots, paths);
      camera.position.set(...position); camera.fov = shot.fov; camera.updateProjectionMatrix();
      camera.lookAt(...target); camera.updateMatrixWorld();
      kit.handR.visible = shot.hand; kit.handL.visible = false;
      kit.handR.up.set(0, 1, 0);
      if (shot.hand) {
        kit.curl(kit.handR, 0.45);
        kit.aimHand(kit.handR, kit.CL(0.18, -0.25 + Math.sin(t * 2.6) * 0.01, -0.5), kit.CL(0.33, -0.6, 0.05));
      }
      location.group.updateMatrixWorld(true);
      location.update(t, shot, k, props);
      const span = indoor ? 12 : 60, shadow = kit.sun.shadow.camera;
      shadow.left = -span; shadow.right = span; shadow.top = span; shadow.bottom = -span;
      shadow.near = 1; shadow.far = 800; shadow.updateProjectionMatrix();
      const focus = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(span * 0.4));
      kit.sun.target.position.copy(focus); kit.sun.position.copy(focus).add(new THREE.Vector3(-180, 300, 140));
      kit.sky.position.copy(camera.position);
      renderer.render(scene, camera); hud.seek(t);
    };
    location.seek(0);
  })().catch(error => { cleanup(); throw error; });
  return { ready, seek(t) { if (!disposed) location?.seek(t); }, dispose() { disposed = true; cleanup(); } };
}
