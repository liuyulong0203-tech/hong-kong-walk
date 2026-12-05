import * as THREE from 'three';

/** Metres, ground at y=0, nose +Z. Passenger side is +X in the host's HK road convention. */
export type VehicleKind = 'sedan' | 'taxi' | 'suv' | 'bus' | 'tram';

type Point = [number, number, number];
const paintCache = new Map<number, THREE.MeshPhysicalMaterial>();
function paint(color: number) {
  let value = paintCache.get(color);
  if (!value) {
    value = new THREE.MeshPhysicalMaterial({ color, metalness: 0.48, roughness: 0.29, clearcoat: 0.85, clearcoatRoughness: 0.19 });
    value.name = `vehicle-paint-${color.toString(16)}`;
    paintCache.set(color, value);
  }
  return value;
}
function standard(name: string, color: number, roughness = 0.6, metalness = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.name = `vehicle-${name}`;
  return m;
}
const M = {
  tire: standard('tire', 0x171a1c, 0.88),
  rubber: standard('rubber', 0x242b2e, 0.75),
  dark: standard('interior', 0x202932, 0.82),
  seats: standard('seats', 0x304753, 0.91),
  transitSeats: standard('transit-seats', 0x593734, 0.85),
  chrome: standard('alloy', 0x9ca9ae, 0.24, 0.88),
  steel: standard('steel', 0x5c696f, 0.38, 0.75),
  silver: paint(0xaeb4b6),
  ivory: standard('tram-ivory', 0xe8e4cb, 0.48, 0.12),
  yellow: standard('rear-plate', 0xf3cb38, 0.38),
  white: standard('front-plate', 0xe6e9e4, 0.38),
  blackGlass: standard('display-backing', 0x101b20, 0.3, 0.2),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x6e969d, metalness: 0.05, roughness: 0.15, transparent: true, opacity: 0.53, depthWrite: false, side: THREE.DoubleSide }),
  head: new THREE.MeshStandardMaterial({ color: 0xe4f5fd, emissive: 0xbde8ff, emissiveIntensity: 0.35, roughness: 0.18 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x9b1820, emissive: 0xfa1928, emissiveIntensity: 0.28, roughness: 0.22 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffb835, emissive: 0xff9400, emissiveIntensity: 0.45, roughness: 0.3 }),
  skin: standard('passenger-silhouette', 0x897666, 0.95),
};
M.glass.name = 'vehicle-glazing'; M.head.name = 'vehicle-headlamp'; M.tail.name = 'vehicle-taillamp'; M.amber.name = 'vehicle-amber';

function mesh(g: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, p: Point = [0, 0, 0], name = '') {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...p); m.castShadow = true; m.receiveShadow = true;
  if (name) m.name = name;
  g.add(m); return m;
}
function box(g: THREE.Group, size: Point, p: Point, material: THREE.Material, name = '') {
  return mesh(g, new THREE.BoxGeometry(...size), material, p, name);
}
function rounded(g: THREE.Group, size: Point, p: Point, material: THREE.Material, radius = 0.045) {
  const [w, h, d] = size;
  const r = Math.min(radius, w / 3, h / 3, d / 3);
  // A bevelled rectangular extrusion keeps each broad panel planar for clean paint reflections.
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2 + r); s.lineTo(w / 2 - r, -h / 2 + r);
  s.lineTo(w / 2 - r, h / 2 - r); s.lineTo(-w / 2 + r, h / 2 - r); s.closePath();
  const geom = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, steps: 1, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1 });
  geom.translate(0, 0, -d / 2 + r);
  return mesh(g, geom, material, p);
}
function quad(g: THREE.Group, points: [Point, Point, Point, Point], material: THREE.Material) {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geom.setIndex([0, 1, 2, 0, 2, 3]); geom.computeVertexNormals();
  return mesh(g, geom, material);
}
function beam(g: THREE.Group, a: Point, b: Point, width: number, material: THREE.Material, thickness = width) {
  const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b), delta = bv.sub(av);
  const m = box(g, [width, thickness, delta.length()], [0, 0, 0], material);
  m.position.copy(av).addScaledVector(delta, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), delta.normalize());
  return m;
}
function cylinder(g: THREE.Group, r: number, depth: number, p: Point, material: THREE.Material, segments = 16) {
  return mesh(g, new THREE.CylinderGeometry(r, r, depth, segments), material, p);
}

/** Side elevation extrusion with genuine open wheel arches, rather than painted wheel discs. */
function archPanel(g: THREE.Group, length: number, width: number, low: number, top: number, wheels: number[], wheelY: number, archRadius: number, material: THREE.Material, x = 0, bevel = 0.045) {
  const half = length / 2, s = new THREE.Shape();
  s.moveTo(-half + 0.08, low);
  for (const z of [...wheels].sort((a, b) => a - b)) {
    s.lineTo(z - archRadius, low); s.lineTo(z - archRadius, wheelY);
    s.absarc(z, wheelY, archRadius, Math.PI, 0, true);
    s.lineTo(z + archRadius, low);
  }
  s.lineTo(half - 0.08, low); s.lineTo(half, low + 0.11);
  s.lineTo(half - 0.05, top - 0.1); s.lineTo(half - 0.28, top);
  s.lineTo(-half + 0.25, top); s.lineTo(-half + 0.025, top - 0.10);
  s.lineTo(-half, low + 0.13); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, steps: 1, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
  geo.translate(0, 0, -width / 2 + bevel); geo.rotateY(-Math.PI / 2);
  return mesh(g, geo, material, [x, 0, 0]);
}

function wheel(parent: THREE.Group, x: number, y: number, z: number, radius: number, width: number, transit = false) {
  const side = Math.sign(x);
  const g = new THREE.Group();
  g.name = `wheel-${side > 0 ? 'left' : 'right'}-${z.toFixed(2)}`;
  g.position.set(x, y, z); g.userData.rotationAxis = 'X'; g.userData.radius = radius;
  parent.add(g); x = 0; y = 0; z = 0;
  const profile = [
    [radius * 0.64, -width * 0.5], [radius * 0.86, -width * 0.5],
    [radius * 0.98, -width * 0.35], [radius, -width * 0.2],
    [radius, width * 0.2], [radius * 0.98, width * 0.35],
    [radius * 0.86, width * 0.5], [radius * 0.64, width * 0.5],
  ].map(([r, a]) => new THREE.Vector2(r, a));
  const tire = mesh(g, new THREE.LatheGeometry(profile, 20), M.tire, [x, y, z], 'tire');
  tire.rotation.z = Math.PI / 2;
  const inner = cylinder(g, radius * 0.66, width * 0.93, [x, y, z], M.dark, 20); inner.rotation.z = Math.PI / 2;
  const rimX = x + side * width * 0.51;
  const rim = cylinder(g, radius * 0.63, 0.025, [rimX, y, z], M.chrome, 20); rim.rotation.z = Math.PI / 2;
  const darkDisc = cylinder(g, radius * 0.50, 0.029, [rimX + side * 0.015, y, z], M.dark, 16); darkDisc.rotation.z = Math.PI / 2;
  const spokeCount = transit ? 8 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = i / spokeCount * Math.PI * 2;
    const sp = box(g, [0.042, radius * 0.48, transit ? 0.047 : 0.055], [rimX + side * 0.036, y + Math.cos(a) * radius * 0.28, z + Math.sin(a) * radius * 0.28], M.chrome);
    sp.rotation.x = a;
  }
  const hub = cylinder(g, radius * 0.21, transit ? 0.11 : 0.04, [rimX + side * 0.055, y, z], M.chrome, 12); hub.rotation.z = Math.PI / 2;
  if (transit) for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const lug = cylinder(g, 0.017, 0.018, [rimX + side * 0.075, y + Math.cos(a) * radius * 0.33, z + Math.sin(a) * radius * 0.33], M.steel, 6); lug.rotation.z = Math.PI / 2;
  }
}

function seat(g: THREE.Group, x: number, y: number, z: number, transit: boolean, occupant = false) {
  const w = transit ? 0.39 : 0.45;
  const mat = transit ? M.transitSeats : M.seats;
  box(g, [w, 0.10, 0.39], [x, y, z], mat);
  const back = rounded(g, [w, 0.5, 0.10], [x, y + 0.24, z - 0.18], mat, 0.025);
  back.rotation.x = -0.1;
  if (!transit) rounded(g, [0.23, 0.18, 0.12], [x, y + 0.56, z - 0.19], mat, 0.03);
  if (occupant) {
    const torso = mesh(g, new THREE.CylinderGeometry(0.115, 0.145, 0.32, 7), M.dark, [x, y + 0.27, z + 0.025]);
    torso.rotation.x = 0.08;
    mesh(g, new THREE.SphereGeometry(0.105, 8, 6), M.skin, [x, y + 0.51, z + 0.04]);
  }
}

const GLYPHS: Record<string, string[]> = {
  T: ['111', '010', '010', '010', '010'], A: ['010', '101', '111', '101', '101'],
  X: ['101', '101', '010', '101', '101'], I: ['111', '010', '010', '010', '111'],
  C: ['111', '100', '100', '100', '111'], E: ['111', '100', '110', '100', '111'],
  N: ['101', '111', '111', '111', '101'], R: ['110', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'], '8': ['111', '101', '111', '101', '111'],
  '2': ['111', '001', '111', '100', '111'], '1': ['010', '110', '010', '010', '111'],
  '0': ['111', '101', '101', '101', '111'],
};
/** Physical small dot-matrix signage; no canvas, image loading, fonts or DOM needed. */
function textFront(g: THREE.Group, text: string, center: Point, pixel: number, mat: THREE.Material, rear = false) {
  const width = (text.length * 4 - 1) * pixel;
  for (let c = 0; c < text.length; c++) {
    const rows = GLYPHS[text[c]]; if (!rows) continue;
    rows.forEach((row, iy) => [...row].forEach((on, ix) => {
      if (on === '1') box(g, [pixel * 0.78, pixel * 0.78, 0.012], [center[0] + (rear ? -1 : 1) * (-width / 2 + (c * 4 + ix + 0.5) * pixel), center[1] + (2 - iy) * pixel, center[2]], mat);
    }));
  }
}

function buildCar(kind: 'sedan' | 'taxi' | 'suv', color?: number) {
  const g = new THREE.Group(), suv = kind === 'suv', taxi = kind === 'taxi';
  const body = paint(taxi ? 0xa72229 : (color ?? (suv ? 0x323e45 : 0x4c6477)));
  const roof = taxi ? M.silver : body;
  const width = suv ? 1.92 : 1.80, length = suv ? 4.72 : 4.58;
  const wheelY = suv ? 0.365 : 0.323, wheelR = wheelY;
  const wheelZ = suv ? [-1.39, 1.44] : [-1.37, 1.36];
  const top = suv ? 1.075 : 0.94, roofY = suv ? 1.77 : 1.47;
  archPanel(g, length, width, suv ? 0.36 : 0.30, top, wheelZ, wheelY, wheelR + 0.065, body);
  box(g, [width * 0.72, 0.12, length * 0.79], [0, 0.36, 0], M.dark, 'undercarriage');
  for (const x of [-1, 1]) for (const z of wheelZ) wheel(g, x * (width / 2 - 0.04), wheelY, z, wheelR, suv ? 0.255 : 0.225);
  const xb = width / 2 - 0.12, xt = width / 2 - (suv ? 0.23 : 0.24);
  const zb = suv ? -1.82 : -1.44, zt = suv ? -1.39 : -0.93;
  const frontBase = suv ? 1.04 : 1.14, frontTop = suv ? 0.40 : 0.43;
  const glassLow = top + 0.07, glassHigh = roofY - 0.07;
  rounded(g, [xt * 2 + 0.08, 0.10, frontTop - zt + 0.13], [0, roofY - 0.04, (frontTop + zt) / 2], roof, 0.04);
  quad(g, [[-xb, glassLow, frontBase], [xb, glassLow, frontBase], [xt, glassHigh, frontTop], [-xt, glassHigh, frontTop]], M.glass);
  quad(g, [[xb, glassLow, zb], [-xb, glassLow, zb], [-xt, glassHigh, zt], [xt, glassHigh, zt]], M.glass);
  for (const side of [-1, 1]) {
    const b = side * xb, t = side * xt;
    quad(g, [[b, glassLow, zb + 0.06], [b, glassLow, -0.3], [t, glassHigh, -0.3], [t, glassHigh, zt + 0.04]], M.glass);
    quad(g, [[b, glassLow, -0.23], [b, glassLow, frontBase - 0.06], [t, glassHigh, frontTop - 0.045], [t, glassHigh, -0.23]], M.glass);
    beam(g, [b, top + 0.01, frontBase + 0.02], [t, roofY, frontTop + 0.04], 0.065, roof);
    beam(g, [b, top + 0.01, zb - 0.02], [t, roofY, zt - 0.02], suv ? 0.13 : 0.085, roof);
    beam(g, [b, top + 0.02, -0.265], [t, roofY - 0.02, -0.265], 0.064, M.rubber);
    beam(g, [b, glassLow - 0.02, zb], [b, glassLow - 0.02, frontBase], 0.026, M.chrome);
    const mirrorX = side * (width / 2 + 0.10);
    beam(g, [b, top + 0.13, frontBase - 0.1], [mirrorX, top + 0.18, frontBase - 0.20], 0.047, M.rubber);
    rounded(g, [0.22, 0.115, 0.16], [mirrorX, top + 0.18, frontBase - 0.22], body, 0.037);
    box(g, [0.16, 0.074, 0.013], [mirrorX, top + 0.18, frontBase - 0.307], M.chrome);
    for (const z of [-0.92, 0.20]) {
      rounded(g, [0.023, 0.027, 0.16], [side * (width / 2 + 0.005), top - 0.12, z], M.chrome, 0.006);
      // Door shut lines are physical narrow dark strips below each pillar.
      beam(g, [side * (width / 2 + 0.003), 0.45, z - 0.34], [side * (width / 2 + 0.003), top - 0.06, z - 0.34], 0.008, M.rubber);
    }
    box(g, [0.018, 0.035, 2.01], [side * (width / 2 + 0.008), 0.45, -0.02], suv ? M.rubber : M.chrome);
  }
  // A low interior floor, dashboard and occupied right-hand driver's seat remain visible through glass.
  box(g, [width * 0.77, 0.08, 2.42], [0, top - 0.25, -0.3], M.dark);
  for (const x of [-0.41, 0.41]) for (const z of [0.36, -0.83]) seat(g, x, top - (suv ? 0.06 : 0.17), z, false, x < 0 && z > 0);
  box(g, [width * 0.75, 0.12, 0.30], [0, top + 0.11, frontBase - 0.10], M.dark);
  const steering = mesh(g, new THREE.TorusGeometry(0.135, 0.016, 5, 14), M.rubber, [-0.4, top + 0.29, frontBase - 0.34]); steering.rotation.x = -0.48;
  for (const end of [-1, 1]) {
    const z = end * (length / 2 + 0.015);
    rounded(g, [width - 0.17, suv ? 0.17 : 0.13, 0.09], [0, 0.46, z], suv ? M.rubber : body, 0.03);
    rounded(g, [suv ? 0.66 : 0.51, 0.13, 0.022], [0, 0.69, z + end * 0.02], end > 0 ? M.blackGlass : body, 0.007);
    for (const side of [-1, 1]) {
      // Keep the lens face outside the rolled body panel, including the rear
      // haunch; otherwise its night emission is hidden behind opaque paint.
      rounded(g, [0.39, suv ? 0.145 : 0.105, 0.045], [side * (width / 2 - 0.32), top - 0.17, z - end * 0.006], end > 0 ? M.head : M.tail, 0.025);
      box(g, [0.048, 0.046, 0.023], [side * (width / 2 - 0.13), top - 0.17, z - end * 0.013], M.amber);
      if (suv && end > 0) rounded(g, [0.12, 0.075, 0.03], [side * 0.65, 0.48, z + 0.05], M.head, 0.016);
    }
    box(g, [0.33, 0.081, 0.018], [0, 0.49, z + end * 0.055], end > 0 ? M.white : M.yellow);
    for (let i = 0; i < 7; i++) box(g, [0.019, 0.044, 0.022], [(i - 3) * 0.037, 0.49, z + end * 0.066], M.dark);
  }
  for (let i = 0; i < 4; i++) box(g, [suv ? 0.57 : 0.43, 0.016, 0.031], [0, 0.652 + i * 0.029, length / 2 + 0.048], M.chrome);
  for (const side of [-1, 1]) beam(g, [side * 0.16, top + 0.076, frontBase + 0.015], [side * 0.55, top + 0.17, frontBase - 0.11], 0.011, M.rubber);
  if (suv) {
    for (const x of [-0.66, 0.66]) {
      beam(g, [x, roofY + 0.06, -1.28], [x, roofY + 0.06, 0.32], 0.041, M.steel);
      for (const z of [-1.17, 0.22]) box(g, [0.06, 0.09, 0.08], [x, roofY + 0.015, z], M.rubber);
    }
    rounded(g, [1.38, 0.07, 0.24], [0, roofY - 0.06, zt - 0.06], body, 0.025);
  }
  if (taxi) {
    rounded(g, [0.50, 0.19, 0.24], [0, roofY + 0.125, -0.28], M.ivory, 0.025);
    textFront(g, 'TAXI', [0, roofY + 0.125, -0.151], 0.025, M.tail);
    textFront(g, 'TAXI', [0, roofY + 0.125, -0.409], 0.025, M.tail, true);
    // White taxi door badge, distinctive beside the red lower body and silver cabin.
    for (const side of [-1, 1]) box(g, [0.013, 0.14, 0.36], [side * (width / 2 + 0.017), top - 0.22, 0.10], M.ivory);
  }
  g.userData.nominalDimensions = { width, height: roofY, length };
  return g;
}

function transitDoor(g: THREE.Group, z: number, width: number, bottom: number, height: number, x: number, frame: THREE.Material) {
  box(g, [0.026, height, width], [x, bottom + height / 2, z], M.blackGlass);
  for (const leaf of [-1, 1]) {
    box(g, [0.032, height - 0.22, width / 2 - 0.065], [x + 0.016, bottom + height / 2 + 0.04, z + leaf * width / 4], M.glass);
    box(g, [0.037, height, 0.034], [x + 0.035, bottom + height / 2, z + leaf * width / 2], frame);
  }
  box(g, [0.04, height, 0.035], [x + 0.038, bottom + height / 2, z], frame);
  for (const y of [bottom, bottom + height]) box(g, [0.04, 0.043, width], [x + 0.038, y, z], frame);
  for (const step of [0, 1]) box(g, [0.17, 0.045, width - 0.10], [x - 0.02 - step * 0.12, bottom + step * 0.115, z], M.steel);
}

function buildBus(color?: number) {
  const g = new THREE.Group(), body = paint(color ?? 0xb69b67), w = 2.50, halfL = 5.75;
  const axles = [-3.54, -2.20, 3.65], wheelY = 0.50;
  for (const side of [-1, 1]) {
    archPanel(g, halfL * 2 - 0.13, 0.10, 0.45, 1.39, axles, wheelY, 0.57, body, side * (w / 2 - 0.06), 0.023);
    for (const z of axles) wheel(g, side * 1.15, wheelY, z, 0.50, 0.29, true);
    box(g, [0.09, 0.27, 10.96], [side * 1.19, 2.42, -0.04], body);
    box(g, [0.11, 0.10, 10.99], [side * 1.20, 3.99, -0.04], body);
    for (const y of [1.43, 2.31, 2.62, 3.94]) box(g, [0.105, 0.045, 11.02], [side * 1.207, y, -0.04], M.rubber);
    for (const [bottom, height] of [[1.49, 0.76], [2.71, 1.16]]) {
      for (let i = 0; i < 8; i++) {
        const z = -4.81 + i * 1.34;
        // Door openings interrupt the lower passenger-side glazing.
        if (side === 1 && bottom < 2 && (i === 4 || i === 7)) continue;
        box(g, [0.020, height, 1.21], [side * 1.247, bottom + height / 2, z], M.glass);
      }
      for (let i = 0; i <= 8; i++) box(g, [0.08, height + 0.1, 0.074], [side * 1.211, bottom + height / 2, -5.48 + i * 1.34], M.rubber);
    }
    box(g, [0.019, 0.052, 10.7], [side * 1.255, 1.08, -0.15], M.ivory);
    for (const z of [-5.12, -1.25, 2.34, 5.23]) box(g, [0.025, 0.065, 0.13], [side * 1.257, 0.66, z], M.amber);
    for (let i = 0; i < 8; i++) box(g, [0.024, 0.029, 1.02], [side * 1.256, 0.86 + i * 0.065, -4.78], M.rubber);
  }
  rounded(g, [2.49, 0.17, 11.43], [0, 4.12, -0.03], body, 0.055);
  rounded(g, [1.59, 0.24, 2.67], [0, 4.305, -2.25], M.silver, 0.045);
  for (let i = 0; i < 10; i++) box(g, [1.32, 0.021, 0.025], [0, 4.435, -3.20 + i * 0.21], M.steel);
  for (const y of [0.76, 2.54]) {
    box(g, [2.32, 0.105, 10.89], [0, y, -0.02], M.dark);
    for (let row = 0; row < 8; row++) for (const side of [-1, 1]) {
      const z = -4.52 + row * 1.1;
      seat(g, side * 0.79, y + 0.27, z, true, (row + (side > 0 ? 1 : 0)) % 4 === 0);
      if (row % 2 === 0) seat(g, side * 0.35, y + 0.27, z, true);
    }
    for (const x of [-0.28, 0.28]) beam(g, [x, y + 0.22, 0.2], [x, y + 1.08, 0.2], 0.024, M.chrome);
  }
  transitDoor(g, 4.60, 1.16, 0.36, 1.98, 1.264, M.rubber);
  transitDoor(g, 0.55, 1.16, 0.36, 1.98, 1.264, M.rubber);
  for (const end of [-1, 1]) {
    const z = end * halfL;
    rounded(g, [2.42, 0.72, 0.18], [0, 0.93, z - end * 0.075], body, 0.055);
    rounded(g, [2.39, 0.27, 0.17], [0, 2.47, z - end * 0.06], body, 0.04);
    box(g, [2.30, 0.11, 0.17], [0, 4.0, z - end * 0.035], body);
    for (const y of [1.82, 3.33]) rounded(g, [2.29, y < 2 ? 1.00 : 1.17, 0.055], [0, y, z + end * 0.018], M.glass, 0.024);
    for (const x of [-1.18, 1.18]) box(g, [0.13, 3.36, 0.15], [x, 2.31, z - end * 0.065], body);
    rounded(g, [2.31, 0.18, 0.17], [0, 0.46, z + end * 0.018], M.rubber, 0.04);
    box(g, [0.49, 0.13, 0.024], [0, 0.64, z + end * 0.084], end > 0 ? M.white : M.yellow);
    for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
      const lamp = cylinder(g, 0.073, 0.045, [side * (0.82 + i * 0.18), 0.88, z + end * 0.041], end > 0 ? M.head : M.tail, 12); lamp.rotation.x = Math.PI / 2;
    }
    rounded(g, [2.06, 0.30, 0.039], [0, 2.64, z + end * 0.054], M.blackGlass, 0.014);
    textFront(g, end > 0 ? 'CENTRAL 88' : '88', [0, 2.64, z + end * 0.079], 0.041, M.amber, end < 0);
  }
  for (const side of [-1, 1]) {
    beam(g, [side * 1.17, 2.30, 5.45], [side * 1.52, 2.3, 5.92], 0.045, M.rubber);
    rounded(g, [0.16, 0.34, 0.14], [side * 1.54, 2.12, 5.91], M.rubber, 0.03);
    box(g, [0.112, 0.27, 0.019], [side * 1.54, 2.12, 5.825], M.chrome);
    beam(g, [side * 0.15, 1.37, 5.81], [side * 0.79, 1.83, 5.81], 0.024, M.rubber);
  }
  box(g, [1.22, 0.18, 0.47], [-0.45, 1.19, 5.08], M.dark);
  seat(g, -0.65, 1.05, 4.59, true, true);
  const steering = mesh(g, new THREE.TorusGeometry(0.18, 0.019, 5, 14), M.rubber, [-0.65, 1.48, 4.93]); steering.rotation.x = -0.6;
  g.userData.nominalDimensions = { width: w, height: 4.44, length: 11.5 };
  return g;
}

function buildTram(color?: number) {
  const g = new THREE.Group(), body = paint(color ?? 0x24574a), halfL = 4.6, w = 1.85;
  box(g, [1.40, 0.25, 7.50], [0, 0.36, 0], M.dark);
  for (const side of [-1, 1]) for (const z of [-2.44, 2.44]) wheel(g, side * 0.70, 0.30, z, 0.30, 0.16, true);
  for (const y of [0.61, 2.42]) rounded(g, [1.82, 0.13, 9.06], [0, y, 0], M.dark, 0.04);
  rounded(g, [1.92, 0.15, 9.27], [0, 4.075, 0], M.ivory, 0.055);
  rounded(g, [1.77, 0.08, 8.97], [0, 4.178, 0], M.steel, 0.025);
  for (const side of [-1, 1]) {
    box(g, [0.10, 0.67, 8.9], [side * 0.87, 1.04, 0], body);
    box(g, [0.12, 0.32, 8.98], [side * 0.872, 2.50, 0], body);
    for (const y of [1.43, 2.27, 2.73, 3.94]) box(g, [0.085, 0.075, 8.99], [side * 0.93, y, 0], M.ivory);
    for (const deck of [0, 1]) {
      const low = deck ? 2.81 : 1.5, high = deck ? 3.87 : 2.20;
      for (let bay = 0; bay < 10; bay++) {
        const z = -4.0 + bay * 0.89;
        const open = deck === 1 && bay % 3 === 1;
        box(g, [0.018, high - low - (open ? 0.16 : 0), 0.76], [side * 0.935, (high + low) / 2 - (open ? 0.08 : 0), z], M.glass);
        box(g, [0.09, 0.032, 0.78], [side * 0.95, high - (open ? 0.35 : 0.26), z], M.ivory);
        if (deck) box(g, [0.022, 0.14, 0.78], [side * 0.94, high - 0.075, z], M.glass);
      }
      for (let bay = 0; bay <= 10; bay++) box(g, [0.10, high - low + 0.15, 0.07], [side * 0.912, (high + low) / 2, -4.445 + bay * 0.89], M.ivory);
    }
    box(g, [0.027, 0.038, 8.92], [side * 0.947, 0.81, 0], M.ivory);
    for (let row = 0; row < 8; row++) for (const floor of [0.65, 2.49]) seat(g, side * 0.51, floor + 0.18, -3.30 + row * 0.88, true, (row + (side < 0 ? 1 : 0)) % 5 === 0);
  }
  // Traditional Hong Kong tram boarding/alighting portals at the two passenger-side ends.
  transitDoor(g, -3.86, 0.84, 0.36, 1.93, 0.965, M.ivory);
  transitDoor(g, 3.86, 0.84, 0.36, 1.93, 0.965, M.ivory);
  for (const end of [-1, 1]) {
    const z = end * halfL;
    rounded(g, [1.82, 0.78, 0.16], [0, 1.06, z - end * 0.025], body, 0.055);
    rounded(g, [1.82, 0.39, 0.15], [0, 2.5, z - end * 0.022], body, 0.055);
    rounded(g, [1.84, 0.15, 0.15], [0, 3.98, z - end * 0.017], M.ivory, 0.03);
    for (const y of [1.84, 3.32]) {
      const height = y < 2 ? 0.79 : 1.06;
      rounded(g, [1.65, height, 0.03], [0, y, z + end * 0.059], M.glass, 0.007);
      for (const x of [-0.83, -0.28, 0.28, 0.83]) box(g, [0.048, height + 0.09, 0.10], [x, y, z + end * 0.019], M.ivory);
      box(g, [1.69, 0.055, 0.10], [0, y - height / 2, z + end * 0.02], M.ivory);
    }
    box(g, [0.70, 0.24, 0.026], [0, 2.49, z + end * 0.07], M.blackGlass);
    textFront(g, '120', [0, 2.49, z + end * 0.09], 0.04, M.ivory, end < 0);
    box(g, [1.64, 0.17, 0.026], [0, 3.79, z + end * 0.079], M.blackGlass);
    textFront(g, 'CENTRAL', [0, 3.79, z + end * 0.10], 0.025, M.ivory, end < 0);
    for (const x of [-0.57, 0.57]) {
      const bezel = cylinder(g, 0.10, 0.065, [x, 1.04, z + end * 0.095], M.chrome, 16); bezel.rotation.x = Math.PI / 2;
      const lamp = cylinder(g, 0.072, 0.07, [x, 1.04, z + end * 0.108], end > 0 ? M.head : M.tail, 14); lamp.rotation.x = Math.PI / 2;
    }
    rounded(g, [1.84, 0.19, 0.21], [0, 0.55, z + end * 0.051], M.rubber, 0.038);
    box(g, [0.62, 0.19, 0.28], [0, 0.45, z + end * 0.14], M.steel);
    beam(g, [-0.2, 1.47, z + end * 0.09], [0.24, 1.92, z + end * 0.09], 0.014, M.rubber);
  }
  // Roof ventilators and sprung rearward trolley pole, not a modern pantograph.
  for (const z of [-2.4, -0.7, 1.1, 2.8]) rounded(g, [0.67, 0.13, 0.50], [0, 4.265, z], M.ivory, 0.038);
  cylinder(g, 0.20, 0.13, [0, 4.26, 0.65], M.steel, 16);
  beam(g, [0, 4.31, 0.65], [0, 5.63, -2.78], 0.046, M.steel);
  beam(g, [0.12, 4.25, 0.38], [0.09, 4.68, -0.23], 0.022, M.rubber);
  beam(g, [-0.12, 4.25, 0.38], [-0.09, 4.68, -0.23], 0.022, M.rubber);
  const contact = cylinder(g, 0.083, 0.048, [0, 5.64, -2.81], M.chrome, 12); contact.rotation.z = Math.PI / 2;
  beam(g, [0, 5.62, -2.85], [0, 3.95, -4.27], 0.012, M.rubber);
  g.userData.nominalDimensions = { width: w, height: 4.22, length: 9.2, trolleyHeight: 5.73 };
  return g;
}

/** Build once per kind/color, then merge each material and instance in the traffic system. */
export function buildVehicle(kind: VehicleKind, color?: number): THREE.Group {
  const group = kind === 'bus' ? buildBus(color) : kind === 'tram' ? buildTram(color) : buildCar(kind, color);
  group.name = `hk-${kind}`; group.userData.kind = kind; group.userData.forward = '+Z'; group.userData.passengerSide = '+X';
  group.updateMatrixWorld(true);
  return group;
}
