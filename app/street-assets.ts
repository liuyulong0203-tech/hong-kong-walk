import * as THREE from 'three';

/** Metres; Y up; every returned group's origin is at ground level. No DOM or texture dependencies. */
type P = [number, number, number];
function material(name: string, color: number, roughness: number, metalness = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.name = `street-${name}`;
  return m;
}
// Shared across every model and variant, so consumers can merge/instance by material.
const M = {
  bark: material('bark', 0x605347, 0.98),
  leaf: material('leaf', 0x426b39, 0.95),
  leafLight: material('leaf-sunlit', 0x66844a, 0.95),
  leafDark: material('leaf-shaded', 0x2e5132, 0.98),
  metal: material('galvanized-metal', 0x969e9d, 0.43, 0.68),
  darkMetal: material('dark-metal', 0x525c5d, 0.55, 0.54),
  white: material('sign-white', 0xefeee8, 0.43, 0.12),
  red: material('sign-red', 0xb92530, 0.44, 0.20),
  dark: material('sign-dark', 0x253039, 0.64),
  ceramic: material('insulator-ceramic', 0xd2cdb9, 0.29, 0.03),
};
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const roundCylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
const branchCylinder = new THREE.CylinderGeometry(0.47, 1, 1, 7);
const discGeometry = new THREE.CylinderGeometry(1, 1, 1, 24);
const ringGeometry = new THREE.TorusGeometry(1, 0.24, 5, 12);
const boltGeometry = new THREE.CylinderGeometry(1, 1, 1, 6);

function makeLeafGeometry(detail: number, phase: number) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Coordinate-based deformation preserves coincident seams and makes rounded lobes uneven.
    const n = 1 + 0.12 * Math.sin(x * 8.1 + z * 5.7 + phase) * Math.cos(y * 7.3 - x * 2.4)
      + 0.06 * Math.sin(z * 14.3 + y * 9.1 + phase * 2);
    p.setXYZ(i, x * n, y * n * (0.96 + 0.07 * Math.sin(x * 6 + phase)), z * n);
  }
  // Rounded foliage shading keeps the canopy organic at pavement distance.
  const normals=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const v=new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)).normalize();normals.set(v.toArray(),i*3);}
  g.setAttribute('normal',new THREE.BufferAttribute(normals,3));g.computeBoundingSphere();
  return g;
}
const leafLarge = [makeLeafGeometry(2, 0.4), makeLeafGeometry(2, 2.1), makeLeafGeometry(2, 4.2)];
const leafSmall = [makeLeafGeometry(1, 0.8), makeLeafGeometry(1, 2.7), makeLeafGeometry(1, 4.6)];
const leafCoarse = [makeLeafGeometry(0, 0.8), makeLeafGeometry(0, 2.7), makeLeafGeometry(0, 4.6)];

function add(g: THREE.Group, geometry: THREE.BufferGeometry, mat: THREE.Material, p: P, scale: P = [1, 1, 1], name?: string) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(...p); m.scale.set(...scale); m.castShadow = true; m.receiveShadow = true;
  if (name) m.name = name;
  g.add(m); return m;
}
function box(g: THREE.Group, p: P, scale: P, mat: THREE.Material, name?: string) {
  return add(g, unitBox, mat, p, scale, name);
}
function cylinder(g: THREE.Group, p: P, radius: number, height: number, mat: THREE.Material, name?: string) {
  return add(g, roundCylinder, mat, p, [radius, height, radius], name);
}
function between(g: THREE.Group, a: P, b: P, radius: number, mat: THREE.Material, taper = false) {
  const start = new THREE.Vector3(...a), delta = new THREE.Vector3(...b).sub(start);
  const m = add(g, taper ? branchCylinder : roundCylinder, mat, [0, 0, 0], [radius, delta.length(), radius]);
  m.position.copy(start).addScaledVector(delta, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return m;
}
function seeded(seed: number) {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function groundVegetation(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const minY = new THREE.Box3().setFromObject(g, true).min.y;
  for (const child of g.children) child.position.y -= minY / g.scale.y;
  g.updateMatrixWorld(true); return g;
}

/** Broadleaf roadside tree: leaning trunk, branching structure and 12 uneven leaf clusters. 1,896 triangles. */
export function makeStreetTree(variant = 0, simple = false): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-street-tree';
  const random = seeded(137 + Math.floor(variant) * 97);
  const heightScale = 0.88 + random() * 0.23;
  const widthScale = 0.91 + random() * 0.22;
  const leanX = (random() - 0.5) * 0.34, leanZ = (random() - 0.5) * 0.28;
  between(g, [0, 0, 0], [leanX, 2.55, leanZ], 0.19, M.bark, true);
  between(g, [leanX, 2.50, leanZ], [leanX + 0.10, 5.22, leanZ - 0.06], 0.115, M.bark, true);
  // Root flare follows the ground and joins the lower trunk, without a floating cylinder foot.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.3;
    between(g, [Math.sin(a) * 0.30, 0.04, Math.cos(a) * 0.30], [0, 0.42, 0], 0.07, M.bark, true);
  }
  const clusters: P[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.39996 + variant * 0.27;
    const reach = i < 4 ? 1.18 + random() * 0.50 : 0.55 + random() * 0.55;
    const y = i < 4 ? 4.83 + random() * 1.12 : 6.13 + random() * 0.62;
    const x = Math.cos(angle) * reach + leanX, z = Math.sin(angle) * reach + leanZ;
    const target: P = [x, y, z]; clusters.push(target);
    between(g, [leanX + 0.04, 2.7 + i * 0.35, leanZ], [x * 0.86, y - 0.31, z * 0.86], 0.074 - i * 0.006, M.bark, true);
    const crown = add(g, (simple ? leafSmall : leafLarge)[i % 3], [M.leaf, M.leafDark, M.leafLight][i % 3], target,
      [1.22 + random() * 0.47, 0.95 + random() * 0.45, 1.20 + random() * 0.39]);
    crown.rotation.set((random() - 0.5) * 0.7, random() * Math.PI * 2, (random() - 0.5) * 0.6);
  }
  // Small outlying sprays break the edge and create air gaps, instead of a single ball crown.
  for (let i = 0; i < 6; i++) {
    const p = clusters[i];
    const direction = i * 2.39996 + 0.6;
    const leaf = add(g, (simple ? leafCoarse : leafSmall)[i % 3], i % 2 ? M.leafLight : M.leaf,
      [p[0] + Math.cos(direction) * 0.95, p[1] - 0.37 + random() * 0.50, p[2] + Math.sin(direction) * 0.85],
      [0.65 + random() * 0.26, 0.55 + random() * 0.29, 0.64 + random() * 0.28]);
    leaf.rotation.y = random() * Math.PI * 2;
  }
  g.scale.set(widthScale, heightScale, widthScale);
  g.userData.variant = variant; g.userData.category = 'vegetation';
  return groundVegetation(g);
}

/** Tree-pit roadside LOD: 384 / 88 triangles; parks keep the richer model above. */
export function makeLightStreetTree(simple = false): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-light-street-tree';
  between(g, [0, 0, 0], [.08, 4.6, -.04], .17, M.bark, true);
  if (!simple) {
    between(g, [.04, 2.8, 0], [-1.1, 5.0, .4], .09, M.bark, true);
    between(g, [.06, 3.1, 0], [1.2, 5.4, -.3], .08, M.bark, true);
  }
  const crowns: P[] = [[-.8, 5, .2], [.8, 5.25, .1], [0, 6.1, -.4], [-1.35, 4.6, -.7], [1.35, 4.9, -.8], [.1, 5, 1.1]];
  crowns.slice(0, simple ? 3 : 6).forEach((p, i) => {
    const main = i < 3, geometry = !simple && main ? leafSmall[i % 3] : leafCoarse[i % 3];
    const crown = add(g, geometry, [M.leaf, M.leafDark, M.leafLight][i % 3], p,
      main ? [1.55, 1.35, 1.5] : [.95, .83, .93]);
    crown.rotation.y = i * 2.39996;
  });
  g.userData.category = 'vegetation'; g.userData.roadsideLOD = true;
  return groundVegetation(g);
}

/** Beyond 270 m, two opaque cutout cards keep a lobed crown at 14 triangles. */
export function makeDistantStreetTree(): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-distant-street-tree';
  const bark = material('distant-bark', 0x605347, 1);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.14, .22, 4.2, 5, 1, true), bark);
  trunk.position.y = 2.1; g.add(trunk);
  const foliage = material('distant-canopy', 0x466a39, 1);
  foliage.side = THREE.DoubleSide; foliage.alphaTest = .5;
  foliage.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 treeCardUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntreeCardUv=uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 treeCardUv;')
      .replace('#include <alphatest_fragment>', `
        float crownTop=length((treeCardUv-vec2(.50,.68))/vec2(.29,.30));
        float crownLeft=length((treeCardUv-vec2(.29,.38))/vec2(.28,.31));
        float crownRight=length((treeCardUv-vec2(.71,.39))/vec2(.28,.31));
        diffuseColor.a*=1.-smoothstep(.94,1.,min(crownTop,min(crownLeft,crownRight)));
        diffuseColor.rgb*=mix(.80,1.08,treeCardUv.y);
        #include <alphatest_fragment>`);
  };
  foliage.customProgramCacheKey = () => 'street-distant-lobed-cutout-v1';
  const crown = new THREE.PlaneGeometry(5.8, 4.6);
  for (const yaw of [0, Math.PI / 2]) {const card = new THREE.Mesh(crown, foliage);card.position.y = 5.4;card.rotation.y = yaw;g.add(card);}
  g.userData.category = 'vegetation';
  return g;
}

/** Low landscape shrub, roughly 1.6 m wide and 1.0 m high; six interlocking irregular foliage lobes. */
export function makeShrub(): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-street-shrub';
  const positions: P[] = [[-0.44, 0.47, -0.20], [0.41, 0.48, -0.14], [-0.13, 0.50, 0.35], [0.35, 0.43, 0.34], [-0.28, 0.72, 0.04], [0.20, 0.75, -0.04]];
  positions.forEach((p, i) => {
    between(g, [p[0] * 0.27, 0.02, p[2] * 0.27], p, 0.024, M.bark, true);
    const m = add(g, leafSmall[i % 3], [M.leaf, M.leafDark, M.leafLight][i % 3], p, [0.48, i < 4 ? 0.44 : 0.34, 0.47]);
    m.rotation.set(i * 0.21, i * 1.4, -i * 0.13);
  });
  g.scale.set(0.84, 0.87, 0.84);
  g.userData.category = 'vegetation'; return groundVegetation(g);
}

/** Hong Kong red/white bus stop pole. Label panels have thickness and named +Z-facing text targets. */
export function makeBusStop(): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-bus-stop';
  cylinder(g, [0, 0.045, 0], 0.13, 0.09, M.darkMetal, 'base-plate');
  cylinder(g, [0, 0.60, 0], 0.044, 1.10, M.red);
  cylinder(g, [0, 1.44, 0], 0.039, 0.60, M.white);
  cylinder(g, [0, 2.19, 0], 0.039, 0.90, M.red);
  cylinder(g, [0, 2.65, 0], 0.039, 0.09, M.darkMetal);
  // Circular stop flag, with both an outer rim and a raised central disc.
  const rim = add(g, discGeometry, M.red, [0, 2.88, 0], [0.30, 0.075, 0.30], 'round-stop-sign');
  rim.rotation.x = Math.PI / 2;
  const face = add(g, discGeometry, M.white, [0, 2.88, 0.043], [0.257, 0.014, 0.257]);
  face.rotation.x = Math.PI / 2;
  // Simple geometric bus pictogram, readable without font/canvas support.
  box(g, [0, 2.89, 0.057], [0.26, 0.21, 0.015], M.red);
  box(g, [0, 2.933, 0.069], [0.21, 0.075, 0.013], M.white);
  box(g, [0, 2.928, 0.079], [0.018, 0.081, 0.010], M.red);
  for (const x of [-0.075, 0.075]) {
    box(g, [x, 2.833, 0.069], [0.030, 0.020, 0.012], M.white);
    box(g, [x, 2.775, 0.06], [0.045, 0.058, 0.019], M.dark);
  }
  // Text may be applied by the host using the named panel's front face or these explicit anchors.
  box(g, [0, 2.41, 0.035], [0.64, 0.245, 0.072], M.red, 'station-name-panel');
  box(g, [0, 1.86, 0.041], [0.53, 0.78, 0.075], M.white, 'route-list-panel');
  box(g, [0, 2.175, 0.084], [0.47, 0.10, 0.015], M.red, 'route-header');
  for (let i = 0; i < 4; i++) {
    const y = 2.03 - i * 0.135;
    box(g, [-0.164, y, 0.085], [0.082, 0.075, 0.011], M.red);
    box(g, [0.058, y + 0.019, 0.085], [0.262, 0.018, 0.010], M.dark);
    box(g, [0.013, y - 0.017, 0.085], [0.172, 0.011, 0.010], M.darkMetal);
  }
  for (const y of [1.56, 2.13, 2.41]) {
    cylinder(g, [0, y, 0], 0.057, 0.042, M.metal);
    for (const x of [-0.18, 0.18]) {
      const bolt = add(g, boltGeometry, M.metal, [x, y, 0.085], [0.011, 0.009, 0.011]); bolt.rotation.x = Math.PI / 2;
    }
  }
  g.userData.labelAnchors = {
    station: { position: [0, 2.41, 0.075], width: 0.58, height: 0.19, facing: '+Z' },
    routes: { position: [0, 1.86, 0.092], width: 0.45, height: 0.59, facing: '+Z' },
  };
  g.userData.category = 'transit'; g.updateMatrixWorld(true); return g;
}

/** Galvanized tram contact-wire support. Pole is 7 m; cantilever reaches +X, wire anchor y=6.45 m. */
export function makeWirePole(): THREE.Group {
  const g = new THREE.Group(); g.name = 'hk-tram-wire-pole';
  box(g, [0, 0.065, 0], [0.36, 0.13, 0.36], M.darkMetal, 'foot-plate');
  cylinder(g, [0, 0.41, 0], 0.105, 0.67, M.metal);
  cylinder(g, [0, 3.735, 0], 0.073, 6.51, M.metal);
  cylinder(g, [0, 6.995, 0], 0.083, 0.030, M.darkMetal, 'pole-cap');
  for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) add(g, boltGeometry, M.metal, [x, 0.143, z], [0.025, 0.026, 0.025]);
  box(g, [0.00, 1.18, 0.079], [0.105, 0.30, 0.018], M.darkMetal, 'access-cover');
  for (const y of [5.62, 6.72]) cylinder(g, [0, y, 0], 0.101, 0.095, M.darkMetal);
  between(g, [0.02, 6.72, 0], [2.70, 6.72, 0], 0.041, M.metal);
  between(g, [0.02, 5.62, 0], [2.26, 6.71, 0], 0.027, M.metal);
  between(g, [-0.045, 6.74, -0.06], [2.65, 6.74, -0.06], 0.010, M.darkMetal);
  for (const x of [1.54, 2.63]) {
    cylinder(g, [x, 6.58, 0], 0.040, 0.29, M.darkMetal);
    for (let i = 0; i < 4; i++) {
      const insulator = add(g, ringGeometry, M.ceramic, [x, 6.57 + i * 0.042, 0], [0.067, 0.067, 0.067]);
      insulator.rotation.x = Math.PI / 2;
    }
    box(g, [x, 6.445, 0], [0.14, 0.035, 0.12], M.darkMetal, 'contact-wire-clamp');
  }
  g.userData.wireAnchors = [[1.54, 6.43, 0], [2.63, 6.43, 0]];
  g.userData.category = 'tram-infrastructure'; g.updateMatrixWorld(true); return g;
}
