import * as THREE from 'three';

/** Metres; +Y up, +Z forward. Boat origins sit on water, people on pavement.
 * Geometry and materials are shared and intentionally opaque for cheap instancing.
 * Dispose shared resources only when the entire traffic scene is torn down. */
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string, metalness = 0, roughness = 0.74) {
  const key = `${color}/${metalness}/${roughness}`;
  let result = materials.get(key);
  if (!result) {
    result = new THREE.MeshStandardMaterial({ color, metalness, roughness });
    materials.set(key, result);
  }
  return result;
}
const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
  taper: new THREE.CylinderGeometry(1, 0.76, 1, 8),
  sphere: new THREE.SphereGeometry(1, 16, 10),
  hair: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.57),
  ring: new THREE.TorusGeometry(0.35, 0.095, 6, 12),
};
const paint = {
  white: material('#e9ece5'), green: material('#225c43'), darkGreen: material('#173f32'),
  deck: material('#857762'), glass: material('#294f5c', 0.16, 0.23),
  dark: material('#242a2c'), steel: material('#b7b9b1', 0.35),
  orange: material('#e77730'), red: material('#a74637'), navy: material('#253c51'),
};
function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material,
  x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const item = new THREE.Mesh(geometry, mat);
  item.position.set(x, y, z); item.scale.set(sx, sy, sz);
  item.castShadow = true; item.receiveShadow = true;
  parent.add(item); return item;
}
function box(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number,
  sx: number, sy: number, sz: number) {
  return mesh(parent, geo.box, mat, x, y, z, sx, sy, sz);
}
function rod(parent: THREE.Object3D, mat: THREE.Material,
  a: [number, number, number], b: [number, number, number], radius = 0.045) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = end.sub(start);
  const item = mesh(parent, geo.cylinder, mat,
    start.x + direction.x / 2, start.y + direction.y / 2, start.z + direction.z / 2,
    radius, direction.length(), radius);
  item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return item;
}

// Clockwise waterplane from the pointed bow. Chamfered stern and shouldered bow
// retain a boat silhouette even when viewed low against the harbour skyline.
const outline: [number, number][] = [
  [0, 0.5], [0.30, 0.42], [0.47, 0.28], [0.5, 0.08], [0.5, -0.31],
  [0.40, -0.47], [0.24, -0.5], [-0.24, -0.5], [-0.40, -0.47],
  [-0.5, -0.31], [-0.5, 0.08], [-0.47, 0.28], [-0.30, 0.42],
];
const hullCache = new Map<string, THREE.BufferGeometry>();
function hullGeometry(length: number, width: number, bottom: number, top: number,
  bottomScale = 0.74) {
  const key = [length, width, bottom, top, bottomScale].join('/');
  const cached = hullCache.get(key); if (cached) return cached;
  const vertices: number[] = [], indices: number[] = [];
  for (const [y, scale] of [[bottom, bottomScale], [0, 0.96], [top, 1]]) {
    for (const [x, z] of outline) vertices.push(x * width * scale, y, z * length * scale);
  }
  const n = outline.length;
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < n; i++) {
      const a = ring * n + i, b = ring * n + (i + 1) % n;
      indices.push(a, b, b + n, a, b + n, a + n);
    }
  }
  vertices.push(0, top, 0, 0, bottom, 0);
  for (let i = 0; i < n; i++) {
    indices.push(3 * n, 2 * n + i, 2 * n + (i + 1) % n);
    indices.push(3 * n + 1, (i + 1) % n, i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  hullCache.set(key, geometry); return geometry;
}
function hull(parent: THREE.Group, mat: THREE.Material, length: number, width: number,
  bottom: number, top: number, bottomScale = 0.74) {
  return mesh(parent, hullGeometry(length, width, bottom, top, bottomScale), mat, 0, 0, 0);
}
function rails(parent: THREE.Object3D, x: number, y: number, z0: number, z1: number,
  mat = paint.white, spacing = 1.5) {
  for (const dy of [0.43, 0.90]) rod(parent, mat, [x, y + dy, z0], [x, y + dy, z1], 0.032);
  const count = Math.ceil((z1 - z0) / spacing);
  for (let i = 0; i <= count; i++) {
    const z = z0 + (z1 - z0) * i / count;
    rod(parent, mat, [x, y, z], [x, y + 0.95, z], 0.035);
  }
}
function ring(parent: THREE.Object3D, x: number, y: number, z: number, side: number) {
  const buoy = mesh(parent, geo.ring, paint.orange, x, y, z);
  buoy.rotation.y = side ? Math.PI / 2 : 0;
  // Four contrasting bands read as real lifesaving equipment without textures.
  const axis = new THREE.Group(); axis.position.copy(buoy.position); axis.rotation.copy(buoy.rotation);
  parent.add(axis);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const band = box(axis, paint.white, Math.sin(angle) * 0.35, Math.cos(angle) * 0.35, 0,
      0.16, 0.18, 0.20);
    band.rotation.z = -angle;
  }
}
function ferry() {
  const root = new THREE.Group();
  hull(root, paint.darkGreen, 26, 8, -1.2, 0.53);
  // Full waterplane coaming preserves a pointed bow; upper decks stay recessed.
  const upperHull = hull(root, paint.green, 26.05, 8.03, -0.025, 0.72, 0.97);
  upperHull.position.y = 0.50;
  box(root, paint.deck, 0, 1.31, -0.5, 7.05, 0.18, 19.9);
  for (const y of [1.57, 3.72]) {
    // Short solid side panels with open window bays above.
    for (const side of [-1, 1]) {
      box(root, paint.white, side * 3.45, y, -0.8, 0.16, 0.45, 18.8);
      for (let i = 0; i < 11; i++) {
        const z = -9.7 + i * 1.78;
        box(root, paint.white, side * 3.45, y + 0.95, z, 0.16, 1.45, 0.13);
      }
      box(root, paint.green, side * 3.49, y + 0.27, -0.8, 0.10, 0.09, 18.8);
    }
    // Recessed centre enclosure leaves visible open circulation and railings.
    box(root, paint.white, 0, y + 0.59, -4.6, 3.8, 1.62, 6.8);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        box(root, paint.glass, side * 1.913, y + 0.76, -7.15 + i * 1.26, 0.025, 0.77, 1.02);
      }
      for (let i = 0; i < 4; i++) {
        const z = -1.65 + i * 1.75;
        box(root, paint.deck, side * 2.35, y + 0.22, z, 1.3, 0.12, 0.48);
        box(root, paint.deck, side * 2.35, y + 0.52, z - 0.22, 1.3, 0.54, 0.10);
      }
    }
  }
  box(root, paint.white, 0, 3.49, -0.8, 7.45, 0.23, 20.5);
  box(root, paint.green, 0, 3.63, -0.8, 7.54, 0.12, 20.55);
  box(root, paint.white, 0, 5.63, -0.8, 7.6, 0.22, 20.7);
  box(root, paint.green, 0, 5.77, -0.8, 7.66, 0.12, 20.73);
  for (const side of [-1, 1]) {
    rails(root, side * 3.48, 1.41, 8.75, 10.2);
    rails(root, side * 3.50, 3.64, 6.2, 9.05);
    rails(root, side * 3.43, 1.4, -11.0, -9.6);
    for (const z of [-7.0, 3.6]) ring(root, side * 3.58, 4.44, z, side);
    // Black tire fenders at boarding positions.
    for (const z of [-8.1, 5.8]) {
      const tire = mesh(root, geo.ring, paint.dark, side * 4.0, 0.47, z, 1.0, 1.0, 0.9);
      tire.rotation.y = Math.PI / 2;
    }
  }
  // Front wheelhouse: stepped white sides, panoramic front glass and roof.
  box(root, paint.white, 0, 6.27, 5.50, 3.36, 0.97, 3.2);
  box(root, paint.glass, 0, 6.43, 7.115, 3.0, 0.58, 0.025);
  for (const side of [-1, 1]) {
    for (const z of [4.85, 6.18]) box(root, paint.glass, side * 1.693, 6.43, z, 0.026, 0.58, 1.12);
  }
  for (const x of [-0.55, 0.55]) box(root, paint.white, x, 6.43, 7.14, 0.085, 0.62, 0.04);
  box(root, paint.white, 0, 6.82, 5.50, 3.7, 0.15, 3.56);
  box(root, paint.darkGreen, 0, 6.08, -1.5, 1.35, 0.65, 1.15);
  box(root, paint.dark, 0, 6.5, -1.5, 1.25, 0.18, 1.03);
  rod(root, paint.white, [0, 5.83, 1.9], [0, 8.0, 1.9], 0.085);
  rod(root, paint.white, [-1.15, 7.50, 1.9], [1.15, 7.5, 1.9], 0.05);
  box(root, paint.white, 0, 7.23, 1.9, 1.1, 0.1, 0.26);
  mesh(root, geo.sphere, paint.red, -1.15, 7.53, 1.9, 0.12, 0.14, 0.12);
  mesh(root, geo.sphere, paint.green, 1.15, 7.53, 1.9, 0.12, 0.14, 0.12);
  // Foredeck bollards and anchor winch.
  for (const x of [-1.55, 1.55]) {
    rod(root, paint.dark, [x, 1.22, 10.55], [x, 1.67, 10.55], 0.13);
    box(root, paint.dark, x, 1.67, 10.55, 0.55, 0.10, 0.2);
  }
  box(root, paint.steel, 0, 1.47, 10.2, 0.9, 0.36, 0.8);
  return root;
}
function launch() {
  const root = new THREE.Group();
  hull(root, paint.navy, 12, 3.65, -0.58, 0.68, 0.63);
  const coaming = hull(root, paint.white, 11.96, 3.66, -0.015, 0.28, 0.97);
  coaming.position.y = 0.66;
  box(root, paint.deck, 0, 0.98, -2.5, 2.95, 0.12, 3.4);
  box(root, paint.white, 0, 1.38, 0.25, 2.7, 0.85, 5.3);
  box(root, paint.glass, 0, 1.99, 1.0, 2.58, 0.53, 2.8);
  // Sloped windshield and long side glass with pale pillars.
  const screen = box(root, paint.glass, 0, 2.01, 2.5, 2.60, 0.69, 0.06);
  screen.rotation.x = -0.38;
  box(root, paint.white, 0, 2.36, 0.87, 2.86, 0.15, 3.62);
  for (const side of [-1, 1]) {
    for (const z of [-0.41, 1.0, 2.33]) box(root, paint.white, side * 1.31, 2.01, z, 0.09, 0.65, 0.095);
    rails(root, side * 1.51, 1.05, -4.35, -2.3, paint.steel, 1.15);
    rod(root, paint.steel, [side * 1.5, 1.23, 2.75], [side * 0.35, 1.23, 5.4], 0.026);
    rod(root, paint.steel, [side * 1.5, 0.94, 2.75], [side * 1.5, 1.23, 2.75], 0.027);
    rod(root, paint.steel, [side * 0.35, 0.94, 5.4], [side * 0.35, 1.23, 5.4], 0.027);
  }
  box(root, paint.white, 0, 1.31, -3.35, 2.45, 0.62, 0.6);
  box(root, paint.navy, 0, 1.65, -3.38, 2.3, 0.12, 0.65);
  box(root, paint.white, 0, 0.73, -5.15, 2.6, 0.16, 1.1);
  rod(root, paint.steel, [0, 2.44, 0], [0, 3.1, -0.17], 0.038);
  box(root, paint.white, 0, 2.7, 0, 0.88, 0.12, 0.3);
  return root;
}
function workboat() {
  const root = new THREE.Group();
  hull(root, paint.dark, 18, 6.3, -1.15, 1.05, 0.76);
  const rim = hull(root, paint.red, 18.07, 6.36, -0.02, 0.24, 0.985);
  rim.position.y = 0.95;
  box(root, paint.deck, 0, 1.24, -0.75, 5.2, 0.12, 12.3);
  box(root, paint.white, 0, 2.03, 2.1, 4.25, 1.55, 5.4);
  box(root, paint.white, 0, 3.36, 2.8, 3.68, 1.16, 3.35);
  box(root, paint.glass, 0, 3.53, 4.49, 3.32, 0.66, 0.035);
  for (const x of [-1.09, 0, 1.09]) box(root, paint.white, x, 3.53, 4.515, 0.085, 0.70, 0.045);
  for (const side of [-1, 1]) {
    for (const z of [1.88, 3.28]) box(root, paint.glass, side * 1.854, 3.53, z, 0.035, 0.66, 1.13);
    box(root, paint.glass, side * 2.14, 2.31, 3.1, 0.035, 0.62, 1.36);
    box(root, paint.dark, side * 2.14, 1.99, 0.68, 0.035, 1.17, 0.69);
    rails(root, side * 2.58, 1.31, -6.6, -0.8, paint.steel, 1.5);
    for (const z of [-6.2, -3.1, 0, 3.1, 5.4]) {
      const tire = mesh(root, geo.ring, paint.dark, side * 3.20, 0.58, z, 1.2, 1.2, 1.2);
      tire.rotation.y = Math.PI / 2;
    }
    ring(root, side * 2.20, 2.37, -0.25, side);
  }
  box(root, paint.orange, 0, 4.04, 2.8, 4.05, 0.18, 3.73);
  box(root, paint.orange, -1.16, 3.44, -0.8, 0.75, 2.6, 0.93);
  box(root, paint.dark, -1.16, 4.78, -0.8, 0.8, 0.18, 1.0);
  rod(root, paint.steel, [0, 4.13, 2.2], [0, 6.0, 2.2], 0.065);
  rod(root, paint.steel, [-0.9, 5.55, 2.2], [0.9, 5.55, 2.2], 0.04);
  // Aft towing winch, cable drum, towing bitt and side utility storage.
  box(root, paint.steel, 0, 1.52, -3.25, 2.3, 0.48, 1.4);
  const drum = mesh(root, geo.cylinder, paint.dark, 0, 1.98, -3.25, 0.48, 1.65, 0.48);
  drum.rotation.z = Math.PI / 2;
  for (const x of [-0.87, 0.87]) {
    const end = mesh(root, geo.cylinder, paint.red, x, 1.98, -3.25, 0.62, 0.11, 0.62);
    end.rotation.z = Math.PI / 2;
    rod(root, paint.dark, [x, 1.32, -5.5], [x, 2.02, -5.5], 0.16);
  }
  rod(root, paint.dark, [-1.2, 1.89, -5.5], [1.2, 1.89, -5.5], 0.13);
  box(root, paint.orange, 1.85, 1.72, -1.5, 0.85, 0.8, 1.6);
  return root;
}

/** Each call returns an independent group; underlying geometry/materials are shared. */
export function buildBoat(kind: 'ferry' | 'launch' | 'workboat'): THREE.Group {
  const root = kind === 'ferry' ? ferry() : kind === 'launch' ? launch() : workboat();
  root.name = `harbour-${kind}`;
  root.userData = { kind, forwardAxis: '+Z', waterline: 0 };
  return root;
}

const clothes = ['#b6503f', '#4b728a', '#e4d8bb', '#556448', '#293d62', '#bf884b'];
const trousers = ['#26323a', '#384757', '#756f62', '#263c50', '#a3997f', '#40474a'];
const skin = ['#cf947c', '#b7775b', '#dca68d', '#c48770'];

/** The four directly named limb groups pivot at shoulder/hip. Animate rotation.x.
 * At rest every limb has zero rotation. All other root children are static meshes. */
export function buildPedestrian(style: number): THREE.Group {
  const index = ((Math.trunc(style) % clothes.length) + clothes.length) % clothes.length;
  const root = new THREE.Group(); root.name = `pedestrian-${index}`;
  const shirt = material(clothes[index]), pants = material(trousers[index]);
  const complexion = material(skin[index % skin.length]);
  const hair = material(index === 5 ? '#514031' : '#282622');
  const shoe = material(index % 3 === 0 ? '#d4d0c6' : '#292a2b');
  // Broad shoulders taper toward waist; a separate pelvis gives a readable silhouette.
  mesh(root, geo.taper, shirt, 0, 1.165, 0, 0.215, 0.46, 0.132);
  mesh(root, geo.sphere, pants, 0, 0.923, 0, 0.17, 0.12, 0.123);
  mesh(root, geo.cylinder, complexion, 0, 1.435, 0, 0.061, 0.11, 0.059);
  mesh(root, geo.sphere, complexion, 0, 1.569, 0.006, 0.115, 0.139, 0.108);
  mesh(root, geo.hair, hair, 0, 1.584, -0.006, 0.119, 0.125, 0.111);
  // Small forward nose and ears establish facing direction without texture assets.
  mesh(root, geo.sphere, complexion, 0, 1.567, 0.111, 0.024, 0.029, 0.028);
  for(const side of [-1,1]) {
    mesh(root,geo.sphere,material('#292d30'),side*.04,1.599,.104,.010,.012,.005);
    box(root,material('#a0aaa8'),side*.047,1.337,.135,.042,.032,.015);
  }
  if(index===1||index===3){mesh(root,geo.hair,material(index===1?'#3f5b6b':'#a97d54'),0,1.604,0,.124,.117,.119);box(root,material('#31434b'),0,1.63,.15,.18,.019,.14);}
  for (const side of [-1, 1]) {
    mesh(root, geo.sphere, complexion, side * 0.112, 1.565, 0.0, 0.020, 0.035, 0.024);
    const arm = new THREE.Group(); arm.name = side < 0 ? 'leftArm' : 'rightArm';
    arm.position.set(side * 0.233, 1.354, 0); root.add(arm);
    mesh(arm, geo.sphere, shirt, 0, -0.027, 0, 0.075, 0.087, 0.082);
    mesh(arm, geo.taper, shirt, side * 0.017, -0.105, 0, 0.072, 0.19, 0.072);
    rod(arm, complexion, [side * 0.024, -0.18, 0], [side * 0.038, -0.30, 0.005], 0.048);
    const elbow = new THREE.Group(); elbow.name = 'elbow';
    elbow.position.set(side * 0.038, -0.30, 0.005); arm.add(elbow);
    mesh(elbow, geo.sphere, complexion, 0, 0, 0, 0.050, 0.055, 0.051);
    rod(elbow, complexion, [0, -0.005, 0], [side * 0.010, -0.227, 0.045], 0.040);
    mesh(elbow, geo.sphere, complexion, side * 0.010, -0.257, 0.052, 0.040, 0.064, 0.032);
    if(side===1&&(index===0||index===5)){
      const bag=material(index===0?'#bc8962':'#476858');
      box(elbow,bag,.01,-.46,.05,.23,.27,.11);
      for(const x of [-.065,.085])rod(elbow,bag,[x,-.34,.05],[x,-.26,.05],.012);
      rod(elbow,bag,[-.065,-.26,.05],[.085,-.26,.05],.012);
    }
    const leg = new THREE.Group(); leg.name = side < 0 ? 'leftLeg' : 'rightLeg';
    leg.position.set(side * 0.093, 0.893, 0); root.add(leg);
    mesh(leg, geo.taper, pants, 0, -0.18, 0, 0.087, 0.36, 0.095);
    const knee = new THREE.Group(); knee.name = 'knee'; knee.position.y = -0.375; leg.add(knee);
    mesh(knee, geo.sphere, pants, 0, 0, 0, 0.069, 0.073, 0.073);
    mesh(knee, geo.taper, pants, 0, -0.183, 0, 0.066, 0.35, 0.073);
    mesh(knee, geo.cylinder, complexion, 0, -0.391, 0, 0.039, 0.09, 0.043);
    mesh(knee, geo.sphere, shoe, 0, -0.453, 0.061, 0.077, 0.065, 0.142);
    // Heel/sole touches y=0 in the rest pose, with toes projecting forward.
    box(knee, shoe, 0, -0.506, 0.060, 0.137, 0.024, 0.241);
    for(let lace=0;lace<3;lace++)box(knee,material('#dadbd2'),0,-.426,.068+lace*.027,.095,.013,.012);
  }
  if (index === 2 || index === 4) {
    box(root, material('#655044'), 0, 1.16, -0.168, 0.265, 0.32, 0.11);
    for (const x of [-0.115, 0.115]) box(root, material('#655044'), x, 1.22, 0.123, 0.025, 0.30, 0.021);
  }
  root.userData = { kind: 'pedestrian', forwardAxis: '+Z', height: 1.709, style: index };
  return root;
}
