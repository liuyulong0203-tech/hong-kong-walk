import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildIFC, defaults } from './app/ifc-model';

export function showLandmark(host: HTMLElement) {
  host.innerHTML = `
    <section class="landmark-scene" aria-label="可旋转的国际金融中心二期建筑模型"></section>
    <article class="landmark-note">
      <h1>国际金融中心二期</h1>
      <p>开源模型 · 拖动旋转，滚动缩放</p>
      <a href="https://wander-hk.github.io/hong-kong-walk/">进入完整香港漫游 ↗</a>
      <small>本地完整漫游需要自备角色与载具等素材，见仓库 README。</small>
    </article>`;
  const surface = host.querySelector<HTMLElement>('.landmark-scene')!;
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  surface.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x183647);
  scene.add(new T.HemisphereLight(0xf7fcff, 0x93a7b0, 2.2));
  const light = new T.DirectionalLight(0xffe5be, 3);
  light.position.set(180, 480, 160);
  scene.add(light, buildIFC(defaults));
  const camera = new T.PerspectiveCamera(42, 1, 1, 2500);
  camera.position.set(380, 245, 490);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 206, 0);
  controls.minDistance = 100;
  controls.maxDistance = 1250;
  controls.update();
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener('change', draw);
  function resize() {
    const { width, height } = surface.getBoundingClientRect();
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    draw();
  }
  new ResizeObserver(resize).observe(surface);
  resize();
}
