import * as THREE from 'three';

/** Daytime reference-inspired Hong Kong street. Metres, Y up, camera travels +Z. */
type P = [number, number, number];
type Style = 'glass' | 'stone' | 'old' | 'residential';
function material(name: string, color: number, roughness = 0.8, metalness = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); m.name = `central-${name}`; return m;
}
const M = {
  cream: material('cream-render', 0xc5c1af), grey: material('grey-stone', 0x989f9e), ivory: material('white-stone', 0xd6d9d3),
  pink: material('old-rose-render', 0xa07b78), ochre: material('ochre-render', 0xaaa38b), dark: material('deep-recess', 0x252d30),
  glass: material('blue-curtain-glass', 0x40636f, 0.20, 0.58), glassLight: material('sky-reflecting-glass', 0x6d919d, 0.22, 0.48),
  glassDark: material('interior-glass', 0x243e47, 0.26, 0.36), warm: material('warm-interior', 0xbca27d, 0.52),
  metal: material('brushed-metal', 0x9ca8ab, 0.40, 0.72), darkMetal: material('dark-window-frame', 0x3f4e52, 0.52, 0.6),
  whiteFrame: material('painted-window-frame', 0xc8cec7, 0.56, 0.28), greenFrame: material('aged-green-frame', 0x566960, 0.65, 0.3),
  ac: material('ac-enamel', 0xb6b8aa, 0.65, 0.15), rust: material('weathered-brown-metal', 0x756655, 0.84, 0.16),
  red: material('sign-red', 0x9e2b32, 0.65), green: material('awning-green', 0x305a4b), navy: material('sign-navy', 0x254557),
  gold: material('brass-trim', 0xb39860, 0.42, 0.58), sign: material('sign-ivory', 0xe9e3cc, 0.6),
  bridgeGlass: new THREE.MeshStandardMaterial({ name: 'central-footbridge-glass', color: 0x719596, roughness: 0.22, metalness: 0.2, transparent: true, opacity: 0.64, depthWrite: false, side: THREE.DoubleSide }),
};
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const planeGeometry = new THREE.PlaneGeometry(1, 1);
const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 8);
const fanGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
function mesh(g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, p: P, scale: P, name = '') {
  const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.scale.set(...scale); o.name = name;
  o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
function box(g: THREE.Group, p: P, scale: P, mat: THREE.Material, name = '') { return mesh(g, boxGeometry, mat, p, scale, name); }
function rod(g: THREE.Group, a: P, b: P, radius: number, mat = M.metal) {
  const av = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(av);
  const o = mesh(g, cylinderGeometry, mat, [0, 0, 0], [radius, v.length(), radius]);
  o.position.copy(av).addScaledVector(v, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return o;
}
function bar(g: THREE.Group, a: P, b: P, width: number, depth: number, mat: THREE.Material) {
  const av = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(av);
  const o = box(g, [0, 0, 0], [width, depth, v.length()], mat);
  o.position.copy(av).addScaledVector(v, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.normalize()); return o;
}

const SHOP_SIGNS = [
  ['金華茶餐廳', 'KAM WAH CAFE', '#872a2a'], ['永隆藥房', 'WING LUNG PHARMACY', '#234e3d'],
  ['港城找換', 'HARBOUR EXCHANGE', '#803734'], ['中環商場', 'CENTRAL ARCADE', '#253f51'],
  ['德成海味', 'TAK SHING DRIED SEAFOOD', '#71493c'], ['城市書店', 'CITY BOOKSHOP', '#304e5e'],
  ['美都餅家', 'MEI TO BAKERY', '#94333c'], ['安記茶行', 'ON KEE TEA HOUSE', '#3d5441'],
  ['海港大廈', 'HARBOUR BUILDING', '#344752'], ['中環道', 'CENTRAL DISTRICT', '#2c485d'],
] as const;
const signMaterials = new Map<number, THREE.MeshStandardMaterial>();
function signMaterial(index: number, vertical = false) {
  const i = ((index % SHOP_SIGNS.length) + SHOP_SIGNS.length) % SHOP_SIGNS.length;
  const cacheKey = i + (vertical ? 100 : 0);
  const cached = signMaterials.get(cacheKey); if (cached) return cached;
  // Geometry remains usable in Node/export tools; browsers add real bilingual painted lettering.
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1024, 320) : undefined;
  if (!canvas) return M.sign;
  canvas.width = vertical ? 384 : 1024; canvas.height = vertical ? 1024 : 320;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return M.sign;
  const [zh, en, bg] = SHOP_SIGNS[i];
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#dcc792'; ctx.lineWidth = 8; ctx.strokeRect(17, 17, canvas.width - 34, canvas.height - 34);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f5ecd6';
  if (vertical) {
    ctx.font = 'bold 175px "Microsoft JhengHei", "Microsoft YaHei", sans-serif';
    [...zh].forEach((character, row) => ctx.fillText(character, 192, 105 + row * 810 / Math.max(1, zh.length - 1), 270));
  } else {
    ctx.font = 'bold 120px "Microsoft JhengHei", "Microsoft YaHei", sans-serif'; ctx.fillText(zh, 512, 131, 916);
    ctx.font = 'bold 40px Arial, sans-serif'; ctx.fillText(en, 512, 251, 912);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ name: `central-shop-sign-${i}${vertical ? '-vertical' : ''}`, map: texture, roughness: 0.68, metalness: 0.05, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.11 });
  signMaterials.set(cacheKey, mat); return mat;
}
function wallSign(g: THREE.Group, y: number, z: number, width: number, height: number, index: number, x = -0.18) {
  box(g, [x, y, z], [0.24, height, width], M.darkMetal, 'shop-sign-box');
  const face = mesh(g, planeGeometry, signMaterial(index, height > width * 2), [x - 0.125, y, z], [width - 0.07, height - 0.055, 1], 'bilingual-shop-sign'); face.rotation.y = -Math.PI / 2;
}
function projectingSign(g: THREE.Group, z: number, y: number, index: number, large = false) {
  const w = large ? 3.3 : 2.35, h = large ? 1.55 : 1.0, x = -w / 2 - 0.12;
  box(g, [x, y, z], [w, h, 0.20], M.darkMetal, 'projecting-hk-shop-sign');
  for (const side of [-1, 1]) {
    const face = mesh(g, planeGeometry, signMaterial(index), [x, y, z + side * 0.108], [w - 0.08, h - 0.07, 1]); if (side < 0) face.rotation.y = Math.PI;
  }
  for (const yy of [y - h * 0.36, y + h * 0.36]) rod(g, [0.04, yy, z], [-w, yy, z], 0.035, M.rust);
  rod(g, [0.04, y + h * 0.9, z], [-w * 0.88, y + h * 0.46, z], 0.023, M.rust);
}
function acUnit(g: THREE.Group, y: number, z: number, x = -0.08) {
  box(g, [x - 0.28, y, z], [0.51, 0.60, 0.84], M.ac, 'external-air-conditioner');
  box(g, [x - 0.546, y, z - 0.12], [0.025, 0.44, 0.43], M.dark);
  const fan = mesh(g, fanGeometry, M.darkMetal, [x - 0.562, y, z - 0.12], [0.17, 0.025, 0.17]); fan.rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) box(g, [x - 0.58, y - 0.14 + i * 0.095, z - 0.12], [0.016, 0.014, 0.39], M.ac);
  for (const zz of [z - 0.30, z + 0.30]) bar(g, [x, y - 0.55, zz], [x - 0.49, y - 0.31, zz], 0.035, 0.03, M.rust);
}
function oldWindow(g: THREE.Group, y: number, z: number, width: number, height: number, key: number, x = 0, white = false) {
  const frame = white ? M.whiteFrame : M.greenFrame;
  box(g, [x - 0.025, y, z], [0.10, height + 0.15, width + 0.18], M.dark, 'window-recess');
  box(g, [x - 0.087, y, z], [0.025, height, width], key % 13 === 0 ? M.warm : key % 4 === 0 ? M.glass : M.glassDark);
  for (const yy of [y - height / 2, y + height / 2]) box(g, [x - 0.125, yy, z], [0.105, 0.065, width + 0.10], frame);
  for (const zz of [z - width / 2, z, z + width / 2]) box(g, [x - 0.125, y, zz], [0.105, height, 0.058], frame);
  box(g, [x - 0.145, y + height * 0.20, z], [0.07, 0.039, width], frame);
  box(g, [x - 0.18, y - height / 2 - 0.09, z], [0.39, 0.12, width + 0.24], M.grey);
  if (key % 7 === 0) {
    for (let i = 0; i < 5; i++) box(g, [x - 0.36, y - 0.05, z - width * 0.42 + i * width * 0.21], [0.024, height - 0.14, 0.023], frame);
    for (const yy of [y - height * 0.37, y + height * 0.32]) box(g, [x - 0.36, yy, z], [0.035, 0.028, width], frame);
  }
}
function storefront(g: THREE.Group, z: number, width: number, key: number, modern: boolean) {
  const h = modern ? 5.0 : 3.3;
  // Solid shell starts behind the shop interior; display fronts have actual recess depth.
  box(g, [1.0, h / 2, z], [0.10, h, width], key % 3 === 0 ? M.warm : M.dark, 'recessed-shop-back-wall');
  box(g, [0.48, 0.16, z], [1.12, 0.22, width], M.grey);
  for (const zz of [z - width / 2, z + width / 2]) box(g, [0.44, h / 2, zz], [1.2, h, 0.15], modern ? M.ivory : M.cream);
  if (!modern && key % 4 === 0) {
    box(g, [-0.03, h / 2, z], [0.10, h - 0.2, width - 0.16], M.darkMetal, 'roller-shutter');
    for (let i = 0; i < 19; i++) box(g, [-0.09, 0.23 + i * (h - 0.35) / 19, z], [0.035, 0.025, width - 0.19], M.grey);
  } else {
    for (const zz of [z - width * 0.46, z, z + width * 0.46]) box(g, [-0.06, h / 2, zz], [0.13, h, 0.072], modern ? M.metal : M.greenFrame);
    for (const yy of [0.18, h - 0.10]) box(g, [-0.06, yy, z], [0.12, 0.09, width], M.metal);
    // Shelves and display silhouettes make the opening read as a shop, not a dark painted rectangle.
    for (let row = 0; row < 3; row++) {
      box(g, [0.72, 0.7 + row * 0.62, z], [0.42, 0.065, width - 0.5], M.ochre);
      for (let item = 0; item < 4; item++) box(g, [0.63, 0.86 + row * 0.62, z - width * 0.31 + item * width * 0.205], [0.24, 0.27 + (item % 2) * 0.10, width * 0.10], (row + item) % 3 === 0 ? M.red : M.sign);
    }
    box(g, [0.10, h - 0.45, z], [0.018, 0.36, width - 0.18], M.glassLight);
  }
  wallSign(g, h + 0.47, z, width + 0.14, modern ? 0.73 : 0.91, key);
  if (!modern && key % 3 !== 1) {
    const canopy = box(g, [-1.01, h + 0.22, z], [2.12, 0.12, width + 0.22], key % 2 ? M.red : M.green, 'fabric-shop-awning'); canopy.rotation.z = 0.12;
    box(g, [-2.05, h + 0.02, z], [0.08, 0.27, width + 0.22], key % 2 ? M.red : M.green);
    for (const zz of [z - width * 0.44, z + width * 0.44]) rod(g, [0, h - 0.6, zz], [-1.96, h + 0.12, zz], 0.022, M.darkMetal);
  }
}

function facade(g: THREE.Group, length: number, height: number, style: Style, key: number, groundShops = true, x = 0) {
  const modern = style === 'glass' || style === 'stone';
  const base = modern ? 7.2 : 4.7, floorHeight = modern ? 3.65 : 3.08;
  const floors = Math.floor((height - base) / floorHeight), bays = Math.max(3, Math.floor(length / (modern ? 3.15 : 2.85))), pitch = length / bays;
  if (style === 'glass') {
    for (let bay = 0; bay < bays; bay++) {
      const z = (bay + 0.5) * pitch;
      box(g, [x - 0.065, (height + base) / 2, z], [0.12, height - base, pitch - 0.055], bay % 3 === 0 ? M.glassLight : M.glass, 'continuous-curtain-glass');
      box(g, [x - 0.16, (height + base) / 2, Math.max(0.05, bay * pitch)], [0.23, height - base, 0.078], M.metal, 'curtain-wall-mullion');
      if (bay % 4 === 0) box(g, [x - 0.30, (height + base) / 2, bay * pitch + 0.12], [0.57, height - base, 0.075], M.ivory, 'deep-vertical-fin');
    }
    for (let floor = 0; floor <= floors; floor++) {
      const y = base + floor * floorHeight;
      box(g, [x - 0.14, y, length / 2], [0.18, 0.095, length], M.metal);
      box(g, [x - 0.10, y + 0.34, length / 2], [0.06, 0.48, length - 0.1], M.glassDark, 'glass-spandrel');
      if (floor % 4 === 1) for (let bay = 0; bay < bays; bay += 3) box(g, [x - 0.141, y + 2.0, (bay + 0.5) * pitch], [0.023, 2.3, pitch - 0.15], M.glassLight);
    }
  } else {
    for (let floor = 0; floor < floors; floor++) {
      const y = base + 1.5 + floor * floorHeight;
      if (style === 'stone') box(g, [x - 0.11, y - 1.29, length / 2], [0.25, 0.29, length], M.ivory);
      else if (floor % 3 === 0) box(g, [x - 0.10, y - 1.29, length / 2], [0.24, 0.11, length], M.grey);
      for (let bay = 0; bay < bays; bay++) {
        const z = (bay + 0.5) * pitch, wkey = key * 17 + floor * 7 + bay;
        oldWindow(g, y, z, pitch * (style === 'stone' ? 0.64 : 0.67), style === 'stone' ? 2.12 : 1.82, wkey, x, style !== 'old');
        if (style !== 'stone' && wkey % 3 === 0) acUnit(g, y - 1.10, z + 0.48, x);
        if (style === 'residential' && bay % 4 === 1 && floor % 2 === 0) {
          box(g, [x - 0.43, y - 1.08, z], [1.04, 0.14, pitch * 0.92], M.ivory, 'projecting-window-balcony');
          for (const yy of [y - 0.72, y - 0.24]) box(g, [x - 0.89, yy, z], [0.045, 0.045, pitch * 0.90], M.darkMetal);
          for (let rail = 0; rail < 6; rail++) box(g, [x - 0.89, y - 0.48, z - pitch * 0.41 + rail * pitch * 0.164], [0.034, 0.5, 0.028], M.darkMetal);
        }
      }
    }
    for (const z of [0.22, length - 0.22]) {
      rod(g, [x - 0.21, 0.25, z], [x - 0.21, height - 0.5, z], 0.051, style === 'old' ? M.rust : M.grey);
      for (let y = 2; y < height; y += 4.2) box(g, [x - 0.21, y, z], [0.15, 0.045, 0.16], M.darkMetal);
    }
  }
  if (groundShops) {
    const shops = Math.max(2, Math.floor(length / (modern ? 6.4 : 4.8))), spacing = length / shops;
    const shopsGroup = new THREE.Group(); shopsGroup.position.x = x; g.add(shopsGroup);
    for (let shop = 0; shop < shops; shop++) storefront(shopsGroup, (shop + 0.5) * spacing, spacing - 0.28, key + shop, modern);
    if (!modern) {
      projectingSign(shopsGroup, length * 0.30, 6.85, key, true);
      projectingSign(shopsGroup, length * 0.73, 9.15, key + 3);
      wallSign(shopsGroup, 13.0, length * 0.16, 1.08, 4.65, key + 1);
    } else {
      // Double-height podium glazing, canopy, and expressed stone portal columns.
      box(shopsGroup, [-0.38, 6.61, length / 2], [0.84, 0.28, length], M.darkMetal, 'podium-canopy');
      for (let i = 0; i <= shops; i++) box(shopsGroup, [-0.31, 3.34, 0.30 + i * (length - 0.60) / shops], [0.95, 6.68, 0.58], style === 'glass' ? M.ivory : M.grey);
    }
  }
}

// Deliberately composed blocks. Both cross streets remain empty through the full building depth.
const intervals = [[-130, 29], [-101, 30], [-71, 28], [-43, 29], [14, 25], [39, 27], [66, 25], [91, 25], [144, 28], [172, 28], [200, 25], [225, 25]] as const;
const leftStyles: Style[] = ['glass', 'stone', 'old', 'glass', 'glass', 'old', 'residential', 'stone', 'residential', 'old', 'glass', 'stone'];
const rightStyles: Style[] = ['stone', 'glass', 'glass', 'old', 'old', 'residential', 'glass', 'old', 'old', 'residential', 'stone', 'glass'];
const leftHeights = [105, 77, 42, 91, 112, 39, 65, 83, 70, 43, 102, 76];
const rightHeights = [84, 113, 94, 46, 49, 73, 106, 40, 46, 67, 82, 101];

function footbridge() {
  const g = new THREE.Group(); g.name = 'footbridge';
  box(g, [0, 7.62, 165], [44, 0.36, 3.6], M.ivory, 'footbridge-deck');
  box(g, [0, 10.46, 165], [44.5, 0.24, 4.06], M.metal, 'footbridge-roof');
  for (const z of [163.20, 166.80]) {
    const panels = z < 165 ? [[-22, -18.65], [-16.55, 16.55], [18.65, 22]] : [[-22, 22]];
    for (const [a, b] of panels) {
      box(g, [(a + b) / 2, 8.03, z], [b - a, 0.38, 0.16], M.ivory, 'footbridge-solid-parapet');
      box(g, [(a + b) / 2, 9.24, z], [b - a, 2.02, 0.034], M.bridgeGlass, 'footbridge-glazed-side');
      box(g, [(a + b) / 2, 8.25, z], [b - a, 0.06, 0.09], M.darkMetal);
    }
    box(g, [0, 10.31, z], [44, 0.06, 0.09], M.darkMetal);
    for (let x = -21.6; x <= 21.7; x += 2.4) if (z > 165 || Math.abs(Math.abs(x) - 17.6) > 1.1) box(g, [x, 9.23, z], [0.08, 2.19, 0.105], M.metal);
  }
  for (const side of [-1, 1]) {
    for (const z of [163.60, 166.40]) box(g, [side * 19, 3.72, z], [0.65, 7.44, 0.65], M.grey, 'footbridge-column');
    const stairs = new THREE.Group(); stairs.name = `footbridge-stairs-${side > 0 ? 'east' : 'west'}`; g.add(stairs);
    const x = side * 17.6;
    for (let flight = 0; flight < 2; flight++) {
      const z0 = 148.5 + flight * 8.4, y0 = flight * 3.9;
      for (let step = 0; step < 20; step++) {
        const y = y0 + (step + 1) * 0.195, z = z0 + step * 0.32;
        box(stairs, [x, y - 0.075, z], [1.92, 0.15, 0.33], M.grey, 'footbridge-stair-tread');
        box(stairs, [x, y - 0.095, z - 0.151], [1.92, 0.19, 0.026], M.darkMetal);
      }
      for (const offset of [-0.88, 0.88]) {
        bar(stairs, [x + offset, y0 + 0.13, z0 - 0.15], [x + offset, y0 + 3.79, z0 + 6.2], 0.12, 0.24, M.darkMetal);
        rod(stairs, [x + offset, y0 + 1.13, z0], [x + offset, y0 + 4.82, z0 + 6.08], 0.034, M.metal);
        for (let post = 0; post <= 5; post++) {
          const p = post * 3.8; rod(stairs, [x + offset, y0 + (p + 1) * 0.195, z0 + p * 0.32], [x + offset, y0 + (p + 1) * 0.195 + 0.95, z0 + p * 0.32], 0.024, M.metal);
        }
      }
    }
    box(stairs, [x, 3.79, 155.9], [2.02, 0.22, 2.15], M.ivory, 'footbridge-stair-middle-landing');
    box(stairs, [x, 7.70, 163.21], [2.02, 0.20, 0.40], M.ivory, 'footbridge-stair-top-landing');
    for (const offset of [-0.91, 0.91]) {
      rod(stairs, [x + offset, 4.9, 154.9], [x + offset, 4.9, 156.9], 0.034, M.metal);
      box(stairs, [x + offset, 1.82, 155.9], [0.16, 3.64, 0.19], M.darkMetal);
    }
  }
  g.userData = { deckY: 7.8, roofY: 10.58, centerZ: 165, span: 44, columnsX: [-19, 19], stairsExtentZ: [148.34, 163.41] };
  return g;
}

function endGroundShops(g: THREE.Group, width: number, key: number) {
  const bays = Math.max(3, Math.floor(width / 4.2)), pitch = width / bays;
  for (let bay = 0; bay < bays; bay++) {
    const z = (bay + 0.5) * pitch;
    box(g, [-0.02, 1.87, z], [0.08, 3.5, pitch - 0.20], M.glassDark, 'end-wall-shopfront');
    for (const zz of [z - pitch * 0.43, z, z + pitch * 0.43]) box(g, [-0.08, 1.9, zz], [0.12, 3.62, 0.065], M.whiteFrame);
    for (const y of [0.2, 3.66]) box(g, [-0.09, y, z], [0.13, 0.09, pitch - 0.18], M.metal);
    wallSign(g, 4.12, z, pitch - 0.15, 0.73, key + bay);
    box(g, [-0.28, 3.62, z], [0.65, 0.11, pitch - 0.08], key % 2 ? M.green : M.red, 'end-wall-canopy');
  }
}

/** Add only the exposed height above a shorter neighbour, keeping hidden party-wall geometry cheap. */
function upperReturn(g: THREE.Group, width: number, base: number, height: number, style: Style, key: number) {
  const rows = Math.floor((height - base - 0.8) / 3.25), bays = Math.max(3, Math.floor(width / 3.3)), pitch = width / bays;
  for (let row = 0; row < rows; row++) {
    const y = base + 2.0 + row * 3.25;
    box(g, [-0.06, y - 1.25, width / 2], [0.15, 0.12, width], style === 'glass' ? M.metal : M.grey);
    for (let bay = 0; bay < bays; bay++) {
      const z = (bay + 0.5) * pitch;
      oldWindow(g, y, z, pitch * 0.68, 1.95, key + bay + row * 7, 0, style !== 'old');
      if (style === 'old' && (row + bay) % 6 === 0) acUnit(g, y - 1.12, z + 0.4);
    }
  }
}

/** Coarser facade geometry is sufficient for the distant continuation beyond the hero street. */
function distantFacade(g: THREE.Group, length: number, height: number, key: number) {
  const bays = Math.max(5, Math.round(length / 4.2)), pitch = length / bays;
  for (let bay = 0; bay < bays; bay++) {
    box(g, [-0.045, height / 2, (bay + 0.5) * pitch], [0.09, height - 0.6, pitch - 0.09], (bay + key) % 3 === 0 ? M.glassLight : M.glass, 'background-window-strip');
    box(g, [-0.105, height / 2, Math.max(0.08, bay * pitch)], [0.15, height, 0.10], key % 2 ? M.ivory : M.metal);
  }
  for (let y = 3.6; y < height; y += 3.65) {
    box(g, [-0.107, y, length / 2], [0.15, 0.10, length], M.metal);
    box(g, [-0.09, y + 0.43, length / 2], [0.12, 0.60, length - 0.14], key % 2 ? M.cream : M.glassDark);
  }
  box(g, [-0.13, 1.55, length / 2], [0.23, 3.1, length], M.glassDark, 'background-podium');
}

function backgroundContinuation(): THREE.Group {
  const g = new THREE.Group(); g.name = 'background-street-continuation';
  const starts = [270, 326, 382, 438, 494, 550], lengths = [46, 48, 47, 48, 48, 50], heights = [130, 174, 148, 197, 162, 185];
  for (const side of [-1, 1]) for (let i = 0; i < starts.length; i++) {
    const length = lengths[i], h = Math.min(200, heights[i] + (side > 0 ? 0 : [18, -12, 15, -8, 20, -10][i]));
    const depth = 27 + (i % 3) * 4, x = side * (24 + (i % 3) * 3);
    const tower = new THREE.Group(); tower.name = `setback-background-tower-${side}-${i}`;
    tower.position.set(x, 0, side > 0 ? starts[i] : starts[i] + length); if (side < 0) tower.rotation.y = Math.PI;
    box(tower, [depth / 2, h / 2, length / 2], [depth, h, length - 0.25], i % 2 ? M.ivory : M.grey, 'background-tower-shell');
    distantFacade(tower, length - 0.15, h, i);
    const end = new THREE.Group(); end.name = 'background-camera-facing-end';
    end.position.set(side > 0 ? depth : 0, 0, side > 0 ? 0.10 : length - 0.10); end.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    distantFacade(end, depth - 0.12, h - 0.2, i + 1); tower.add(end);
    box(tower, [depth / 2, h + 0.24, length / 2], [depth + 0.15, 0.48, length], M.grey);
    box(tower, [depth / 2 + 1, h + 2.1, length * 0.60], [depth * 0.64, 3.7, length * 0.67], M.glassDark, 'background-roof-setback');
    tower.userData = { background: true, height: h, start: starts[i], end: starts[i] + length }; g.add(tower);
  }
  // A distant offset terminal block stops the sky/ground slit; the implied road can bend to its west.
  const terminal = new THREE.Group(); terminal.name = 'terminal-vista-building';
  box(terminal, [7, 83.5, 555], [70, 167, 48], M.grey, 'terminal-vista-shell');
  const face = new THREE.Group(); face.position.set(42, 0, 530.9); face.rotation.y = -Math.PI / 2;
  distantFacade(face, 69.8, 166.8, 5); terminal.add(face);
  box(terminal, [11, 173.8, 562], [53, 13.4, 34], M.glassDark, 'terminal-vista-crown');
  terminal.userData = { background: true, streetBendsWest: true }; g.add(terminal);
  g.userData = { extentZ: [270, 600], towerHeightRange: [130, 200], terminalVistaZ: 555 };
  return g;
}

export function createCentralStreet(): THREE.Group {
  const g = new THREE.Group(); g.name = 'central-daytime-street';
  for (const side of [-1, 1]) {
    intervals.forEach(([start, length], index) => {
      const style = (side > 0 ? leftStyles : rightStyles)[index], height = (side > 0 ? leftHeights : rightHeights)[index];
      const b = new THREE.Group(); b.name = `central-${side > 0 ? 'screen-left' : 'screen-right'}-${index}-${style}`;
      b.position.set(side * 20.10, 0, side > 0 ? start : start + length); if (side < 0) b.rotation.y = Math.PI;
      const color = style === 'old' ? (index % 2 ? M.ochre : M.pink) : style === 'residential' ? (index % 2 ? M.cream : M.ivory) : style === 'stone' ? M.ivory : M.darkMetal;
      const depth = style === 'glass' ? 23 : 18, base = style === 'glass' || style === 'stone' ? 7.2 : 4.7;
      const worldNear = [0, 4, 8].includes(index), worldFar = [3, 7, 11].includes(index);
      // Rotated -X-side buildings reverse local Z: swap local ends to match the actual intersections.
      const nearEnd = side > 0 ? worldNear : worldFar, farEnd = side > 0 ? worldFar : worldNear;
      const shellStart = nearEnd ? 1.35 : 0.05, shellEnd = length - (farEnd ? 1.35 : 0.05), shellCenter = (shellStart + shellEnd) / 2;
      box(b, [depth / 2 + 1.2, height / 2, shellCenter], [depth - 1.2, height, shellEnd - shellStart], color, 'building-rear-shell');
      box(b, [0.63, (height + base) / 2, shellCenter], [1.20, height - base, shellEnd - shellStart], color, 'upper-facade-wall');
      facade(b, length - 0.18, height - 0.2, style, index + (side > 0 ? 0 : 9));
      // Higher tower setbacks and rooftop service volumes give every skyline block a designed profile.
      box(b, [depth / 2, height + 0.26, length / 2], [depth + 0.12, 0.52, length - 0.10], M.grey, 'roof-cornice');
      if (style === 'glass') {
        box(b, [depth / 2 + 2, height + 3.0, length / 2], [depth - 5, 5.6, length - 6], M.glassDark, 'setback-roof-pavilion');
        for (let fin = 0; fin < 5; fin++) box(b, [4.7 + fin * 2.4, height + 6.0, length * 0.6], [0.12, 1.1, length * 0.56], M.metal);
      } else box(b, [depth * 0.56, height + 1.25, length * 0.6], [4.1, 2.0, 4.7], M.grey, 'roof-plant');
      // Windowed return walls at the ends visible from the tracking camera and the intersections.
      if (nearEnd || farEnd) {
        const ret = new THREE.Group(); ret.name = 'windowed-end-facade';
        ret.position.set(nearEnd ? depth : 0, 0, nearEnd ? 1.25 : length - 1.25); ret.rotation.y = nearEnd ? -Math.PI / 2 : Math.PI / 2;
        facade(ret, depth - 0.18, height - 0.5, style, index + 21, false);
        endGroundShops(ret, depth - 0.18, index + 4); b.add(ret);
      }
      const heights = side > 0 ? leftHeights : rightHeights;
      for (const worldEnd of [-1, 1]) {
        const neighbour = index + worldEnd;
        if (neighbour < 0 || neighbour >= intervals.length || (worldEnd < 0 ? worldNear : worldFar)) continue;
        const neighbourHeight = heights[neighbour]; if (height < neighbourHeight + 4) continue;
        const localNear = side > 0 ? worldEnd < 0 : worldEnd > 0;
        const upper = new THREE.Group(); upper.name = 'exposed-stepped-party-wall-windows';
        upper.position.set(localNear ? depth : 0, 0, localNear ? 0.015 : length - 0.015); upper.rotation.y = localNear ? -Math.PI / 2 : Math.PI / 2;
        upperReturn(upper, depth - 0.18, neighbourHeight + 0.9, height - 0.3, style, index + 41); b.add(upper);
      }
      // Keep all detail away from the cross-street edges: no sign or canopy can bridge the opening.
      b.userData = { side, start, end: start + length, style, height, groundRecessDepth: 1.2 };
      b.updateMatrixWorld(true); g.add(b);
    });
  }
  g.add(footbridge());
  g.add(backgroundContinuation());
  g.userData = {
    units: 'metres', direction: '+Z', referenceInterpretation: true, roadWidth: 24, sidewalkX: [[-20, -14.5], [14.5, 20]],
    architectureFaceX: [-20.10, 20.10], extentZ: [-130, 600], heroStreetExtentZ: [-130, 250], crossStreets: [[-14, 14], [116, 144]],
    cameraSuggestions: [
      { name: 'glass-canyon-tracking', from: [0, 4.0, -111], to: [0, 4.4, -27], lookAhead: 66, fov: 47 },
      { name: 'crossing-wide', position: [-4, 5.0, -22], target: [1, 13, 62], fov: 53 },
      { name: 'shopfront-close', from: [12, 2.4, 25], to: [12, 2.8, 80], lookAtX: 20, lookAhead: 11, fov: 46 },
      { name: 'footbridge-approach', from: [1.5, 3.6, 147], to: [1.5, 3.7, 183], lookAhead: 46, fov: 49 },
      { name: 'residential-compression', position: [-1, 4.2, 170], target: [0, 13, 244], fov: 33 },
    ],
  };
  g.updateMatrixWorld(true); return g;
}
