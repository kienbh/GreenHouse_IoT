// Nhà kính IoT · mô phỏng 3D: Lắp ráp (assembly) · Tính năng (features) · Bản sao số (digital twin)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STEPS, partInfo, PANEL_KEYS } from './parts.js';
import { GreenhouseSim, WEATHER, RULE, PROPOSED } from './sim.js';
import { TomatoPlant } from './tomato.js';
import { MiniChart, SERIES } from './chart.js';
import { SimSource, MqttSource } from './twin.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const fmtH = (h) => { const m = Math.floor(((h % 24) + 24) % 24 * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const Q = new URLSearchParams(location.search);

// ===================== Cảnh 3D =====================
const view = $('#view');
if (Q.has('kiosk')) document.body.classList.add('kiosk');   // chỉ hiện khung 3D (dùng khi quay GIF / trình chiếu)
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: Q.has('capture') });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.has('capture') ? 1 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setClearColor(0x000000, 0);
view.prepend(renderer.domElement);
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const camera = new THREE.PerspectiveCamera(35, 1, 0.005, 20);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.minDistance = 0.15; controls.maxDistance = 3; controls.maxPolarAngle = Math.PI * 0.52;
const hemi = new THREE.HemisphereLight(0xdff2e6, 0x1a2a20, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(0.6, 1.2, 0.8); scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd8ff, 0.5); fill.position.set(-0.8, 0.4, -0.6); scene.add(fill);

// nền: đĩa sàn + bóng giả (contact shadow)
function radialTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), new THREE.MeshBasicMaterial({ map: radialTex('rgba(46,70,58,0.9)', 'rgba(14,22,18,0)'), transparent: true, depthWrite: false }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.001; scene.add(floor);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.55), new THREE.MeshBasicMaterial({ map: radialTex('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.0005; scene.add(shadow);

const rig = new THREE.Group(); scene.add(rig);   // dời mô hình về gốc tọa độ, sàn y = 0
let cad = null;                                   // gốc GLB (tọa độ CAD, mét)

const CAMS = { front: [0, 0.27, 0.95], iso: [0.62, 0.42, 0.72], top: [0.0, 1.05, 0.05], side: [0.95, 0.24, 0.05] };
const TARGET = new THREE.Vector3(0, 0.15, 0);
function setCam(name, instant = true) {
  const k = Math.max(1, 1.25 / camera.aspect);
  const p = (CAMS[name] || CAMS.iso).map((v) => v * k);
  camTween = { from: camera.position.clone(), to: new THREE.Vector3(...p), t: instant ? 1 : 0 };
  if (instant) camera.position.set(...p);
  controls.target.copy(TARGET); controls.update();
}
let camTween = null;
$$('[data-cam]').forEach((b) => b.onclick = () => setCam(b.dataset.cam, false));

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
resize(); setCam('iso');

// ===================== Nạp mô hình CAD =====================
const parts = [];               // { obj, info, base, dir, center, meshes, mats }
const meshToPart = new Map();
const X = {};                   // đối tượng đặc biệt: fans, tank, water, heater, ledbar, pots...
const MAT = {
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xe6f6ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4, clearcoat: 1 }),
  alu: () => new THREE.MeshStandardMaterial({ color: 0xc2c7cb, metalness: 0.85, roughness: 0.32 }),
  dark: (c = 0x2a2f2c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.1, roughness: r }),
  std: (c, m = 0.1, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }),
};
const DEFAULT_COL = '0.591,0.638,0.855';
function styleFor(key, matName, part) {
  const col = matName.replace(/^c_/, '');
  const isDef = col === DEFAULT_COL || col === 'none';
  switch (key) {
    case '1_tuong_ben_canh_cay': case '1_tuong_ben_canh_mach': case '2_tuong_mai_mat_truoc': case '3_mai_nha_mo_cay': case 'mica 2': return MAT.glass();
    case '5_vach_ngan_mach': { const m = MAT.glass(); m.opacity = 0.32; m.color.set(0xf4f8fa); return m; }
    case 'frame': case 'LCF6-2020-400': case 'mái nhà': return isDef || col.startsWith('0.533') ? MAT.alu() : MAT.std(0x8a8f93, 0.6, 0.4);
    case '0_De_nha': return MAT.dark(0x2b302d, 0.85);
    case '22_mach_dien_PCB': return col.startsWith('0.000,1.000') ? MAT.std(0x16703a, 0.1, 0.45) : MAT.std(0xb9bec2, 0.7, 0.35);
    case 'farm_house': return col === 'none' || isDef ? MAT.std(0x30353a, 0.2, 0.5) : col.startsWith('0.644') ? MAT.std(0xc9c3a8, 0.3, 0.5) : col.startsWith('0.078') ? MAT.std(0x14503a, 0.1, 0.5) : MAT.std(0x1c1c1c, 0.2, 0.5);
    case '13_Binh_nuoc': return new THREE.MeshPhysicalMaterial({ color: 0x1a8a8a, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 });
    case '7.0_may_bom': return col.startsWith('0.216,0.216,1') ? MAT.std(0x5a64d8, 0.2, 0.35) : MAT.std(0xd8dde2, 0.3, 0.4);
    case '10_Quat_thong_gio': return MAT.std(0x25282b, 0.15, 0.55);
    case '29_Cum_quat_heater': { if (col.startsWith('1.000,1.000')) return MAT.std(0xc9a43b, 0.9, 0.3); const m = new THREE.MeshStandardMaterial({ color: 0xaeb4b8, metalness: 0.8, roughness: 0.35 }); m.userData.heat = true; return m; }
    case 'thanh led': return MAT.std(0xe2e4e6, 0.6, 0.35);
    case 'B10-Montaj': return part === 'chau' ? MAT.std(0xf1ede6, 0, 0.6) : MAT.std(0x2f7a35, 0, 0.7);
    case '17_man_hinh_oled': return MAT.std(0x1d4f96, 0.1, 0.5);
    case 'DHT11': return MAT.std(0x3d8fd8, 0.05, 0.55);
    case '12_pin': return MAT.std(0x22282f, 0.2, 0.5);
    case '9.0_tam_cam_bien_mua': case '9.1_mach_cam_bien_mua': return MAT.std(0x1c5fa8, 0.2, 0.45);
    case 'nap': return MAT.std(0xeeeeee, 0, 0.5);
    case 'oc_M4': case 'oc_M3': return MAT.std(0x3b3d40, 0.8, 0.35);
    default: return isDef ? MAT.std(0x2e3236, 0.2, 0.5) : MAT.std(0x777777);
  }
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const ready = new Promise((resolve, reject) => loader.load('models/greenhouse.glb', (g) => { try { setup(g.scene); resolve(); } catch (e) { reject(e); } },
  (e) => { if (e.total) $('#loadTxt').textContent = `Đang tải mô hình CAD… ${Math.round(e.loaded / e.total * 100)}%`; },
  (e) => { $('#loadTxt').textContent = 'Không tải được mô hình: ' + e.message; reject(e); }));

function setup(root) {
  cad = root; rig.add(cad);
  cad.updateMatrixWorld(true);
  // nhóm chi tiết = con trực tiếp của node có nhiều con nhất (smart_farm_lap_ghep)
  let asm = cad; cad.traverse((n) => { if (n.children.length > asm.children.length) asm = n; });
  const box = new THREE.Box3().setFromObject(asm);
  const c = box.getCenter(new THREE.Vector3());
  rig.position.set(-c.x, -box.min.y, -c.z);
  const center = c.clone();
  for (const obj of [...asm.children]) {
    const info = partInfo(obj.name);
    const pb = new THREE.Box3().setFromObject(obj);
    if (pb.isEmpty()) continue;
    const pc = pb.getCenter(new THREE.Vector3());
    const radial = pc.clone().sub(center); radial.y = Math.max(0, radial.y);
    const d = new THREE.Vector3(...info.dir);
    // hướng tách theo phía của chi tiết so với tâm (vách trái bay sang trái, vách phải sang phải)
    for (const ax of ['x', 'z']) if (d[ax] && Math.sign(d[ax]) !== Math.sign(radial[ax]) && Math.abs(radial[ax]) > 0.05) d[ax] *= -1;
    if (radial.lengthSq() > 1e-6) d.addScaledVector(radial.clone().normalize(), 0.35);
    if (d.lengthSq() < 1e-6) d.copy(radial).normalize().multiplyScalar(0.3);
    else d.normalize();
    const p = { obj, info, base: obj.position.clone(), dir: d, center: pc, box: pb, meshes: [], u: 0, vis: true, flash: 0 };
    obj.traverse((m) => {
      if (!m.isMesh) return;
      let sub = ''; for (let q = m.parent; q && q !== obj; q = q.parent) { if (/^chau(_\d+)?$/.test(q.name)) sub = 'chau'; if (/^la(_\d+)?$/.test(q.name)) sub = 'la'; }
      m.material = styleFor(info.key, m.material.name || '', sub);
      if (PANEL_KEYS.some((k) => info.key.startsWith(k))) { m.renderOrder = 10; p.glass = true; }
      if (info.key === '13_Binh_nuoc' || info.key === '5_vach_ngan_mach') m.renderOrder = 9;
      p.meshes.push(m); meshToPart.set(m, p);
    });
    parts.push(p);
  }
  addExtras();
  $('#loading').classList.add('done');
  buildStepList(); setStep(0); applyMode();
}

// ---------- thêm chi tiết động: cánh quạt quay, nước, dòng chảy, đèn, sưởi, OLED, cây cà chua, camera ----------
const part = (k) => parts.filter((p) => p.info.key === k);
function splitRotor(p, ratio = 0.43) {
  const wb = p.box, ctr = wb.getCenter(new THREE.Vector3());
  const size = wb.getSize(new THREE.Vector3());
  const R = Math.min(size.x, size.y) * ratio;
  const rot = [], rest = [];
  const v = new THREE.Vector3();
  let mat = null;
  for (const m of p.meshes) {
    mat = m.material;
    const g = m.geometry, pos = g.attributes.position, idx = g.index;
    m.updateWorldMatrix(true, false);
    const mw = m.matrixWorld.clone().premultiply(new THREE.Matrix4().copy(cad.matrixWorld).invert());
    const n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      const tri = []; let inside = true;
      for (let j = 0; j < 3; j++) {
        const i = idx ? idx.getX(t + j) : t + j;
        v.fromBufferAttribute(pos, i).applyMatrix4(mw);
        tri.push(v.x, v.y, v.z);
        if (Math.hypot(v.x - ctr.x, v.y - ctr.y) > R) inside = false;
      }
      (inside ? rot : rest).push(...tri);
    }
    m.visible = false;
  }
  const mk = (arr, off) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); if (off) g.translate(-off.x, -off.y, -off.z); g.computeVertexNormals(); return g; };
  // tọa độ trong part.obj (part.obj ở gốc khi lắp ráp)
  const restM = new THREE.Mesh(mk(rest), mat); p.obj.add(restM);
  const pivot = new THREE.Group(); pivot.position.copy(ctr); p.obj.add(pivot);
  const rotM = new THREE.Mesh(mk(rot, ctr), MAT.std(0x1d2023, 0.2, 0.5)); pivot.add(rotM);
  for (const m of [restM, rotM]) { p.meshes.push(m); meshToPart.set(m, p); }
  return pivot;
}

const flowUniforms = { uTime: { value: 0 }, uOn: { value: 0 } };
function addExtras() {
  // Quạt: tách cánh quạt (rotor) để quay
  X.fans = part('10_Quat_thong_gio').map((p) => ({ pivot: splitRotor(p), speed: 0 }));
  // Bình nước + mặt nước
  const tank = part('13_Binh_nuoc')[0];
  if (tank) {
    const b = tank.box, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const r = Math.min(s.x, s.z) / 2 * 0.9, h = s.y * 0.86;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 32).translate(0, 0.5, 0),
      new THREE.MeshPhysicalMaterial({ color: 0x3fb6ff, transparent: true, opacity: 0.55, roughness: 0.1, emissive: 0x0b3a5c, depthWrite: false }));
    water.position.set(c.x, b.min.y + 0.004, c.z); water.renderOrder = 8; tank.obj.add(water);
    X.water = { mesh: water, h };
  }
  // Chậu cây: tâm, mặt đất, cây cà chua
  X.pots = [];
  part('B10-Montaj').forEach((p, i) => {
    let potNode = null, leafNode = null;
    p.obj.traverse((n) => { if (/^chau(_\d+)?$/.test(n.name)) potNode = n; if (/^la(_\d+)?$/.test(n.name)) leafNode = n; });
    const pb = new THREE.Box3().setFromObject(potNode || p.obj);
    const pc = pb.getCenter(new THREE.Vector3()), ps = pb.getSize(new THREE.Vector3());
    const soilY = pb.max.y - 0.005;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(Math.min(ps.x, ps.z) * 0.45, 32), MAT.std(0x4a3523, 0, 0.95));
    soil.rotation.x = -Math.PI / 2; soil.position.set(pc.x, soilY, pc.z); p.obj.add(soil);
    const tom = new TomatoPlant(i + 3, i === 0 ? 1.08 : 0.98);
    tom.position.set(pc.x, soilY, pc.z); tom.rotation.y = i * 2.1 + 0.4; p.obj.add(tom);
    tom.traverse((m) => { if (m.isMesh) meshToPart.set(m, p); });
    X.pots.push({ part: p, center: new THREE.Vector3(pc.x, soilY, pc.z), soil, tom, leaf: leafNode });
  });
  // Dòng nước trong ống tưới (ống phát sáng có vạch chạy) + giọt nước
  const pump = part('7.0_may_bom')[0];
  if (pump && X.pots.length) {
    // đường ống theo ống CAD: bình -> bơm -> ống đứng -> ống nhỏ giọt chạy dọc hai chậu (y ~ 0,315 m)
    const yL = 0.315, zL = 0.556;
    const pts = [[0.31, 0.268, 0.70], [0.31, 0.268, 0.648], [0.255, 0.268, 0.648], [0.25, 0.29, 0.652], [0.252, yL, 0.648], [0.345, yL, 0.62],
      [0.374, yL, 0.596], [0.375, yL, 0.56], [0.33, yL, zL], [0.15, yL, zL], [-0.025, yL, zL]].map((q) => new THREE.Vector3(...q));
    const curve = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const mat = new THREE.ShaderMaterial({
      uniforms: flowUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; uniform float uOn; varying vec2 vUv; void main(){ float s = fract(vUv.x*46.0 - uTime*2.4); float d = smoothstep(0.0,0.25,s)*smoothstep(0.75,0.5,s); vec3 c = mix(vec3(0.1,0.45,1.0), vec3(0.75,0.97,1.0), d); gl_FragColor = vec4(c, (0.3 + 0.7*d) * uOn); }',
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.0052, 10, false), mat);
    tube.renderOrder = 12; pump.obj.add(tube);
    X.flow = { tube };
    // giọt nước bắn từ lỗ nhỏ giọt vào đất (đường cong parabol)
    const dropG = new THREE.SphereGeometry(0.0016, 8, 6), dropM = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.9 });
    X.drops = [];
    for (const pot of X.pots) for (let k = 0; k < 4; k++) {
      const d = new THREE.Mesh(dropG, dropM); d.visible = false; pump.obj.add(d);
      const a = new THREE.Vector3(pot.center.x + (k - 1.5) * 0.008, yL + 0.004, zL - 0.004);
      const e = new THREE.Vector3(pot.center.x + (k - 1.5) * 0.012, pot.center.y + 0.001, pot.center.z + 0.012 - (k % 2) * 0.012);
      X.drops.push({ m: d, a, e, ph: k / 4 });
    }
  }
  // Bộ sưởi PTC: ánh sáng đỏ cam + phát xạ
  const heater = part('29_Cum_quat_heater')[0];
  if (heater) {
    const c = heater.box.getCenter(new THREE.Vector3());
    const light = new THREE.PointLight(0xff5a1f, 0, 0.35, 2); light.position.set(c.x, heater.box.max.y + 0.01, c.z); heater.obj.add(light);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(heater.box.max.x - heater.box.min.x, 0.002, heater.box.max.z - heater.box.min.z),
      new THREE.MeshBasicMaterial({ color: 0xff4a12, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(c.x, heater.box.max.y + 0.0012, c.z); heater.obj.add(glow);
    X.heater = { light, glow, mats: heater.meshes.map((m) => m.material).filter((m) => m.userData.heat), v: 0 };
  }
  // Thanh LED trồng cây: dải phát sáng + đèn chiếu xuống tán
  const bar = part('thanh led')[0];
  if (bar) {
    const b = bar.box, cz = (b.min.z + b.max.z) / 2;
    const stripM = new THREE.MeshBasicMaterial({ color: 0xff7ae0, transparent: true, opacity: 0.15 });
    for (const dz of [-0.022, 0.022]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(b.max.x - b.min.x - 0.04, 0.003, 0.008), stripM);
      s.position.set((b.min.x + b.max.x) / 2, b.min.y - 0.001, cz + dz); bar.obj.add(s);
    }
    const spot = new THREE.SpotLight(0xff9ae8, 0, 0.6, 1.25, 0.6, 1.2);
    spot.position.set((b.min.x + b.max.x) / 2, b.min.y - 0.004, 0.53); spot.target.position.set(spot.position.x, 0.25, 0.53);
    bar.obj.add(spot, spot.target);
    X.led = { stripM, spot, v: 0 };
  }
  // Màn hình OLED: canvas hiển thị số đo
  const oled = part('17_man_hinh_oled')[0];
  if (oled) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const b = oled.box;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry((b.max.x - b.min.x) * 0.78, (b.max.y - b.min.y) * 0.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2 + 0.002, b.max.z + 0.0006); oled.obj.add(scr);
    X.oled = { cv, tex, last: '' };
  }
  // Đèn báo đỏ/xanh + buzzer trên bo mạch (vị trí minh họa)
  const pcb = part('22_mach_dien_PCB')[0];
  if (pcb) {
    const b = pcb.box, y = b.max.y + 0.012, z = b.max.z - 0.012;
    const mk = (col, x) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05, roughness: 0.3 })); m.position.set(x, y, z); pcb.obj.add(m); return m; };
    X.ledR = mk(0xff2a1f, b.min.x + 0.012); X.ledG = mk(0x29e06a, b.min.x + 0.024);
    const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 20), MAT.std(0x151515, 0.2, 0.5)); bz.position.set(b.min.x + 0.042, y - 0.001, z); pcb.obj.add(bz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0008, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0 }));
    ring.rotation.x = Math.PI / 2; ring.position.copy(bz.position).add(new THREE.Vector3(0, 0.004, 0)); pcb.obj.add(ring);
    X.buzz = { ring };
    X.redLight = new THREE.PointLight(0xff2a1f, 0, 0.2, 2); X.redLight.position.set(b.min.x + 0.012, y + 0.01, z); pcb.obj.add(X.redLight);
  }
  // Camera giám sát gắn trên khung (góc trên, phía khu cây)
  const fr = part('frame')[0];
  if (fr && X.pots.length) {
    const pos = new THREE.Vector3(0.352, 0.452, 0.665);
    const tgt = X.pots[0].center.clone().lerp(X.pots[1]?.center || X.pots[0].center, 0.42).add(new THREE.Vector3(0.01, 0.035, -0.01));
    const cam = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.026), MAT.std(0xf2f4f5, 0.1, 0.4));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 20).rotateX(Math.PI / 2), MAT.std(0x0c0c0c, 0.5, 0.2)); lens.position.z = -0.015;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 20), new THREE.MeshStandardMaterial({ color: 0x0a1a3a, metalness: 0.9, roughness: 0.05 })); glass.position.z = -0.0181; glass.rotation.y = Math.PI;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.005, 0.005, -0.0131);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.02, 8), MAT.alu()); arm.position.set(0, 0.016, 0.006);
    cam.add(body, lens, glass, led, arm); cam.position.copy(pos); cam.lookAt(tgt); cam.rotateY(Math.PI);
    fr.obj.add(cam);
    const mc = new THREE.PerspectiveCamera(62, 16 / 10, 0.004, 3);
    mc.position.copy(pos).add(tgt.clone().sub(pos).normalize().multiplyScalar(0.02)); mc.lookAt(tgt);
    fr.obj.add(mc);
    X.mon = { cam: mc, model: cam, recLed: led };
    meshToPart.set(body, { info: { label: 'Camera giám sát (monitoring camera)', desc: 'Camera Wi-Fi nhỏ (ví dụ ESP32-CAM) theo dõi cây: bổ sung đề xuất, chưa có trong bản CAD gốc.', step: 1 }, meshes: [], obj: cam });
  }
  // Mưa rơi ngoài nhà kính
  const N = 700, rp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { rp[i * 3] = (Math.random() - 0.5) * 1.2; rp[i * 3 + 1] = Math.random() * 0.9; rp[i * 3 + 2] = (Math.random() - 0.5) * 1.0; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  X.rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0x9cc8e8, size: 0.004, transparent: true, opacity: 0.6, depthWrite: false }));
  X.rain.visible = false; scene.add(X.rain);
}

// ===================== Chọn chi tiết (picking) =====================
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let picked = null, downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5 || !cad) return;
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const objs = []; scene.traverseVisible((o) => { if (o.isMesh && meshToPart.has(o)) objs.push(o); });
  const hits = ray.intersectObjects(objs, false);
  // bỏ qua vách kính nếu đang trong suốt và có chi tiết phía sau
  let hit = hits.find((h) => !(meshToPart.get(h.object).glass && glassClear)) || hits[0];
  select(hit ? meshToPart.get(hit.object) : null, hit?.object);
});
function select(p, mesh) {
  if (picked?.meshes) for (const m of picked.meshes) if (m.material.emissive && !m.userData.keepEm) m.material.emissive.setHex(0);
  picked = p;
  const card = $('#pickCard');
  if (!p) { card.hidden = true; return; }
  for (const m of p.meshes) if (m.material.emissive) m.material.emissive.setHex(0x1f6b3f);
  let label = p.info.label, desc = p.info.desc || '';
  if (mesh && mesh.parent && X.pots?.some((q) => q.tom === mesh.parent || mesh.parent.parent === q.tom || mesh.parent.parent?.parent === q.tom)) { label = 'Cây cà chua (tomato plant, mô phỏng)'; desc = X.pots[0].tom.stage; }
  $('#pickName').textContent = label;
  $('#pickDesc').textContent = desc;
  $('#pickStep').textContent = p.info.step ? `Bước lắp ráp ${p.info.step}: ${STEPS[p.info.step]?.title.replace(/^\d+\.\s*/, '')}` : '';
  card.hidden = false;
}

// ===================== Kính trong suốt =====================
let glassClear = true;
$('#optGlass').onchange = (e) => {
  glassClear = e.target.checked;
  for (const p of parts) if (p.glass) for (const m of p.meshes) { m.material.opacity = glassClear ? 0.14 : 0.62; m.material.roughness = glassClear ? 0.04 : 0.35; }
};

// ===================== Chế độ (tabs) =====================
let mode = Q.get('mode') || 'assembly';
$$('[data-mode]').forEach((b) => b.onclick = () => { mode = b.dataset.mode; applyMode(); });
function applyMode() {
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
  $$('[data-pane]').forEach((s) => s.hidden = s.dataset.pane !== mode);
  const live = mode !== 'assembly';
  $('#hud').hidden = !live; $('#pip').hidden = !live || !X.mon; $('#tags').hidden = !live;
  if (live) { stopPlay(); setStep(0); setExplode(0); }
  if (!live) $('#pip').classList.remove('full');
  setPlants();
  if (mode === 'twin') startTwin();
  select(null);
  history.replaceState(null, '', '?mode=' + mode + (Q.has('capture') ? '&capture' : '') + (Q.has('kiosk') ? '&kiosk' : ''));
}
function setPlants() {
  const tomato = mode !== 'assembly' || !$('#optCadPlant').checked;
  for (const pot of X.pots || []) { pot.tom.visible = tomato; if (pot.leaf) pot.leaf.visible = !tomato; pot.soil.visible = tomato; }
}
$('#optCadPlant').onchange = setPlants;

// ===================== Lắp ráp: tách rời + từng bước =====================
let explode = 0, step = 0, playing = null, holdU = null;
const explodeEl = $('#explode');
explodeEl.oninput = () => setExplode(explodeEl.value / 100, false);
function setExplode(v, ui = true) { explode = clamp(v, 0, 1); if (ui) explodeEl.value = Math.round(explode * 100); $('#explodeOut').textContent = Math.round(explode * 100) + '%'; }
function buildStepList() {
  $('#stepList').innerHTML = STEPS.map((s, i) => `<li data-i="${i}">${s.title}</li>`).join('');
  $$('#stepList li').forEach((li) => li.onclick = () => { stopPlay(); setStep(+li.dataset.i); });
}
function setStep(i) {
  const prev = step; step = clamp(i, 0, STEPS.length - 1);
  $('#stepTitle').textContent = STEPS[step].title; $('#stepNo').textContent = `${step}/${STEPS.length - 1}`;
  $('#stepCap').textContent = STEPS[step].cap;
  $$('#stepList li').forEach((li, k) => { li.classList.toggle('cur', k === step); li.classList.toggle('done', step && k < step); });
  for (const p of parts) {
    const s = p.info.step;
    if (step === 0) { p.vis = true; p.target = 0; }
    else if (s < step) { p.vis = true; p.target = 0; }
    else if (s === step) { if (!p.vis || prev > step || prev === 0) p.u = 1; p.vis = true; p.target = 0; p.flash = 1.6; }
    else { p.vis = false; p.target = 1; p.u = 1; }
  }
}
$('#prevStep').onclick = () => { stopPlay(); setStep(step - 1); };
$('#nextStep').onclick = () => { stopPlay(); setStep(step + 1); };
$('#playSteps').onclick = () => playing ? stopPlay() : startPlay();
function startPlay() {
  if (step >= STEPS.length - 1 || step === 0) setStep(1);
  setExplode(0);
  $('#playSteps').innerHTML = '❚❚ Dừng <i>(stop)</i>';
  playing = setInterval(() => { if (step >= STEPS.length - 1) { stopPlay(); return; } setStep(step + 1); }, 2600);
}
function stopPlay() { if (playing) clearInterval(playing); playing = null; $('#playSteps').innerHTML = '▶ Chạy <i>(play)</i>'; }

function updateAssembly(dt) {
  for (const p of parts) {
    if (holdU == null) p.u = p.target === 0 ? Math.max(0, p.u - dt / 1.1) : 1;
    else if (p.info.step === step && step) { p.u = holdU; p.flash = 0.8; }
    const k = explode + 1.6 * ease(p.u);
    p.obj.position.copy(p.base).addScaledVector(p.dir, p.info.dist * k * 1.0 + (p.info.dist === 0 ? 0 : 0));
    p.obj.visible = p.vis;
    if (p.flash > 0 && p !== picked) {
      p.flash = Math.max(0, p.flash - dt);
      const f = Math.sin(Math.min(1, p.flash / 1.6) * Math.PI) * 0.6;
      for (const m of p.meshes) if (m.material.emissive) m.material.emissive.setRGB(0.1 * f, 0.55 * f, 0.25 * f);
    }
  }
}

// ===================== Mô phỏng tính năng =====================
const sim = new GreenhouseSim();
const chart = new MiniChart($('#chart'));
$('#legend').innerHTML = SERIES.map((s) => `<span style="--c:${s.color}">${s.label}${s.key === 't' ? ' 0–50' : ''}</span>`).join('');
$('#weather').innerHTML = Object.entries(WEATHER).map(([k, w]) => `<option value="${k}">${w.vi}</option>`).join('');
let speed = 60, paused = false;
const speedEl = $('#speed');
if (![...speedEl.options].some((o) => o.value === '10')) speedEl.insertAdjacentHTML('afterbegin', '<option value="10">×10</option>');
speedEl.onchange = () => { speed = +speedEl.value; growStop = null; };
$('#weather').onchange = (e) => { sim.weather = e.target.value; markScen(); };
$('#hour').oninput = (e) => { sim.time = sim.day * 86400 + (+e.target.value) * 3600; };
$('#ctlMode').onchange = (e) => { sim.command({ mode: e.target.value }); if (e.target.value === 'manual') sim.manual = { fan: sim.a.ledG, pump: 0, heater: sim.a.heater, ledArray: sim.a.ledArray }; };
$('#pause').onclick = () => { paused = !paused; $('#pause').innerHTML = paused ? '▶ Tiếp tục <i>(resume)</i>' : '❚❚ Tạm dừng <i>(pause)</i>'; };
$('#refill').onclick = () => { sim.s.tank = 100; sim.log('I', 'Đổ đầy bình nước (tank refilled)'); };
$('#resetSim').onclick = () => { sim.reset(); chart.clear(); speed = 60; speedEl.value = '60'; $('#weather').value = sim.weather; markScen(); };
$$('[data-man]').forEach((b) => b.onclick = () => {
  if (sim.mode !== 'manual') { sim.command({ mode: 'manual' }); $('#ctlMode').value = 'manual'; sim.manual = { fan: sim.a.ledG, pump: 0, heater: sim.a.heater, ledArray: sim.a.ledArray }; }
  const k = b.dataset.man; sim.manual[k] = sim.manual[k] ? 0 : 1;
});
const SL = [
  { k: 't', label: 'Nhiệt độ (temperature)', min: 0, max: 50, step: 0.1, unit: ' °C' },
  { k: 'h', label: 'Độ ẩm không khí (humidity)', min: 15, max: 99, step: 1, unit: ' %' },
  { k: 'soil', label: 'Độ ẩm đất (soil moisture)', min: 0, max: 100, step: 1, unit: ' %' },
  { k: 'light', label: 'Ánh sáng (light)', min: 0, max: 100, step: 1, unit: ' %' },
  { k: 'tank', label: 'Mực nước bình (tank level)', min: 0, max: 100, step: 1, unit: ' %' },
];
$('#sliders').innerHTML = SL.map((s) => `<div class="sl"><div class="row"><span>${s.label}</span><span><output id="o_${s.k}"></output>${s.k !== 'tank' ? ` <label class="chk" style="display:inline-flex" title="Giữ cố định (hold)"><input type="checkbox" id="hold_${s.k}"> giữ</label>` : ''}</span></div><input type="range" id="s_${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"></div>`).join('');
for (const s of SL) {
  const el = $('#s_' + s.k);
  el.addEventListener('input', () => { sim.set(s.k, +el.value); el.dataset.drag = '1'; markScen(); });
  el.addEventListener('change', () => { delete el.dataset.drag; });
  const h = $('#hold_' + s.k); if (h) h.onchange = () => { sim.hold[s.k] = h.checked; };
}
const ageEl = $('#age');
ageEl.addEventListener('input', () => { sim.plantDays = +ageEl.value; ageEl.dataset.drag = '1'; });
ageEl.addEventListener('change', () => { delete ageEl.dataset.drag; });

let growStop = null;
const SCEN = {
  hot: () => { sim.weather = 'hot'; sim.time = sim.day * 86400 + 10.5 * 3600; sim.s.t = 29.2; sim.s.soil = 60; sim.s.h = 55; setSpeed(600); },
  cold: () => { sim.weather = 'cold'; sim.time = sim.day * 86400 + 21 * 3600; sim.s.t = 18.9; sim.s.soil = 58; setSpeed(600); },
  dry: () => { sim.weather = 'sunny'; sim.time = sim.day * 86400 + 9 * 3600; sim.s.soil = 20; sim.s.t = 26; if (sim.s.tank < 40) sim.s.tank = 90; sim.stress.dry = 0.85; setSpeed(10); },
  grow: () => { sim.weather = 'sunny'; sim.plantDays = 0; sim.s.tank = 100; sim.s.soil = 55; sim.stress = { cold: 0, hot: 0, dry: 0 }; sim.time = sim.day * 86400 + 6 * 3600; growStop = sim.time + 30 * 86400; sim.autoRefill = true; setSpeed(86400); },
};
function setSpeed(v) { speed = v; speedEl.value = String(v); }
function markScen(k = null) { $$('[data-scen]').forEach((b) => b.classList.toggle('on', b.dataset.scen === k)); $('#weather').value = sim.weather; }
$$('[data-scen]').forEach((b) => b.onclick = () => {
  if (sim.mode !== 'auto') { sim.command({ mode: 'auto' }); $('#ctlMode').value = 'auto'; }
  sim.lock = false; paused = false; $('#pause').innerHTML = '❚❚ Tạm dừng <i>(pause)</i>';
  SCEN[b.dataset.scen](); markScen(b.dataset.scen); sim.log('I', 'Kịch bản: ' + b.textContent.trim());
});

function stepSim(dtReal) {
  if (paused) return 0;
  let simDt = dtReal * speed;
  if (growStop && sim.time + simDt >= growStop) { simDt = Math.max(0, growStop - sim.time); growStop = null; sim.autoRefill = false; setSpeed(600); sim.log('I', 'Kết thúc time-lapse 30 ngày'); }
  const n = Math.min(3000, Math.ceil(simDt / (simDt > 2000 ? 15 : 5)));
  const h = simDt / Math.max(1, n);
  let pumpOn = false;
  for (let i = 0; i < n; i++) { sim.step(h); if (sim.a.pump === 'CHAY') pumpOn = true; }
  if (pumpOn) pumpHold = 0.6;
  return simDt;
}
let pumpHold = 0;

// ===================== Trạng thái hiển thị (dùng chung Tính năng + Bản sao số) =====================
// st: { t, h, soil, light, tank, fan, pump, heater, ledArray, ledR, ledG, buzzer, hour, sun, rain, days, health }
const vis = { fanSpd: [0, 0], blink: 0 };
function applyState(st, dt, time) {
  if (!cad) return;
  // quạt
  const tgt = st.fan === 'high' ? 28 : st.fan === 'low' ? 9 : 0;
  X.fans?.forEach((f, i) => { f.speed = lerp(f.speed, tgt, Math.min(1, dt * 1.5)); f.pivot.rotation.z += f.speed * dt * (i ? -1 : 1); });
  // bơm + dòng chảy
  const pumpVis = st.pump === 'CHAY' || pumpHold > 0;
  flowUniforms.uOn.value = lerp(flowUniforms.uOn.value, pumpVis ? 1 : 0, Math.min(1, dt * 6));
  flowUniforms.uTime.value = time;
  if (X.flow) X.flow.tube.visible = flowUniforms.uOn.value > 0.01;
  X.drops?.forEach((d) => {
    const ph = (time * 1.4 + d.ph) % 1; d.m.visible = flowUniforms.uOn.value > 0.5;
    d.m.position.lerpVectors(d.a, d.e, ph); d.m.position.y += Math.sin(ph * Math.PI) * 0.018;
  });
  const pumpPart = part('7.0_may_bom')[0];
  if (pumpPart && pumpPart !== picked) for (const m of pumpPart.meshes) if (m.material.emissive) m.material.emissive.setRGB(st.pump === 'LOI' ? 0.5 * (Math.sin(time * 8) > 0) : 0, 0, pumpVis ? 0.12 : 0);
  // bình nước
  if (X.water && st.tank != null) X.water.mesh.scale.y = Math.max(0.001, X.water.h * st.tank / 100);
  // sưởi
  if (X.heater) {
    const hv = X.heater.v = lerp(X.heater.v, st.heater ? 1 : 0, Math.min(1, dt * 1.2));
    X.heater.light.intensity = hv * 0.25;
    X.heater.glow.material.opacity = hv * (0.75 + 0.1 * Math.sin(time * 5));
    X.heater.mats.forEach((m) => { m.emissive.setRGB(0.9 * hv, 0.22 * hv, 0.05 * hv); });
  }
  // đèn LED trồng cây (ledArray 0 tắt, 1 bật, 2 nháy chu kỳ 1 s)
  if (X.led) {
    const on = st.ledArray === 1 || (st.ledArray === 2 && Math.floor(time * 2) % 2 === 0);
    const lv = X.led.v = lerp(X.led.v, on ? 1 : 0, Math.min(1, dt * 10));
    X.led.stripM.opacity = 0.15 + 0.85 * lv; X.led.stripM.color.setRGB(1, lerp(0.75, 0.48, lv), lerp(0.9, 0.88, lv));
    X.led.spot.intensity = lv * 4;
  }
  // đèn báo + buzzer
  if (X.ledR) { X.ledR.material.emissiveIntensity = st.ledR ? 2.5 * (0.6 + 0.4 * Math.sin(time * 6)) : 0.03; X.redLight.intensity = st.ledR ? 0.02 : 0; }
  if (X.ledG) X.ledG.material.emissiveIntensity = st.ledG ? 2.2 : 0.03;
  if (X.buzz) { const ph = (time * 2) % 1; X.buzz.ring.material.opacity = st.buzzer ? (1 - ph) : 0; X.buzz.ring.scale.setScalar(1 + ph * 1.8); }
  // đất + cây
  if (st.soil != null) for (const pot of X.pots) pot.soil.material.color.setRGB(lerp(0.55, 0.2, st.soil / 100), lerp(0.42, 0.13, st.soil / 100), lerp(0.28, 0.08, st.soil / 100));
  const key = st.days.toFixed(2) + '|' + st.health.yellow.toFixed(2) + '|' + st.health.droop.toFixed(2);
  if (key !== vis.plantKey) { vis.plantKey = key; X.pots.forEach((pot, i) => pot.tom.update(st.days - i * 1.2, st.health)); }
  // ánh sáng ngày / đêm
  const s = st.sun;
  hemi.intensity = 0.1 + 1.0 * s; sun.intensity = 0.05 + 2.5 * s; fill.intensity = 0.08 + 0.45 * s;
  scene.environmentIntensity = 0.12 + 0.68 * s;
  const ang = (st.hour - 6) / 12 * Math.PI;
  sun.position.set(Math.cos(ang) * 1.2, Math.max(0.15, Math.sin(ang)) * 1.2, 0.6);
  sun.color.setRGB(1, lerp(0.75, 0.95, s), lerp(0.6, 0.88, s));
  const bgKey = Math.round(s * 40) + (st.rain ? 'r' : '');
  if (bgKey !== vis.bgKey) { vis.bgKey = bgKey; const a = `rgb(${Math.round(lerp(14, 44, s))},${Math.round(lerp(22, 66, s))},${Math.round(lerp(30, 58, s))})`; view.style.background = `radial-gradient(ellipse at 50% 30%, ${a}, #0a100d 78%)`; }
  // mưa
  if (X.rain) {
    X.rain.visible = !!st.rain;
    if (st.rain) { const p = X.rain.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 1.6; if (y < 0) y += 0.9; p.setY(i, y); } p.needsUpdate = true; }
  }
  // OLED
  if (X.oled) {
    const txt = `${st.t == null ? '--' : st.t.toFixed(1)}|${st.h ?? '--'}|${st.soil ?? '--'}|${st.fan}|${st.pump}|${st.heater}`;
    if (txt !== X.oled.last && (time - (X.oled.at || 0) > 0.4)) {
      X.oled.last = txt; X.oled.at = time;
      const g = X.oled.cv.getContext('2d'); g.fillStyle = '#02060a'; g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#7fe7ff'; g.font = 'bold 22px monospace'; g.fillText('BCSE GREENHOUSE', 8, 26);
      g.fillStyle = '#e8fbff'; g.font = 'bold 26px monospace';
      g.fillText(`T ${st.t == null ? '--.-' : st.t.toFixed(1)}C H ${st.h == null ? '--' : Math.round(st.h)}%`, 8, 62);
      g.font = '20px monospace'; g.fillText(`Dat ${st.soil == null ? '--' : Math.round(st.soil)}%  Den ${st.ledArray ? 'ON' : 'OFF'}`, 8, 92);
      g.fillText(`Quat ${st.fan === 'off' ? 'OFF' : st.fan.toUpperCase()} Bom ${st.pump}`, 8, 118);
      X.oled.tex.needsUpdate = true;
    }
  }
}

// ---------- nhãn nổi trên mô hình ----------
const TAGS = {};
function tag(id, anchorFn) { const el = document.createElement('div'); el.className = 'tag'; $('#tags').appendChild(el); TAGS[id] = { el, anchorFn }; }
const tmpV = new THREE.Vector3();
function updateTags(st) {
  if (!cad || $('#tags').hidden) return;
  if (!TAGS.dht) {
    const ctr = (k, dy = 0) => () => { const p = part(k)[0]; return p ? p.box.getCenter(new THREE.Vector3()).setY(p.box.max.y + dy) : null; };
    tag('dht', ctr('DHT11', 0.012)); tag('fan', ctr('10_Quat_thong_gio', 0.008)); tag('heater', ctr('29_Cum_quat_heater', 0.004));
    tag('pump', ctr('7.0_may_bom', -0.1)); tag('tank', ctr('13_Binh_nuoc', 0.01)); tag('led', ctr('thanh led', 0.03)); tag('soil', () => X.pots[0].center.clone().add(new THREE.Vector3(0.0, -0.02, 0.05)));
  }
  const set = (id, html, cls = '') => { const t = TAGS[id]; t.el.innerHTML = html; t.el.className = 'tag ' + cls; };
  set('dht', `🌡 ${st.t == null ? '--' : st.t.toFixed(1)} °C · ${st.h == null ? '--' : Math.round(st.h)} %RH`, st.ledR ? 'err' : '');
  set('fan', `Quạt: ${st.fan === 'high' ? 'BẬT' : st.fan === 'low' ? 'CHẬM' : 'TẮT'}`, st.fan !== 'off' ? 'on' : '');
  set('heater', `Sưởi: ${st.heater ? 'BẬT' : 'TẮT'}`, st.heater ? 'heat' : '');
  set('pump', `Bơm: ${st.pump === 'CHAY' ? 'CHẠY' : st.pump === 'LOI' ? 'LỖI' : 'DỪNG'}`, st.pump === 'CHAY' ? 'on' : st.pump === 'LOI' ? 'err' : '');
  set('tank', `Bình ${st.tank == null ? '--' : Math.round(st.tank)} %`, st.tank != null && st.tank < PROPOSED.tankLow ? 'err' : '');
  set('led', `Đèn LED: ${['TẮT', 'BẬT', 'NHÁY'][st.ledArray] || '--'}`, st.ledArray ? 'on' : '');
  set('soil', `Đất ${st.soil == null ? '--' : Math.round(st.soil)} %`, st.soil != null && st.soil < PROPOSED.soilLow ? 'err' : '');
  const r = view.getBoundingClientRect();
  for (const t of Object.values(TAGS)) {
    const a = t.anchorFn(); if (!a) continue;
    tmpV.copy(a).applyMatrix4(cad.matrixWorld).project(camera);
    const ok = tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1;
    t.el.style.display = ok ? '' : 'none';
    if (ok) { t.el.style.left = ((tmpV.x + 1) / 2 * r.width) + 'px'; t.el.style.top = ((1 - tmpV.y) / 2 * r.height) + 'px'; }
  }
}

// ---------- bảng trạng thái ----------
function statusHtml(st, extra = '') {
  const it = (lab, val, cls = '') => `<div class="it ${cls}"><span>${lab}</span><b>${val}</b></div>`;
  const n = (v, d = 0, u = '') => v == null || Number.isNaN(v) ? '—' : v.toFixed(d) + u;
  return it('Nhiệt độ (temp)', n(st.t, 1, ' °C'), st.t >= PROPOSED.alarmHot || st.t <= PROPOSED.alarmCold ? 'alarm' : st.t >= RULE.onAt ? 'hot' : '')
    + it('Độ ẩm KK (humidity)', n(st.h, 0, ' %'))
    + it('Ẩm đất (soil)', n(st.soil, 0, ' %'), st.soil != null && st.soil < PROPOSED.soilLow ? 'hot' : '')
    + it('Ánh sáng (light)', n(st.light, 0, ' %'))
    + it('Quạt (fan) · LED xanh', st.fan === 'high' ? 'BẬT' : st.fan === 'low' ? 'CHẬM (đối lưu)' : 'TẮT', st.fan !== 'off' ? 'on' : '')
    + it('Máy bơm (pump)', st.pump === 'CHAY' ? 'CHẠY' : st.pump === 'LOI' ? 'LỖI' : 'DỪNG', st.pump === 'CHAY' ? 'on' : st.pump === 'LOI' ? 'alarm' : '')
    + it('Sưởi (heater)*', st.heater ? 'BẬT' : 'TẮT', st.heater ? 'hot' : '')
    + it('Đèn LED (grow light)', ['TẮT', 'BẬT', 'NHÁY'][st.ledArray] || '—', st.ledArray ? 'on' : '')
    + it('Bình nước (tank)', n(st.tank, 0, ' %'), st.tank != null && st.tank < PROPOSED.tankLow ? 'alarm' : '')
    + it('Cảnh báo (alarm)', st.ledR ? 'LED đỏ + buzzer' : 'Bình thường', st.ledR ? 'alarm' : '')
    + extra;
}
function logHtml(list) { return list.slice(0, 40).map((e) => `<li class="${e.lv}"><b>${e.when}</b>${e.msg}</li>`).join(''); }

function simState() {
  const o = sim.outdoor();
  return { t: sim.s.t, h: sim.s.h, soil: sim.s.soil, light: sim.s.light, tank: sim.s.tank, fan: sim.a.fan, pump: sim.a.pump, heater: sim.a.heater,
    ledArray: sim.a.ledArray, ledR: sim.a.ledR, ledG: sim.a.ledG, buzzer: sim.a.buzzer, hour: sim.hour, sun: o.sun, rain: o.rain, days: sim.plantDays, health: sim.health };
}

// ===================== Bản sao số =====================
let source = null, twinState = null, lastTele = 0, heaterTopic = null, twinLog = [], acks = new Map();
const srcEl = $('#src');
srcEl.onchange = () => { $('#mqttForm').hidden = srcEl.value !== 'mqtt'; $$('[data-simonly]').forEach((b) => b.hidden = srcEl.value !== 'sim'); if (srcEl.value === 'sim') startTwin(true); else { stopSource(); setConn('bad', 'Chưa kết nối (not connected)'); } };
function setConn(cls, txt) { $('#connDot').className = 'dot ' + cls; $('#connTxt').textContent = txt; }
function stopSource() { source?.stop(); source = null; }
const handlers = {
  status: (s) => setConn(s === 'online' ? 'ok' : s === 'broker' ? 'wait' : s === 'connecting' ? 'wait' : 'bad',
    { online: 'Thiết bị online', broker: 'Đã nối broker, chờ thiết bị…', connecting: 'Đang kết nối…', offline: 'Thiết bị offline (LWT)', closed: 'Mất kết nối broker' }[s] || s),
  telemetry: (j) => {
    if (j.replay) return;            // bản ghi gửi bù chỉ gồm số đo cũ
    lastTele = performance.now();
    $('#teleJson').textContent = JSON.stringify(j, null, 1);
    const prev = twinState || {};
    const heater = j.heater ?? heaterTopic ?? 0;
    twinState = {
      t: typeof j.t === 'number' ? j.t : null, h: typeof j.h === 'number' ? j.h : null,
      soil: j.soil ?? null, light: j.light ?? null, tank: j.tank ?? null,
      fan: j.fanSpeed || (j.ledG ? 'high' : heater ? 'low' : 'off'), pump: j.pump?.st || 'DUNG', heater: +heater,
      ledArray: j.ledArray ?? 0, ledR: j.ledR ?? 0, ledG: j.ledG ?? 0, buzzer: j.song >= 0, lock: j.lock, valid: j.valid !== false, prev,
    };
  },
  event: (e) => { twinLog.unshift({ lv: e.lv || 'I', msg: e.msg || JSON.stringify(e), when: new Date().toLocaleTimeString('vi-VN') }); twinLog = twinLog.slice(0, 60); },
  ack: (a) => { acks.set(a.cmd_id, a); renderAcks(); },
  heater: (v) => { heaterTopic = v; if (twinState) { twinState.heater = v; if (!twinState.ledG) twinState.fan = v ? 'low' : 'off'; } },
  error: (m) => setConn('bad', 'Lỗi: ' + m),
};
function startTwin(force = false) {
  if (srcEl.value !== 'sim') return;
  if (source && !force) return;
  stopSource(); twinState = null;
  source = new SimSource(sim); source.start(handlers);
}
$('#mqttForm').onsubmit = async (e) => {
  e.preventDefault();
  const url = $('#mUrl').value.trim(), prefix = $('#mPrefix').value.trim() || 'vju/nhakinh/esp32-01';
  if (!/^wss?:\/\//.test(url)) { setConn('bad', 'URL phải bắt đầu bằng ws:// hoặc wss://'); return; }
  stopSource(); twinState = null; $('#teleJson').textContent = '—';
  const s = new MqttSource({ url, prefix, username: $('#mUser').value.trim(), password: $('#mPass').value });
  $('#mPass').value = '';
  source = s; $('#cmdTopic').textContent = prefix + '/cmd';
  try { await s.start(handlers); } catch (err) { setConn('bad', 'Không nạp được MQTT.js: ' + err.message); }
};
$('#mDisconnect').onclick = () => { stopSource(); setConn('bad', 'Đã ngắt (disconnected)'); };
$$('[data-cmd]').forEach((b) => b.onclick = () => {
  if (!source) { setConn('bad', 'Chưa có nguồn dữ liệu'); return; }
  if (b.dataset.simonly && source.kind !== 'sim') return;
  const cmd = JSON.parse(b.dataset.cmd);
  const id = source.send(cmd);
  if (!id) { setConn('bad', 'Chưa nối broker, không gửi được'); return; }
  acks.set(id, { cmd_id: id, status: 'đã gửi…', cmd: JSON.stringify(cmd) }); renderAcks();
});
function renderAcks() {
  $('#ackList').innerHTML = [...acks.values()].slice(-6).reverse().map((a) => `<li class="${a.status === 'rejected' ? 'E' : ''}"><b>${a.cmd_id.slice(-6)}</b>${a.cmd || ''} → ${a.status}${a.reason ? ' (' + a.reason + ')' : ''}</li>`).join('');
}
$('#cmdTopic').textContent = 'vju/nhakinh/esp32-01/cmd';

// ===================== Camera giám sát (PiP) =====================
const pip = $('#pip');
pip.onclick = () => pip.classList.toggle('full');
const boxCache = { at: -1, boxes: [] };
function updatePip(time, st) {
  if (pip.hidden || !X.mon) return;
  const r = pip.getBoundingClientRect(), vr = view.getBoundingClientRect();
  X.mon.cam.aspect = r.width / r.height; X.mon.cam.updateProjectionMatrix();
  X.mon.recLed.visible = Math.floor(time * 1.6) % 2 === 0;
  $('#pipTs').textContent = mode === 'twin' && source?.kind === 'mqtt' ? new Date().toLocaleString('vi-VN') : `Ngày ${sim.day + 1} ${fmtH(sim.hour)}`;
  if (time - boxCache.at > 0.2) {
    boxCache.at = time;
    const html = [];
    X.pots.forEach((pot, i) => {
      if (!pot.tom.visible) return;
      const b = new THREE.Box3(), bb = new THREE.Box3();
      pot.tom.updateMatrixWorld(true);
      pot.tom.traverseVisible((m) => { if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); b.union(bb); } });
      if (b.isEmpty()) return;
      let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
      for (let k = 0; k < 8; k++) {
        tmpV.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(X.mon.cam);
        x0 = Math.min(x0, tmpV.x); x1 = Math.max(x1, tmpV.x); y0 = Math.min(y0, tmpV.y); y1 = Math.max(y1, tmpV.y);
      }
      x0 = clamp(x0, -1, 1); x1 = clamp(x1, -1, 1); y0 = clamp(y0, -1, 1); y1 = clamp(y1, -1, 1);
      if (x1 - x0 < 0.02) return;
      const health = st.health.leaf;
      const conf = (0.86 + 0.1 * Math.min(1, st.days / 20) - (i * 0.03)).toFixed(2);
      const top = (1 - y1) / 2 * 100;
      html.push(`<span class="det ${health < 70 ? 'warn' : ''} ${top < 12 ? 'in' : ''}" style="left:${(x0 + 1) / 2 * 100}%;top:${top}%;width:${(x1 - x0) / 2 * 100}%;height:${(y1 - y0) / 2 * 100}%"><b>tomato #${i + 1} ${conf}</b></span>`);
    });
    $('#pipBoxes').innerHTML = html.join('');
    const T = X.pots.reduce((a, p) => ({ ripe: a.ripe + p.tom.ripe, fr: a.fr + p.tom.fruits, fl: a.fl + p.tom.flowers }), { ripe: 0, fr: 0, fl: 0 });
    $('#pipStats').innerHTML = `Quả chín ${T.ripe} · quả xanh ${T.fr - T.ripe} · hoa ${T.fl} · lá khỏe ${st.health.leaf}%`;
  }
  return { x: r.left - vr.left, y: vr.bottom - r.bottom, w: r.width, h: r.height, full: pip.classList.contains('full') };
}

// ===================== Vòng lặp =====================
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fps = 0, uiAt = 0, chartAt = 0, simT = 0;
function frame() {
  const dt = Math.min(0.1, clock.getDelta()), time = clock.elapsedTime;
  fpsAcc += dt; fpsN++; if (fpsAcc >= 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if (camTween && camTween.t < 1) { camTween.t = Math.min(1, camTween.t + dt / 0.7); camera.position.lerpVectors(camTween.from, camTween.to, ease(camTween.t)); }
  controls.update();
  pumpHold = Math.max(0, pumpHold - dt);
  if (cad) {
    updateAssembly(dt);
    let st = null;
    if (mode === 'features') {
      stepSim(dt); st = simState();
    } else if (mode === 'twin') {
      if (source?.kind === 'sim') { const sd = stepSim(dt * (10 / speed)); source.tick(sd); }
      const now = new Date(), hr = source?.kind === 'sim' ? sim.hour : now.getHours() + now.getMinutes() / 60;
      const o = source?.kind === 'sim' ? sim.outdoor() : { sun: Math.max(0.15, Math.sin(Math.PI * (hr - 6) / 12)), rain: false };
      const base = twinState || { t: null, h: null, soil: null, light: null, tank: null, fan: 'off', pump: 'DUNG', heater: 0, ledArray: 0, ledR: 0, ledG: 0, buzzer: 0 };
      st = { ...base, hour: hr, sun: o.sun, rain: o.rain, days: sim.plantDays, health: source?.kind === 'sim' ? sim.health : { yellow: 0, droop: base.soil != null && base.soil < 25 ? 0.6 : 0, leaf: 100 } };
      if (st.pump === 'CHAY') pumpHold = 0.3;
    } else {
      st = { t: 26, h: 65, soil: 55, light: 80, tank: 80, fan: 'off', pump: 'DUNG', heater: 0, ledArray: 0, ledR: 0, ledG: 0, buzzer: 0, hour: 11, sun: 0.85, rain: false, days: sim.plantDays, health: { yellow: 0, droop: 0, leaf: 100 } };
    }
    applyState(st, dt, time);
    updateTags(st);
    if (time - chartAt > 0.25 && mode === 'features' && !paused) { chartAt = time; chart.push({ t: st.t, h: st.h, soil: st.soil, light: st.light, fan: st.fan !== 'off', pump: st.pump === 'CHAY' || pumpHold > 0, heater: st.heater, led: st.ledArray }); }
    if (time - uiAt > 0.25) { uiAt = time; updateUi(st); }
    const pr = updatePip(time, st);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, view.clientWidth, view.clientHeight);
    if (pr?.full) { X.mon.cam.aspect = view.clientWidth / view.clientHeight; X.mon.cam.updateProjectionMatrix(); renderer.render(scene, X.mon.cam); }
    else {
      renderer.render(scene, camera);
      if (pr) {
        renderer.setScissorTest(true); renderer.setScissor(pr.x, pr.y, pr.w, pr.h); renderer.setViewport(pr.x, pr.y, pr.w, pr.h);
        renderer.render(scene, X.mon.cam); renderer.setScissorTest(false); renderer.setViewport(0, 0, view.clientWidth, view.clientHeight);
      }
    }
  } else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function updateUi(st) {
  $('#hudTime').textContent = fmtH(st.hour);
  $('#hudDay').textContent = mode === 'twin' && source?.kind === 'mqtt' ? 'Giờ thực (real time)' : `Ngày ${sim.day + 1} · tuổi cây ${sim.plantDays.toFixed(1)} ngày`;
  $('#hudWx').textContent = mode === 'twin' && source?.kind === 'mqtt' ? 'MQTT' : WEATHER[sim.weather].vi + (speed > 1 && mode === 'features' ? ` · ×${speed}` : '');
  if (mode === 'features') {
    $('#statusFeat').innerHTML = statusHtml(st);
    chart.draw();
    for (const s of SL) { const el = $('#s_' + s.k); if (!el.dataset.drag) el.value = sim.s[s.k]; $('#o_' + s.k).textContent = (+sim.s[s.k]).toFixed(s.step < 1 ? 1 : 0) + s.unit; }
    if (!$('#hour').matches(':active')) $('#hour').value = sim.hour.toFixed(2);
    $('#hourOut').textContent = fmtH(sim.hour);
    if (!ageEl.dataset.drag) ageEl.value = sim.plantDays.toFixed(1);
    $('#ageOut').textContent = sim.plantDays.toFixed(1) + ' ngày';
    const t = X.pots?.[0]?.tom;
    if (t) $('#plantTxt').innerHTML = `Giai đoạn: <b>${t.stage}</b> · tốc độ phát triển ×${(sim.growthRate || 0).toFixed(2)}<br>Lá khỏe ${st.health.leaf}% · ${st.health.droop > 0.3 ? 'lá rũ do thiếu nước' : st.health.yellow > 0.3 ? 'lá vàng do nhiệt độ' : 'cây khỏe'}`;
    $('#manualCard').classList.toggle('disabled', sim.mode !== 'manual');
    $$('[data-man]').forEach((b) => b.classList.toggle('on', !!sim.manual[b.dataset.man] && sim.mode === 'manual'));
    $('#logFeat').innerHTML = logHtml(sim.events.map((e) => ({ ...e, when: `N${Math.floor(e.at / 86400) + 1} ${fmtH(e.at / 3600)}` })));
  } else if (mode === 'twin') {
    const stale = source && lastTele && performance.now() - lastTele > 15000 && source.kind === 'mqtt';
    $('#statusTwin').innerHTML = statusHtml(st, `<div class="it ${stale ? 'alarm' : ''}"><span>Dữ liệu (data)</span><b>${!twinState ? 'chưa có' : stale ? 'cũ > 15 s' : 'mới'}</b></div><div class="it ${st.lock ? 'alarm' : ''}"><span>Khóa an toàn (lock)</span><b>${st.lock ? 'BẬT' : 'TẮT'}</b></div>`);
    const logs = source?.kind === 'sim' ? sim.events.map((e) => ({ ...e, when: fmtH(e.at / 3600) })) : twinLog;
    $('#logTwin').innerHTML = logHtml(logs);
  }
}
requestAnimationFrame(frame);

// ===================== API cho kiểm thử / chụp ảnh tự động =====================
window.GH = {
  ready, sim, get fps() { return fps; }, get mode() { return mode; },
  setMode: (m) => { mode = m; applyMode(); }, setExplode, setStep, setCam, scenario: (k) => document.querySelector(`[data-scen="${k}"]`).click(),
  setSpeed, orbit: (deg, dist = 1) => { const a = deg * Math.PI / 180, k = Math.max(1, 1.25 / camera.aspect) * dist; camera.position.set(Math.sin(a) * 0.95 * k, 0.4 * k, Math.cos(a) * 0.95 * k); controls.target.copy(TARGET); controls.update(); camTween = null; },
  setDays: (d) => { GH.sim.plantDays = d; }, pause: (v) => { paused = v; }, holdStep: (u) => { holdU = u; }, pipFull: (on) => pip.classList.toggle('full', on), select: (name) => { const p = parts.find((q) => q.info.key === name); select(p); },
};
