import * as THREE from 'three';

/** Metres, Y up, tree origin at ground. Reference-guided ornamental tree forms.
 * LCSD lists all three in its Hong Kong ornamental-tree gallery; this is not a
 * claim that all three are native or that these are surveyed specimens.
 * https://www.lcsd.gov.hk/en/green/education/greeningknowledge/plantphoto/tree_listing.html?type=passage
 * https://www.lcsd.gov.hk/en/green/education/greeningknowledge/plantphoto/tree_passage/livistona_chinensis.html
 * https://hkp.lcsd.gov.hk/en/plants
 */
type V = [number, number, number];
type Kind = 'fanPalm' | 'royalPalm' | 'banyan';
const TAU = Math.PI * 2;
function rng(seed: number) {
  let n = seed | 0;
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const M = {
  palmBark: new THREE.MeshStandardMaterial({ color: 0x9b9584, roughness: .97 }),
  fanBark: new THREE.MeshStandardMaterial({ color: 0x796850, roughness: 1 }),
  banyanBark: new THREE.MeshStandardMaterial({ color: 0x827d67, roughness: 1 }),
  fibre: new THREE.MeshStandardMaterial({ color: 0x796846, roughness: 1 }),
  crownshaft: new THREE.MeshStandardMaterial({ color: 0x7e9a4a, roughness: .88 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: .88, metalness: 0 }),
};
Object.entries(M).forEach(([name, m]) => m.name = 'tropical-' + name);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
const tapered = new THREE.CylinderGeometry(.54, 1, 1, 8, 1);
const thinCylinder = new THREE.CylinderGeometry(.65, 1, 1, 5, 1);
const scarRing = new THREE.TorusGeometry(1, .043, 3, 10);
const palmTrunk = new THREE.LatheGeometry([
  new THREE.Vector2(.29, 0), new THREE.Vector2(.39, .32),
  new THREE.Vector2(.33, 1.0), new THREE.Vector2(.27, 4.2),
  new THREE.Vector2(.255, 7.4), new THREE.Vector2(.23, 8.7),
], 12);

function mesh(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, position: V = [0, 0, 0], scale: V = [1, 1, 1]) {
  const obj = new THREE.Mesh(geo, mat); obj.position.set(...position); obj.scale.set(...scale);
  obj.castShadow = true; obj.receiveShadow = true; group.add(obj); return obj;
}
function branch(group: THREE.Group, a: V, b: V, radius: number, mat = M.banyanBark, taper = true, thin = false) {
  const start = new THREE.Vector3(...a), delta = new THREE.Vector3(...b).sub(start);
  const obj = mesh(group, thin ? thinCylinder : taper ? tapered : cylinder, mat, [0, 0, 0], [radius, delta.length(), radius]);
  obj.position.copy(start).addScaledVector(delta, .5);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return obj;
}
function add(a: V, b: V): V { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }

/** Real cutout silhouettes made of folded blades, without opaque canopy balls. */
class LeafBuffer {
  p: number[] = []; c: number[] = [];
  triangle(a: V, b: V, c: V, color: THREE.Color) {
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.c.push(color.r, color.g, color.b);
  }
  blade(base: V, tip: V, width: V, fold: number, color: THREE.Color) {
    const mid: V = [(base[0] + tip[0]) * .5, (base[1] + tip[1]) * .5, (base[2] + tip[2]) * .5];
    const ridge: V = [mid[0], mid[1] + fold, mid[2]];
    const l = add(mid, width), r: V = [mid[0] - width[0], mid[1] - width[1], mid[2] - width[2]];
    this.triangle(base, l, ridge, color); this.triangle(l, tip, ridge, color);
    const shade = color.clone().multiplyScalar(.82);
    this.triangle(base, ridge, r, shade); this.triangle(ridge, tip, r, shade);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
function fanFrond(variant: number) {
  const b = new LeafBuffer(), random = rng(801 + variant * 83), green = new THREE.Color(0x4f7936);
  // Petiole and a costapalmate fan, with pleated ribs and divided drooping tips.
  b.blade([0, 0, 0], [0, .34, 1.24], [.038, 0, 0], .018, new THREE.Color(0x8b9951));
  const hub: V = [0, .34, 1.24], count = 23;
  for (let i = 0; i < count; i++) {
    const theta = -1.23 + i / (count - 1) * 2.46, a = theta - .054, z = theta + .054;
    const inner = .74 + random() * .12, reach = 1.40 + random() * .33;
    const yl = .12 * Math.sin(i * 1.7), color = green.clone().multiplyScalar(.78 + random() * .42);
    const l: V = [Math.sin(a) * inner, hub[1] + yl - .08, hub[2] + Math.cos(a) * inner];
    const r: V = [Math.sin(z) * inner, hub[1] + yl - .08, hub[2] + Math.cos(z) * inner];
    const ridge: V = [Math.sin(theta) * inner, hub[1] + yl + .07, hub[2] + Math.cos(theta) * inner];
    const tip: V = [Math.sin(theta) * reach, hub[1] - .55 - random() * .30, hub[2] + Math.cos(theta) * reach];
    b.triangle(hub, l, ridge, color); b.triangle(hub, ridge, r, color.clone().multiplyScalar(.84));
    b.triangle(l, tip, ridge, color); b.triangle(ridge, tip, r, color.clone().multiplyScalar(.84));
  }
  return b.geometry();
}
function featherFrond(variant: number) {
  const b = new LeafBuffer(), random = rng(1701 + variant * 61), green = new THREE.Color(0x527c37);
  const spine = (t: number): V => [Math.sin(t * Math.PI) * .12 * (variant - 1), Math.sin(t * Math.PI) * .90 - t * t * 1.55, t * 4.8];
  for (let i = 0; i < 14; i++) b.blade(spine(i / 14), spine((i + 1) / 14), [.026 * (1 - i / 18), 0, 0], .01, new THREE.Color(0x8a9653));
  for (let i = 0; i < 27; i++) {
    const t = .075 + i / 28 * .88, base = spine(t);
    const reach = (.25 + Math.sin(t * Math.PI) * .89) * (.88 + random() * .22);
    for (const side of [-1, 1]) {
      const tip: V = [base[0] + side * reach, base[1] - .16 - reach * .36 - random() * .14, base[2] + .18 + t * .36];
      b.blade(base, tip, [side * .016, 0, .060 + .026 * Math.sin(t * Math.PI)], .04, green.clone().multiplyScalar(.78 + random() * .45));
    }
  }
  return b.geometry();
}
function banyanSpray(variant: number) {
  const b = new LeafBuffer(), random = rng(2301 + variant * 71), green = new THREE.Color(0x486c36);
  for (let i = 0; i < 46; i++) {
    const angle = i * 2.39996 + random() * .6, radius = Math.sqrt(random());
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius * .83;
    const y = (random() - .5) * .92 + .28 * (1 - radius);
    const leafAngle = angle + (random() - .5) * 2, length = .31 + random() * .22, w = .08 + random() * .055;
    const base: V = [x, y, z], tip: V = [x + Math.cos(leafAngle) * length, y + (random() - .5) * .24, z + Math.sin(leafAngle) * length];
    b.blade(base, tip, [-Math.sin(leafAngle) * w, .02 * (random() - .5), Math.cos(leafAngle) * w], .035, green.clone().multiplyScalar(.67 + random() * .64));
  }
  return b.geometry();
}
const fanLeaves = [0, 1, 2].map(fanFrond);
const featherLeaves = [0, 1, 2].map(featherFrond);
const banyanLeaves = [0, 1, 2].map(banyanSpray);

function palm(kind: 'fanPalm' | 'royalPalm', random: () => number) {
  const root = new THREE.Group();
  if (kind === 'royalPalm') {
    const trunk = mesh(root, palmTrunk, M.palmBark); trunk.rotation.z = (random() - .5) * .035;
    mesh(root, cylinder, M.crownshaft, [.035, 9.31, 0], [.245, 1.48, .245]);
    for (let i = 0; i < 12; i++) {
      const f = mesh(root, featherLeaves[i % 3], M.leaf, [.035, 9.85 + (i % 3) * .10, 0]);
      f.rotation.set(-.29 + (i % 4) * .19 + random() * .06, i * 2.39996 + random() * .12, (random() - .5) * .1, 'YXZ');
      f.scale.setScalar(.86 + random() * .16);
    }
    // Upright emerging spears distinguish crownshaft from a coconut-like silhouette.
    for (let i = 0; i < 3; i++) {
      const spear = mesh(root, featherLeaves[i], M.leaf, [.035, 10.03, 0], [.40, .70, .57]);
      spear.rotation.set(-1.20 + i * .14, i * 2.2, 0, 'YXZ');
    }
  } else {
    const top: V = [.18, 6.35, -.08];
    branch(root, [0, .01, 0], [.09, 3.4, -.04], .24, M.fanBark, false);
    branch(root, [.09, 3.4, -.04], top, .22, M.fanBark, false);
    for (let i = 0; i < 22; i++) {
      const y = .16 + i * .275, r = mesh(root, scarRing, M.fibre, [.18 * y / 6.35, y, -.08 * y / 6.35], [.23, .23, .23]); r.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 13; i++) {
      const f = mesh(root, fanLeaves[i % 3], M.leaf, [.18, 6.25 + (i % 3) * .13, -.08]);
      f.rotation.set([-.98, -.60, -.10, .55, .92][i % 5], i * 2.39996 + random() * .16, (random() - .5) * .13, 'YXZ');
      f.scale.setScalar(.83 + random() * .20);
    }
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7; branch(root, top, [.18 + Math.cos(a) * .42, 5.75 - random() * .35, -.08 + Math.sin(a) * .42], .045, M.fibre, true, true);
    }
  }
  return root;
}
function banyan(random: () => number) {
  const root = new THREE.Group(), tips: V[] = [];
  branch(root, [0, .03, 0], [.12, 2.6, -.03], .59);
  branch(root, [.12, 2.0, -.03], [.28, 4.05, -.1], .34);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996 + .2, reach = 3.35 + random() * .80, y = 5.5 + random() * .8;
    const a0: V = [.1, 2.05 + random() * .8, -.03];
    const a1: V = [Math.cos(a) * 1.30, 4.2 + random() * .4, Math.sin(a) * 1.3];
    const a2: V = [Math.cos(a) * reach * .70, y - .28, Math.sin(a) * reach * .70];
    const a3: V = [Math.cos(a) * reach, y, Math.sin(a) * reach];
    branch(root, a0, a1, .24); branch(root, a1, a2, .16); branch(root, a2, a3, .09); tips.push(a3);
    for (const side of [-1, 1]) {
      const t: V = [a3[0] + Math.cos(a + side * .9) * .85, a3[1] + .38 + random() * .4, a3[2] + Math.sin(a + side * .9) * .85];
      branch(root, a2, t, .05); tips.push(t);
    }
    // Aerial roots vary between hanging strands and grounded prop roots.
    for (let k = 0; k < 2; k++) {
      const x = a2[0] + (random() - .5) * .4, z = a2[2] + (random() - .5) * .4;
      const bottom = (i + k) % 3 === 0 ? .09 : .8 + random() * 2.1;
      const mid: V = [x + (random() - .5) * .14, (a2[1] + bottom) / 2, z + .10];
      branch(root, [x, a2[1], z], mid, .022 + random() * .017, M.banyanBark, true, true);
      branch(root, mid, [x + .08, bottom, z + .06], .018, M.banyanBark, true, true);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7; branch(root, [Math.cos(a) * .85, .13, Math.sin(a) * .85], [.05, .80, 0], .13);
  }
  // Many separated sprays produce porous, irregular leaf edges and visible branches.
  tips.forEach((tip, i) => {
    const f = mesh(root, banyanLeaves[i % 3], M.leaf, tip, [1.16 + random() * .27, 1.9, 1.1 + random() * .28]); f.rotation.set((random() - .5) * .7, random() * TAU, (random() - .5) * .6);
    if (i % 2 === 0) { const q = mesh(root, banyanLeaves[(i + 1) % 3], M.leaf, [tip[0] * .74, tip[1] + .42, tip[2] * .74], [1.48, 2.0, 1.35]); q.rotation.set((random() - .5) * .65, random() * TAU, (random() - .5) * .6); }
  });
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996, radius = .7 + random() * 1.6;
    const top: V = [Math.cos(a) * radius, 6.85 + random() * .85, Math.sin(a) * radius];
    branch(root, [.28, 4.05, -.1], top, .07);
    const f = mesh(root, banyanLeaves[i % 3], M.leaf, top, [1.45, 1.9, 1.32]); f.rotation.set((random() - .5) * .6, random() * TAU, (random() - .5) * .6);
  }
  return root;
}

/** Bake regular meshes into a few material batches. No InstancedMesh surprises for exporters. */
function pack(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse(o => { if (o instanceof THREE.Mesh) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); const list = bins.get(o.material as THREE.Material) || []; list.push(g); bins.set(o.material as THREE.Material, list); } });
  const out = new THREE.Group();
  for (const [mat, list] of bins) {
    const size = list.reduce((n, g) => n + g.getAttribute('position').count * 3, 0);
    const positions = new Float32Array(size), normals = new Float32Array(size), colors = (mat as THREE.MeshStandardMaterial).vertexColors ? new Float32Array(size) : null;
    let offset = 0;
    for (const g of list) { const a = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'); positions.set(a.array, offset); normals.set(n.array, offset); if (colors && c) colors.set(c.array, offset); offset += a.count * 3; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(positions, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normals, 3)); if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.computeBoundingBox(); g.computeBoundingSphere(); mesh(out, g, mat);
  }
  return out;
}
const treeTemplates = new Map<string, THREE.Group>();
export function createTropicalTree(kind: Kind, seed = 1): THREE.Group {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) : 1, key = `${kind}:${safeSeed}`;
  let template = treeTemplates.get(key);
  if (!template) {
    const random = rng(safeSeed + (kind === 'banyan' ? 1907 : kind === 'fanPalm' ? 3001 : 4093));
    const raw = kind === 'banyan' ? banyan(random) : palm(kind, random);
    const height = .93 + random() * .13, width = .94 + random() * .12;
    raw.scale.set(width, height, width);
    template = pack(raw);
    const bounds = new THREE.Box3().setFromObject(template);
    if (Math.abs(bounds.min.y) > 1e-6) for (const child of template.children) child.position.y -= bounds.min.y;
    template.updateMatrixWorld(true); const grounded = new THREE.Box3().setFromObject(template), size = grounded.getSize(new THREE.Vector3());
    template.name = `Hong_Kong_${kind}`;
    template.userData = { kind, seed: safeSeed, units: 'metres', groundOrigin: true, source: 'LCSD ornamental tree references', botanicalReference: kind === 'fanPalm' ? 'Livistona chinensis' : kind === 'royalPalm' ? 'Roystonea regia' : 'Ficus microcarpa', referenceGuidedApproximation: true, boundsMeters: { min: grounded.min.toArray(), max: grounded.max.toArray(), size: size.toArray() }, triangles: template.children.reduce((n, o) => n + (o as THREE.Mesh).geometry.getAttribute('position').count / 3, 0), sharedGeometryAndMaterials: true };
    // Bounded template cache; repeated kind/seed clones share baked geometry.
    if (treeTemplates.size >= 48) treeTemplates.delete(treeTemplates.keys().next().value!);
    treeTemplates.set(key, template);
  }
  return template.clone(true);
}

// Procedural RGBA texture: clustered cumulus lobes, feathered alpha, shaded underside.
// DataTexture also works without document/Canvas, useful to headless film exporters.
const cloudTextures: THREE.DataTexture[] = [];
function cloudTexture(variant: number) {
  if (cloudTextures[variant]) return cloudTextures[variant];
  const width = 256, height = 160, data = new Uint8Array(width * height * 4), random = rng(8021 + variant * 59);
  const puffs = [
    [-.62, -.08, .30, .26], [-.35, .16, .34, .42], [-.02, .23, .37, .51],
    [.32, .10, .34, .39], [.63, -.09, .27, .24], [-.18, -.18, .55, .25], [.30, -.20, .42, .23],
  ].map(p => [p[0] + (random() - .5) * .10, p[1] + (random() - .5) * .10, p[2] * (.9 + random() * .2), p[3] * (.9 + random() * .2)]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / (width - 1) * 2 - 1, v = y / (height - 1) * 2 - 1;
    const noise = Math.sin(u * 23 + variant) * Math.sin(v * 29 + u * 9) * .038 + Math.sin(u * 51 - v * 33) * .017;
    let density = 0;
    for (const p of puffs) { const d = Math.hypot((u - p[0]) / p[2], (v - p[1]) / p[3]) + noise; const t = THREE.MathUtils.clamp((1.08 - d) / .40, 0, 1); density = Math.max(density, t * t * (3 - 2 * t)); }
    // Fade to zero well before the rectangle borders: no billboard box edges.
    density *= THREE.MathUtils.smoothstep(1 - Math.abs(u), 0, .12) * THREE.MathUtils.smoothstep(1 - Math.abs(v), 0, .12);
    const light = THREE.MathUtils.clamp(.82 + (v + .30) * .18 + noise * .38, .77, 1), i = (y * width + x) * 4;
    data[i] = Math.round(255 * light); data[i + 1] = Math.round(255 * light); data[i + 2] = Math.round(255 * Math.min(1, light + .025)); data[i + 3] = Math.round(density * 246);
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat); texture.colorSpace = THREE.SRGBColorSpace; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true; texture.name = `soft-cumulus-${variant}`; cloudTextures[variant] = texture; return texture;
}
const cloudMaterials = new Map<string, THREE.SpriteMaterial>();
export function createCloudLayer(options: { night?: boolean; scale?: number } = {}): THREE.Group {
  const night = !!options.night, scale = Number.isFinite(options.scale) ? Math.max(.05, options.scale!) : 1;
  const group = new THREE.Group(); group.name = night ? 'Blue_hour_cumulus' : 'Daylight_cumulus';
  const random = rng(99173);
  for (let i = 0; i < 18; i++) {
    const variant = i % 3, key = `${night}:${variant}`;
    let material = cloudMaterials.get(key);
    if (!material) { material = new THREE.SpriteMaterial({ map: cloudTexture(variant), color: night ? 0x71869e : 0xffffff, transparent: true, opacity: night ? .56 : .92, alphaTest: .003, depthWrite: false, depthTest: true, fog: true, toneMapped: false }); material.name = 'soft-cumulus-' + key; cloudMaterials.set(key, material); }
    const angle = i * 2.39996, radius = 1500 + random() * 1200, sprite = new THREE.Sprite(material);
    sprite.position.set(Math.cos(angle) * radius, 580 + random() * 330, Math.sin(angle) * radius);
    const width = 420 + random() * 440; sprite.scale.set(width, width * (.37 + random() * .13), 1);
    sprite.name = 'Soft_cumulus_billboard'; group.add(sprite);
  }
  group.scale.setScalar(scale);
  group.userData = { units: 'metres', night, uniformLayoutScale: scale, nominalHeightMeters: [580 * scale, 910 * scale], nominalHorizontalRadiusMeters: [1500 * scale, 2700 * scale], spriteCount: 18, triangles: 36, usage: 'Default suits a roughly600m street scene. For a5km city scene try scale1.8–2.5; scale uniformly changes positions and cloud sizes. Translate the group to center it over the desired district.', sharedTexturesAndMaterials: true };
  return group;
}
