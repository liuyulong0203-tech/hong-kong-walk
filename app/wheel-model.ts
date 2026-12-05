import * as T from 'three';

/** Official overall height/count: 60 m / 42 gondolas. Structural detail is a visual reconstruction. */
export interface ObservationWheelOptions { height?: number; cabins?: number; }
type P = [number, number, number];
function standard(name: string, color: number, roughness = 0.55, metalness = 0.1) {
  return new T.MeshStandardMaterial({ name: `hkow-${name}`, color, roughness, metalness });
}
const M = {
  white: standard('white-painted-steel', 0xe1e5e2, 0.46, 0.30),
  red: new T.MeshPhysicalMaterial({ name: 'hkow-red-enamel', color: 0xa8142a, roughness: 0.28, metalness: 0.34, clearcoat: 0.82, clearcoatRoughness: 0.18 }),
  silver: standard('galvanized-metal', 0x949fa2, 0.42, 0.78),
  charcoal: standard('mechanical-dark-metal', 0x35434a, 0.57, 0.62),
  rubber: standard('rubber-seal', 0x253034, 0.83, 0.02),
  floor: standard('platform-deck', 0x949d99, 0.92, 0.08),
  concrete: standard('concrete-foundation', 0xb6b7ab, 0.96, 0),
  seat: standard('cabin-seat', 0x75827f, 0.81, 0.03),
  badge: standard('neutral-white-hub-badge', 0xf3f1e8, 0.50, 0.08),
  glass: new T.MeshPhysicalMaterial({ name: 'hkow-blue-grey-glazing', color: 0x809da4, metalness: 0.07, roughness: 0.14, clearcoat: 0.8, transparent: true, opacity: 0.57, depthWrite: false, side: T.DoubleSide }),
};
// These are single planar panes. One double-sided pass avoids redundant back/front draw calls.
M.glass.forceSinglePass = true;
const cube = new T.BoxGeometry(1, 1, 1);
const smallCylinder = new T.CylinderGeometry(1, 1, 1, 8);
const mediumCylinder = new T.CylinderGeometry(1, 1, 1, 16);
const largeCylinder = new T.CylinderGeometry(1, 1, 1, 48);
const taperedLeg = new T.CylinderGeometry(0.48, 0.67, 1, 20);
const geometryCache = new Map<string, T.BufferGeometry>();
function cached(key: string, build: () => T.BufferGeometry) {
  let geo = geometryCache.get(key); if (!geo) { geo = build(); geometryCache.set(key, geo); } return geo;
}
function add(g: T.Group, geometry: T.BufferGeometry, material: T.Material, position: P, scale: P = [1, 1, 1], name = '') {
  const mesh = new T.Mesh(geometry, material); mesh.position.set(...position); mesh.scale.set(...scale); mesh.name = name;
  // Standard shadow maps treat alpha-blended panes as opaque; leave their shadows to the frames.
  mesh.castShadow = !material.transparent; mesh.receiveShadow = !material.transparent;
  g.add(mesh); return mesh;
}
function box(g: T.Group, position: P, size: P, material: T.Material, name = '') { return add(g, cube, material, position, size, name); }
function cylinder(g: T.Group, position: P, radius: number, height: number, material: T.Material, name = '') {
  return add(g, radius > 1 ? largeCylinder : radius > 0.14 ? mediumCylinder : smallCylinder, material, position, [radius, height, radius], name);
}
function tube(g: T.Group, a: P, b: P, radius: number, material = M.white, name = '') {
  const av = new T.Vector3(...a), delta = new T.Vector3(...b).sub(av), mesh = cylinder(g, [0, 0, 0], radius, delta.length(), material, name);
  mesh.position.copy(av).addScaledVector(delta, 0.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()); return mesh;
}
function ring(g: T.Group, radius: number, tubeRadius: number, z: number, material: T.Material, name: string, y = 31.8) {
  const geo = cached(`ring-${radius}-${tubeRadius}`, () => new T.TorusGeometry(radius, tubeRadius, tubeRadius > 0.10 ? 8 : 6, 168));
  return add(g, geo, material, [0, y, z], [1, 1, 1], name);
}
function rounded(g: T.Group, size: P, position: P, material: T.Material, r = 0.08, name = '') {
  const [w, h, d] = size, radius = Math.min(r, w / 3, h / 3, d / 3);
  const geo = cached(`rounded-${w}-${h}-${d}-${radius}`, () => {
    const s = new T.Shape(); s.moveTo(-w / 2 + radius, -h / 2 + radius); s.lineTo(w / 2 - radius, -h / 2 + radius);
    s.lineTo(w / 2 - radius, h / 2 - radius); s.lineTo(-w / 2 + radius, h / 2 - radius); s.closePath();
    const e = new T.ExtrudeGeometry(s, { depth: d - 2 * radius, steps: 1, bevelEnabled: true, bevelSize: radius, bevelThickness: radius, bevelSegments: 3 });
    e.translate(0, 0, -d / 2 + radius); return e;
  });
  return add(g, geo, material, position, [1, 1, 1], name);
}
function roundedPane(width: number, height: number, radius: number) {
  return cached(`pane-${width}-${height}-${radius}`, () => {
    const x = width / 2, y = height / 2, r = radius, s = new T.Shape();
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
    s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); s.closePath();
    return new T.ShapeGeometry(s, 6);
  });
}

/** Each clone remains upright in world coordinates. Local y=0 is the cabin floor underside. */
function cabinTemplate() {
  const g = new T.Group(); g.name = 'red-enclosed-gondola-template';
  rounded(g, [2.32, 0.16, 1.82], [0, 0.08, 0], M.charcoal, 0.045, 'gondola-floor-pan');
  rounded(g, [2.43, 0.47, 1.97], [0, 0.335, 0], M.red, 0.12, 'rounded-red-lower-body');
  rounded(g, [2.50, 0.35, 2.05], [0, 2.18, 0], M.red, 0.11, 'rounded-red-roof');
  rounded(g, [2.23, 0.10, 1.79], [0, 2.38, 0], M.red, 0.03, 'roof-cap');
  for (const z of [-0.99, 0.99]) {
    const pane = add(g, roundedPane(2.24, 1.43, 0.16), M.glass, [0, 1.29, z], [1, 1, 1], z > 0 ? 'front-door-glazing' : 'rear-glazing');
    if (z < 0) pane.rotation.y = Math.PI;
    box(g, [0, 0.605, z + Math.sign(z) * 0.013], [2.18, 0.075, 0.035], M.white, 'white-window-belt');
    box(g, [0, 1.99, z], [2.20, 0.055, 0.07], M.rubber, 'upper-window-seal');
    for (const x of z > 0 ? [-0.033, 0.033] : [0]) box(g, [x, 1.31, z + Math.sign(z) * 0.022], [0.032, 1.36, 0.036], M.white, 'door-and-window-mullion');
  }
  for (const side of [-1, 1]) {
    const pane = add(g, roundedPane(1.76, 1.40, 0.14), M.glass, [side * 1.17, 1.30, 0], [1, 1, 1], 'side-glazing'); pane.rotation.y = side * Math.PI / 2;
    box(g, [side * 1.185, 0.605, 0], [0.032, 0.075, 1.72], M.white);
    box(g, [side * 1.186, 1.29, 0], [0.037, 1.36, 0.035], M.white, 'side-window-mullion');
    for (const z of [-0.865, 0.865]) tube(g, [side * 1.125, 0.51, z], [side * 1.125, 2.09, z], 0.062, M.red, 'red-rounded-corner-post');
    rounded(g, [0.40, 0.115, 1.33], [side * 0.75, 0.60, 0], M.seat, 0.028, 'interior-bench');
    rounded(g, [0.095, 0.42, 1.36], [side * 0.945, 0.87, 0], M.seat, 0.022, 'bench-backrest');
  }
  for (const x of [-0.15, 0.15]) tube(g, [x, 1.12, 1.037], [x, 1.40, 1.037], 0.014, M.silver, 'door-handle');
  rounded(g, [0.48, 0.13, 0.48], [0, 2.485, 0], M.white, 0.035, 'roof-ventilator');
  for (let i = 0; i < 5; i++) box(g, [-0.15 + i * 0.075, 2.558, 0], [0.024, 0.012, 0.32], M.charcoal, 'ventilator-slats');
  // Suspension is deliberately vertical, independent of the attachment angle around the wheel.
  for (const z of [-0.73, 0.73]) {
    tube(g, [-0.54, 2.32, z], [0, 3.0, z], 0.052, M.white, 'suspension-yoke');
    tube(g, [0.54, 2.32, z], [0, 3.0, z], 0.052, M.white, 'suspension-yoke');
  }
  const bearing = cylinder(g, [0, 3.0, 0], 0.13, 1.91, M.charcoal, 'gondola-bearing-sleeve'); bearing.rotation.x = Math.PI / 2;
  return g;
}

function buildLegs(centerY: number) {
  const g = new T.Group(); g.name = 'white-A-frame-supports';
  for (const front of [-1, 1]) for (const side of [-1, 1]) {
    const foot: P = [side * 10.8, 0.47, front * 5.0], head: P = [side * 0.78, centerY - 0.25, front * 1.95];
    box(g, [foot[0], 0.225, foot[2]], [3.45, 0.45, 2.72], M.concrete, 'concrete-leg-footing');
    box(g, [foot[0], 0.49, foot[2]], [1.56, 0.13, 1.72], M.silver, 'steel-base-plate');
    const a = new T.Vector3(...foot), delta = new T.Vector3(...head).sub(a);
    const leg = add(g, taperedLeg, M.white, [0, 0, 0], [1, delta.length(), 1], 'tapered-white-A-leg');
    leg.position.copy(a).addScaledVector(delta, 0.5); leg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    for (const dx of [-0.53, 0.53]) for (const dz of [-0.62, 0.62]) cylinder(g, [foot[0] + dx, 0.61, foot[2] + dz], 0.075, 0.12, M.charcoal, 'foundation-anchor-bolt');
    tube(g, [side * 10.05, 2.8, front * 4.8], [side * 3.9, 19.8, front * 2.80], 0.12, M.white, 'A-leg-secondary-stiffener');
  }
  for (const z of [-3.9, 3.9]) tube(g, [-8.05, 8.5, z], [8.05, 8.5, z], 0.18, M.white, 'A-frame-cross-tie');
  for (const side of [-1, 1]) tube(g, [side * 10.8, 0.80, -5], [side * 10.8, 0.80, 5], 0.16, M.white, 'support-base-longitudinal-tie');
  const axle = cylinder(g, [0, centerY, 0], 0.68, 6.45, M.silver, 'main-horizontal-axle'); axle.rotation.x = Math.PI / 2;
  for (const z of [-2.02, 2.02]) {
    const housing = cylinder(g, [0, centerY, z], 1.24, 0.72, M.white, 'main-bearing-housing'); housing.rotation.x = Math.PI / 2;
    box(g, [0, centerY - 1.05, z], [2.75, 0.62, 1.08], M.white, 'hub-bearing-saddle');
  }
  return g;
}

function hubEmblems(centerY: number) {
  const g = new T.Group(); g.name = 'neutral-central-hub-emblems';
  for (const side of [-1, 1]) {
    const z = side * 3.18;
    const disc = cylinder(g, [0, centerY, z], 2.53, 0.18, M.badge, 'round-white-hub-badge'); disc.rotation.x = Math.PI / 2;
    ring(g, 2.55, 0.048, z + side * 0.095, M.silver, 'hub-badge-rim', centerY);
    ring(g, 2.40, 0.023, z + side * 0.102, M.red, 'red-badge-pinstripe', centerY);
    // Neutral raised "HK" monogram, not an unverified or date-dependent sponsor logo.
    const strokes = [
      [-1.35, -0.92, -1.35, 0.92], [-0.42, -0.92, -0.42, 0.92], [-1.35, 0, -0.42, 0],
      [0.31, -0.92, 0.31, 0.92], [0.31, -0.04, 1.38, 0.92], [0.65, 0.28, 1.42, -0.92],
    ];
    for (const [x1, y1, x2, y2] of strokes) {
      const mirror = side > 0 ? 1 : -1, ax = x1 * mirror, bx = x2 * mirror;
      const letter = box(g, [(ax + bx) / 2, centerY + (y1 + y2) / 2, z + side * 0.111], [Math.hypot(bx - ax, y2 - y1), 0.15, 0.023], M.red, 'neutral-HK-monogram-stroke'); letter.rotation.z = Math.atan2(y2 - y1, bx - ax);
    }
  }
  return g;
}

function boardingPlatform() {
  const g = new T.Group(); g.name = 'boarding-platform';
  box(g, [0, 0.49, 3.55], [12.5, 0.98, 6.0], M.concrete, 'boarding-platform-base');
  box(g, [0, 0.985, 3.55], [12.65, 0.03, 6.12], M.floor, 'boarding-deck-at-one-metre');
  for (let step = 0; step < 5; step++) {
    const h = (step + 1) * 0.20;
    box(g, [0, h / 2, 8.06 - step * 0.34], [3.4, h, 0.36], M.floor, 'boarding-access-step');
    box(g, [0, h - 0.006, 8.20 - step * 0.34], [3.35, 0.022, 0.025], M.white, 'stair-nosing');
  }
  for (const x of [-6.08, 6.08]) {
    tube(g, [x, 2.10, 0.68], [x, 2.10, 6.40], 0.042, M.white, 'platform-side-handrail');
    for (let z = 0.75; z < 6.5; z += 1.1) tube(g, [x, 1.0, z], [x, 2.1, z], 0.030, M.white, 'platform-railing-post');
    tube(g, [x, 1.53, 0.68], [x, 1.53, 6.40], 0.024, M.white);
  }
  for (const side of [-1, 1]) {
    const a = side * 1.84, b = side * 6.08;
    for (const z of [0.71, 6.39]) {
      tube(g, [a, 2.1, z], [b, 2.1, z], 0.037, M.white, 'queue-rail-with-central-opening');
      for (let i = 0; i < 5; i++) tube(g, [a + (b - a) * i / 4, 1.0, z], [a + (b - a) * i / 4, 2.1, z], 0.027, M.white);
    }
    tube(g, [side * 1.80, 1.16, 8.18], [side * 1.80, 2.1, 6.70], 0.035, M.white, 'stair-handrail');
    box(g, [side * 4.75, 1.30, 2.45], [0.75, 0.60, 1.05], M.white, 'boarding-equipment-cabinet');
  }
  return g;
}

/** All meshes are ordinary editable Mesh objects with exactly one material per mesh. */
export function buildObservationWheel(options: ObservationWheelOptions = {}): T.Group {
  const height = options.height ?? 60, cabins = options.cabins ?? 42;
  if (!Number.isFinite(height) || height <= 0) throw new RangeError('height must be a positive number');
  if (!Number.isInteger(cabins) || cabins < 12 || cabins > 72) throw new RangeError('cabins must be an integer from 12 to 72');
  const g = new T.Group(); g.name = 'hong-kong-observation-wheel';
  const centerY = 31.8, outerR = 28.05, cabinR = 27.8, halfDepth = 1.62, step = Math.PI * 2 / cabins;
  const polar = (radius: number, angle: number, z: number): P => [radius * Math.cos(angle), centerY + radius * Math.sin(angle), z];
  g.add(buildLegs(centerY));
  const wheel = new T.Group(); wheel.name = 'double-plane-white-steel-wheel'; g.add(wheel);
  for (const side of [-1, 1]) {
    const z = side * halfDepth;
    ring(wheel, outerR, 0.15, side * 1.80, M.red, 'continuous-red-outer-rim');
    ring(wheel, 27.74, 0.092, z, M.white, 'outer-white-steel-chord');
    ring(wheel, 25.78, 0.092, z, M.white, 'inner-white-steel-chord');
    ring(wheel, 13.70, 0.041, z * 0.78, M.white, 'intermediate-spoke-tie-ring');
    const hub = cylinder(wheel, [0, centerY, z * 0.65], 1.50, 0.38, M.white, 'spoke-hub-disc'); hub.rotation.x = Math.PI / 2;
    for (let i = 0; i < cabins; i++) {
      const a = -Math.PI / 2 + i * step, next = a + step;
      const outer = polar(27.74, a, z), inner = polar(25.78, a, z), nextInner = polar(25.78, next, z);
      tube(wheel, inner, polar(27.74, next, z), 0.047, M.white, 'outer-ring-crossed-diagonal');
      tube(wheel, outer, nextInner, 0.047, M.white, 'outer-ring-crossed-diagonal');
      tube(wheel, inner, outer, 0.060, M.white, 'radial-rim-rib');
      tube(wheel, polar(1.38, a, side * 0.95), inner, 0.054, M.white, 'primary-white-spoke');
      tube(wheel, polar(13.70, a - step * 0.5, z * 0.78), inner, 0.037, M.white, 'branched-triangular-spoke');
      tube(wheel, polar(13.70, a + step * 0.5, z * 0.78), inner, 0.037, M.white, 'branched-triangular-spoke');
      if (i % 2 === 0) tube(wheel, polar(1.38, a + step * 3, side * 0.95), polar(13.70, a, z * 0.78), 0.032, M.white, 'crossed-inner-spoke');
    }
  }
  const pods = new T.Group(); pods.name = 'upright-red-gondolas'; g.add(pods); const prototype = cabinTemplate();
  for (let i = 0; i < cabins; i++) {
    const a = -Math.PI / 2 + i * step, p = polar(cabinR, a, 0), next = a + step;
    tube(wheel, polar(cabinR, a, -1.80), polar(cabinR, a, 1.80), 0.083, M.silver, 'gondola-cross-axle');
    tube(wheel, polar(25.78, a, -halfDepth), polar(27.74, next, halfDepth), 0.043, M.white, 'depth-cross-brace');
    tube(wheel, polar(27.74, a, -halfDepth), polar(25.78, next, halfDepth), 0.043, M.white, 'depth-cross-brace');
    const cabin = prototype.clone(true); cabin.name = `gondola-${String(i + 1).padStart(2, '0')}`;
    cabin.position.set(p[0], p[1] - 3.0, 0); // Deliberately no cabin rotation.
    cabin.userData = { cabinIndex: i + 1, upright: true, attachmentAngle: a, pivotLocalY: 3.0 };
    pods.add(cabin);
  }
  g.add(hubEmblems(centerY), boardingPlatform());
  const scale = height / 60; g.scale.setScalar(scale);
  g.userData = {
    asset: 'Hong Kong Observation Wheel', units: 'metres', wheelPlane: 'XY', depthAxis: 'Z', overallHeight: height, cabinCount: cabins,
    officialDefaults: { overallHeight: 60, gondolas: 42, address: '33 Man Kwong Street, Central, Hong Kong' },
    estimatedGeometry: { centerY: centerY * scale, outerRimRadius: outerR * scale, cabinPivotRadius: cabinR * scale, rimDepth: 3.6 * scale, boardingDeckY: 1.0 * scale },
    editableOrdinaryMeshes: true, sponsorLogoReproduced: false, structuralReconstruction: true,
  };
  g.updateMatrixWorld(true); return g;
}
