// Procedural 3D model of an oil-immersed three-phase power transformer with an explode slider,
// X-ray mode and click-to-select parts. Schematic proportions, not to scale.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { content } from '../content';

type PartId = 'tank' | 'core' | 'lv-winding' | 'hv-winding' | 'oil' | 'hv-bushings' | 'lv-bushings' | 'conservator' | 'buchholz' | 'breather' | 'tap-changer' | 'radiators' | 'fans';

const EXPLODE: Record<PartId, [number, number, number]> = {
  tank: [0, -0.4, -3.6],
  oil: [0, -0.4, -6.4],
  core: [0, 0, 0],
  'lv-winding': [0, 0, 1.7],
  'hv-winding': [0, 0, 3.3],
  'hv-bushings': [0, 1.7, 0],
  'lv-bushings': [0, 1.6, 1.2],
  conservator: [0, 2.4, -1.8],
  buchholz: [0, 1.5, -1.2],
  breather: [1.6, 1.6, -1.4],
  'tap-changer': [2.6, 0.4, 0],
  radiators: [1.8, 0, 0],
  fans: [2.4, -0.8, 0],
};

export function createTransformer3D(host: HTMLElement, onSelect: (id: string | null) => void) {
  host.innerHTML = `
    <div class="t3d-canvas"></div>
    <div class="t3d-tools">
      <label>Explode <input type="range" min="0" max="1" step="0.01" value="0" id="explode"></label>
      <label class="switch"><input type="checkbox" id="xray"><span>X-ray</span></label>
      <button class="btn" id="reset">Reset view</button>
    </div>
    <div class="t3d-tip" hidden></div>`;
  const wrap = host.querySelector('.t3d-canvas') as HTMLElement;
  const tip = host.querySelector('.t3d-tip') as HTMLElement;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  wrap.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const HOME = new THREE.Vector3(13, 9, 15.5);
  camera.position.copy(HOME);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2.2, 0);
  controls.enableDamping = true;
  controls.maxDistance = 40;
  controls.minDistance = 4;

  scene.add(new THREE.HemisphereLight(0xdfe9f5, 0x1a2230, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(6, 10, 8);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9db8ff, 0.5);
  fill.position.set(-8, 4, -6);
  scene.add(fill);
  const grid = new THREE.GridHelper(30, 30, 0x2a3546, 0x1b2430);
  scene.add(grid);

  const groups = new Map<PartId, THREE.Group>();
  const mats = new Map<PartId, THREE.MeshStandardMaterial[]>();
  function part(id: PartId) {
    const g = new THREE.Group();
    g.userData.part = id;
    groups.set(id, g);
    mats.set(id, []);
    scene.add(g);
    return g;
  }
  function mat(id: PartId, color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...opts });
    m.userData.baseOpacity = opts.opacity ?? 1;
    m.userData.baseTransparent = !!opts.transparent;
    mats.get(id)!.push(m);
    return m;
  }
  function mesh(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.userData.part = g.userData.part;
    g.add(o);
    return o;
  }
  function tube(rIn: number, rOut: number, h: number) {
    const pts = [new THREE.Vector2(rIn, -h / 2), new THREE.Vector2(rOut, -h / 2), new THREE.Vector2(rOut, h / 2), new THREE.Vector2(rIn, h / 2), new THREE.Vector2(rIn, -h / 2)];
    return new THREE.LatheGeometry(pts, 48);
  }

  const TANK_W = 5.2, TANK_H = 3.4, TANK_D = 2.6, TANK_Y = TANK_H / 2;
  const LIMBS = [-1.55, 0, 1.55];

  // Tank (open-topped box shown as walls + lid so the inside is visible in X-ray)
  {
    const g = part('tank');
    const m = mat('tank', 0x6c7c8c, { metalness: 0.4, roughness: 0.5 });
    mesh(g, new THREE.BoxGeometry(TANK_W, TANK_H, TANK_D), m, 0, TANK_Y, 0);
    mesh(g, new THREE.BoxGeometry(TANK_W + 0.2, 0.12, TANK_D + 0.2), m, 0, TANK_H + 0.06, 0);
    mesh(g, new THREE.BoxGeometry(TANK_W + 0.3, 0.12, TANK_D + 0.3), m, 0, 0.06, 0);
  }
  // Oil volume
  {
    const g = part('oil');
    mesh(g, new THREE.BoxGeometry(TANK_W - 0.1, TANK_H - 0.25, TANK_D - 0.1), mat('oil', 0xe0a53a, { transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0, depthWrite: false }), 0, TANK_Y - 0.08, 0);
  }
  // Core: three limbs and two yokes
  {
    const g = part('core');
    const m = mat('core', 0x7d838d, { metalness: 0.6, roughness: 0.35 });
    for (const x of LIMBS) mesh(g, new THREE.BoxGeometry(0.46, 2.6, 0.46), m, x, TANK_Y, 0);
    mesh(g, new THREE.BoxGeometry(3.6, 0.42, 0.46), m, 0, TANK_Y + 1.5, 0);
    mesh(g, new THREE.BoxGeometry(3.6, 0.42, 0.46), m, 0, TANK_Y - 1.5, 0);
    // lamination lines
    const lm = mat('core', 0x5a606a, { metalness: 0.5 });
    for (let i = -2; i <= 2; i++) mesh(g, new THREE.BoxGeometry(3.62, 0.01, 0.47), lm, 0, TANK_Y + 1.5 + i * 0.07, 0);
  }
  // Windings: LV inner, HV outer, on each limb
  {
    const lv = part('lv-winding');
    const hv = part('hv-winding');
    const mL = mat('lv-winding', 0xb8692c, { metalness: 0.7, roughness: 0.35 });
    const mH = mat('hv-winding', 0xd99650, { metalness: 0.6, roughness: 0.4 });
    const mHs = mat('hv-winding', 0x8a5a2c, { metalness: 0.3 });
    for (const x of LIMBS) {
      mesh(lv, tube(0.34, 0.46, 2.3), mL, x, TANK_Y, 0);
      mesh(hv, tube(0.55, 0.72, 2.2), mH, x, TANK_Y, 0);
      for (let k = -4; k <= 4; k++) mesh(hv, tube(0.722, 0.73, 0.02), mHs, x, TANK_Y + k * 0.24, 0);
    }
  }
  // Bushings: porcelain with sheds
  function bushing(g: THREE.Group, x: number, z: number, h: number, r: number, m: THREE.Material, mCap: THREE.Material) {
    mesh(g, new THREE.CylinderGeometry(r * 0.55, r * 0.7, h, 20), m, x, TANK_H + h / 2, z);
    const n = Math.round(h / 0.16);
    for (let i = 1; i < n; i++) mesh(g, new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.035, 20), m, x, TANK_H + 0.1 + (i * (h - 0.2)) / n, z);
    mesh(g, new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.14, 16), mCap, x, TANK_H + h + 0.06, z);
    mesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), mCap, x, TANK_H + h + 0.3, z);
  }
  {
    const g = part('hv-bushings');
    const m = mat('hv-bushings', 0x8f4a2a, { roughness: 0.25, metalness: 0.05 });
    const cap = mat('hv-bushings', 0xb8c2cc, { metalness: 0.8 });
    for (const x of LIMBS) bushing(g, x, -0.15, 2.4, 0.2, m, cap);
  }
  {
    const g = part('lv-bushings');
    const m = mat('lv-bushings', 0x9c5a33, { roughness: 0.25, metalness: 0.05 });
    const cap = mat('lv-bushings', 0xb8c2cc, { metalness: 0.8 });
    for (const x of [...LIMBS, 2.2]) bushing(g, x * 0.9, 0.75, 0.95, 0.16, m, cap);
  }
  // Conservator above the tank, with support
  const CONS_Y = TANK_H + 1.7, CONS_Z = -1.0;
  {
    const g = part('conservator');
    const m = mat('conservator', 0x7a8896, { metalness: 0.4 });
    const c = mesh(g, new THREE.CylinderGeometry(0.42, 0.42, 3.0, 32), m, 0.6, CONS_Y, CONS_Z);
    c.rotation.z = Math.PI / 2;
    for (const x of [-0.5, 1.7]) mesh(g, new THREE.BoxGeometry(0.08, 1.3, 0.08), m, x, TANK_H + 0.75, CONS_Z);
  }
  // Buchholz relay in the pipe between tank and conservator
  {
    const g = part('buchholz');
    const pipe = mat('buchholz', 0x8d99a6, { metalness: 0.5 });
    const body = mat('buchholz', 0xd0d6dc, { metalness: 0.3 });
    const p1 = mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), pipe, -0.1, TANK_H + 0.3, CONS_Z);
    p1.rotation.z = 0;
    mesh(g, new THREE.BoxGeometry(0.34, 0.3, 0.3), body, -0.1, TANK_H + 0.75, CONS_Z);
    mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), pipe, -0.1, TANK_H + 1.15, CONS_Z);
  }
  // Breather hanging from the conservator
  {
    const g = part('breather');
    const pipe = mat('breather', 0x8d99a6, { metalness: 0.5 });
    const gel = mat('breather', 0xe39a35, { roughness: 0.6, transparent: true, opacity: 0.9 });
    mesh(g, new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), pipe, 2.25, CONS_Y - 1.3, CONS_Z - 0.25);
    mesh(g, new THREE.CylinderGeometry(0.12, 0.12, 0.45, 16), gel, 2.25, 1.6, CONS_Z - 0.25);
  }
  // On-load tap changer: diverter cylinder inside the tank + motor drive cabinet outside
  {
    const g = part('tap-changer');
    const m = mat('tap-changer', 0x4f7fbf, { metalness: 0.3 });
    const box = mat('tap-changer', 0x3a5f8f, { metalness: 0.2 });
    mesh(g, new THREE.CylinderGeometry(0.24, 0.24, 2.2, 24), m, 2.25, TANK_Y + 0.2, -0.6);
    mesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), m, 2.25, TANK_H + 0.3, -0.6);
    mesh(g, new THREE.BoxGeometry(0.45, 0.8, 0.35), box, 1.6, 1.1, TANK_D / 2 + 0.2);
  }
  // Radiator banks on both short sides, fans below them
  {
    const g = part('radiators');
    const m = mat('radiators', 0x758595, { metalness: 0.35 });
    const hdr = mat('radiators', 0x5f6e7c, { metalness: 0.4 });
    for (const side of [-1, 1]) {
      const x0 = side * (TANK_W / 2 + 0.25);
      for (let i = 0; i < 9; i++) mesh(g, new THREE.BoxGeometry(0.75, 2.4, 0.035), m, x0 + side * 0.35, TANK_Y + 0.1, -1.0 + i * 0.25);
      mesh(g, new THREE.BoxGeometry(0.9, 0.08, 2.3), hdr, x0 + side * 0.35, TANK_Y + 1.35, 0);
      mesh(g, new THREE.BoxGeometry(0.9, 0.08, 2.3), hdr, x0 + side * 0.35, TANK_Y - 1.15, 0);
    }
  }
  {
    const g = part('fans');
    const m = mat('fans', 0x334150, { metalness: 0.2 });
    const bl = mat('fans', 0xaab6c3, { metalness: 0.5 });
    for (const side of [-1, 1]) for (const z of [-0.55, 0.55]) {
      const x = side * (TANK_W / 2 + 0.6);
      mesh(g, new THREE.CylinderGeometry(0.42, 0.42, 0.16, 28), m, x, 0.35, z);
      const hub = mesh(g, new THREE.BoxGeometry(0.72, 0.03, 0.12), bl, x, 0.45, z);
      hub.rotation.y = Math.PI / 4;
      const hub2 = mesh(g, new THREE.BoxGeometry(0.72, 0.03, 0.12), bl, x, 0.45, z);
      hub2.rotation.y = -Math.PI / 4;
    }
  }

  // ------------------------------------------------------------------ state
  let explode = 0;
  let xray = false;
  let selected: PartId | null = null;

  function applyLook() {
    for (const [id, ms] of mats) {
      const isSel = selected === id;
      const dim = selected !== null && !isSel;
      for (const m of ms) {
        let op = m.userData.baseOpacity as number;
        let tr = m.userData.baseTransparent as boolean;
        if (xray && (id === 'tank' || id === 'oil')) { op = id === 'tank' ? 0.1 : 0.06; tr = true; }
        if (!xray && id === 'oil') op = 0; // oil only visible in X-ray or when selected
        if (isSel && id === 'oil') op = 0.45;
        if (isSel && id === 'tank') op = Math.max(op, 0.55);
        if (dim) op = Math.min(op, (id === 'tank' || id === 'oil') ? Math.min(op, 0.08) : 0.35);
        m.transparent = tr || op < 1;
        m.opacity = op;
        m.depthWrite = op > 0.5;
        m.emissive.setHex(isSel ? 0x6b5212 : 0x000000);
        m.emissiveIntensity = isSel ? 0.7 : 0;
        m.needsUpdate = true;
      }
      groups.get(id)!.visible = !(id === 'oil' && !xray && !isSel);
    }
  }
  function applyExplode() {
    const e = explode * explode * (3 - 2 * explode);
    for (const [id, g] of groups) {
      const [x, y, z] = EXPLODE[id];
      g.position.set(x * e, y * e, z * e);
    }
    controls.target.y = 2.2 + 0.8 * e;
  }
  applyExplode();
  applyLook();

  // ------------------------------------------------------------------ interaction
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  function pick(ev: PointerEvent): PartId | null {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects([...groups.values()].filter((g) => g.visible), true);
    for (const h of hits) {
      const id = h.object.userData.part as PartId;
      const m = (h.object as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m.opacity < 0.2) continue; // see-through parts do not block
      return id;
    }
    return null;
  }
  const nameOf = (id: string) => content.transformer.parts.find((p) => p.id === id)?.name ?? id;
  let down: { x: number; y: number } | null = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const id = pick(e);
    onSelect(id && id !== selected ? id : null);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const id = pick(e);
    renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    if (id) {
      tip.hidden = false;
      tip.textContent = nameOf(id);
      const r = host.getBoundingClientRect();
      tip.style.left = e.clientX - r.left + 14 + 'px';
      tip.style.top = e.clientY - r.top + 10 + 'px';
    } else tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.hidden = true; });

  (host.querySelector('#explode') as HTMLInputElement).addEventListener('input', (e) => { explode = +(e.target as HTMLInputElement).value; applyExplode(); });
  (host.querySelector('#xray') as HTMLInputElement).addEventListener('change', (e) => { xray = (e.target as HTMLInputElement).checked; applyLook(); });
  (host.querySelector('#reset') as HTMLButtonElement).addEventListener('click', () => { camera.position.copy(HOME); controls.target.set(0, 2.2, 0); applyExplode(); });

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  resize();

  let raf = 0;
  const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  loop();

  return {
    select(id: string | null) {
      selected = id && groups.has(id as PartId) ? (id as PartId) : null;
      applyLook();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
      for (const ms of mats.values()) ms.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
