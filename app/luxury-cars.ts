import * as THREE from 'three';

export type LuxuryCarKind = 'ferrari' | 'porsche' | 'lamborghini';
type P = [number, number, number];
type Section = [number, number, number, number]; // z, half-width, centre height, shoulder height
const colors = new Map<number, THREE.MeshPhysicalMaterial>();
function paint(color: number) {
  let m = colors.get(color);
  if (!m) { m = new THREE.MeshPhysicalMaterial({ name: `luxury-paint-${color.toString(16)}`, color, metalness: 0.50, roughness: 0.23, clearcoat: 1, clearcoatRoughness: 0.11 }); colors.set(color, m); }
  return m;
}
function mat(name: string, color: number, roughness: number, metalness = 0) {
  return new THREE.MeshStandardMaterial({ name: `luxury-${name}`, color, roughness, metalness });
}
const M = {
  tire: mat('tire', 0x141719, 0.94), tread: mat('tread', 0x1c2022, 0.90), rubber: mat('rubber', 0x22292b, 0.82),
  black: mat('intake-depth', 0x101719, 0.76), carbon: mat('carbon-trim', 0x252c30, 0.41, 0.28),
  alloy: mat('forged-alloy', 0xafbec4, 0.22, 0.91), darkAlloy: mat('wheel-inset', 0x36464b, 0.37, 0.8),
  brake: mat('brake-disc', 0x697172, 0.63, 0.76), caliper: paint(0xc32225), goldCaliper: paint(0xc99522), amber: mat('indicator', 0xe5ac3f, 0.25),
  seat: mat('leather', 0x303436, 0.79), belt: mat('seat-belt', 0x3f2726, 0.84), plate: mat('plate', 0xe0ddd1, 0.45),
  glass: new THREE.MeshPhysicalMaterial({ name: 'luxury-tinted-glass', color: 0x66858e, metalness: 0.13, roughness: 0.10, clearcoat: 1, transparent: true, opacity: 0.61, depthWrite: false, side: THREE.DoubleSide }),
  lightBacking: new THREE.MeshStandardMaterial({ name: 'luxury-headlight-backing', color: 0x1b2830, roughness: 0.20, side: THREE.DoubleSide }),
  headlamp: new THREE.MeshStandardMaterial({ name: 'luxury-led', color: 0xe2f5ff, emissive: 0xc5efff, emissiveIntensity: 0.6, roughness: 0.16 }),
  tail: new THREE.MeshStandardMaterial({ name: 'luxury-taillamp', color: 0xb51625, emissive: 0xff172a, emissiveIntensity: 0.55, roughness: 0.20 }),
};
const cube = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 20);
const smallCylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
function add(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, p: P = [0, 0, 0], name = '') {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.name = name; o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
function box(g: THREE.Group, size: P, p: P, m: THREE.Material, name = '') { const o = add(g, cube, m, p, name); o.scale.set(...size); return o; }
function cyl(g: THREE.Group, r: number, length: number, p: P, m: THREE.Material) { const o = add(g, r < 0.045 ? smallCylinder : cylinder, m, p); o.scale.set(r, length, r); return o; }
function rod(g: THREE.Group, a: P, b: P, r: number, m: THREE.Material) {
  const av = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(av), o = cyl(g, r, d.length(), [0, 0, 0], m);
  o.position.copy(av).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
}
function roundBox(g: THREE.Group, size: P, p: P, m: THREE.Material, radius = 0.025) {
  const [w, h, d] = size, r = Math.min(radius, w / 3, h / 3, d / 3), s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2 + r); s.lineTo(w / 2 - r, -h / 2 + r); s.lineTo(w / 2 - r, h / 2 - r); s.lineTo(-w / 2 + r, h / 2 - r); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, steps: 1 });
  geo.translate(0, 0, -d / 2 + r); return add(g, geo, m, p);
}
function surface(g: THREE.Group, nu: number, nv: number, f: (u: number, v: number) => P, m: THREE.Material, name: string, reverse = false) {
  const p: number[] = [], ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    ix.push(...(reverse ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  return add(g, geo, m, [0, 0, 0], name);
}
function quad(g: THREE.Group, points: [P, P, P, P], m: THREE.Material, name = '') {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
  return add(g, geo, m, [0, 0, 0], name);
}
function section(stations: Section[], z: number) {
  for (let i = 1; i < stations.length; i++) if (z <= stations[i][0]) {
    const a = stations[i - 1], b = stations[i], raw = THREE.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1), t = raw * raw * (3 - 2 * raw);
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  }
  return stations[stations.length - 1].slice(1);
}

/** The lower edge itself follows each arch; no painted discs or opaque panels cover the wheel holes. */
function sculptedBody(g: THREE.Group, stations: Section[], wheelZ: number[], wheelY: number, m: THREE.Material) {
  const rear = stations[0][0], front = stations[stations.length - 1][0], radius = wheelY + 0.070;
  const archY = (z: number) => {
    let y = 0.235;
    for (const wz of wheelZ) if (Math.abs(z - wz) < radius) y = Math.max(y, wheelY + Math.sqrt(radius * radius - (z - wz) ** 2));
    return y;
  };
  // Smooth bonnet/deck and raised fender shoulders, intentionally separate from the cabin glazing.
  surface(g, 28, 112, (u, v) => {
    const z = THREE.MathUtils.lerp(rear, front, v), [w, centre, shoulder] = section(stations, z), x = u * 2 - 1;
    const h = centre + (shoulder - centre) * Math.pow(Math.abs(x), 2.1) + 0.019 * Math.sin(Math.PI * Math.abs(x));
    return [x * w * 0.96, h, z];
  }, m, 'sculpted-bonnet-and-haunches', true);
  for (const side of [-1, 1]) {
    surface(g, 12, 112, (u, v) => {
      const z = THREE.MathUtils.lerp(rear, front, v), [w, , shoulder] = section(stations, z), bottom = archY(z), flare = bottom > 0.3 ? 0.047 : -0.018;
      return [side * w * (0.96 + 0.035 * Math.sin(u * Math.PI) + flare * u), THREE.MathUtils.lerp(shoulder, bottom, u), z];
    }, m, 'continuous-curved-side-with-open-arches', side > 0);
    for (const wz of wheelZ) {
      // A curved return lip gives the arch a visible thickness and a dark inner wheel well.
      surface(g, 3, 40, (u, v) => {
        const a = v * Math.PI, z = wz - Math.cos(a) * radius, [w] = section(stations, z), y = wheelY + Math.sin(a) * radius;
        return [side * (w * 1.007 - u * 0.083), y - u * 0.020, z];
      }, m, 'rolled-painted-wheel-arch-lip', side < 0);
      surface(g, 2, 36, (u, v) => {
        const a = v * Math.PI, z = wz - Math.cos(a) * (radius - 0.020), [w] = section(stations, z);
        return [side * (w - 0.105 - u * 0.14), wheelY + Math.sin(a) * (radius - 0.020), z];
      }, M.black, 'open-wheel-well-liner', side < 0);
    }
    box(g, [0.11, 0.10, 1.73], [side * 0.91, 0.265, -0.03], M.carbon, 'deep-side-sill');
  }
  box(g, [1.50, 0.10, 3.56], [0, 0.275, -0.03], M.black, 'recessed-undertray');
  for (const z of [rear, front]) {
    const [w, centre, shoulder] = section(stations, z);
    surface(g, 24, 8, (u, v) => {
      const x = u * 2 - 1, top = centre + (shoulder - centre) * x * x;
      return [x * w * (0.985 - 0.025 * v), THREE.MathUtils.lerp(0.245, top, v), z];
    }, m, z > 0 ? 'sculpted-front-fascia' : 'rear-fascia', z < 0);
  }
}

function wheel(parent: THREE.Group, x: number, z: number, r: number, width: number, ferrari: boolean) {
  const side = Math.sign(x), g = new THREE.Group(); g.name = `wheel-${side > 0 ? 'left' : 'right'}-${z}`; g.position.set(x, r, z);
  g.userData = { rotationAxis: 'X', radius: r, carcassRadius: r }; parent.add(g);
  const profile = [[0.66, -0.50], [0.88, -0.50], [0.97, -0.39], [1, -0.22], [1, 0.22], [0.97, 0.39], [0.88, 0.50], [0.66, 0.50]].map(([rr, a]) => new THREE.Vector2(rr * r, a * width));
  const tire = add(g, new THREE.LatheGeometry(profile, 48), M.tire, [0, 0, 0], 'low-profile-tire'); tire.rotation.z = Math.PI / 2;
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2;
    for (const offset of [-1, 1]) {
      const tread = box(g, [width * 0.34, 0.0035, 0.027], [offset * width * 0.19, Math.cos(a) * r, Math.sin(a) * r], M.tread, 'tire-tread');
      tread.rotation.x = a; tread.rotation.y = offset * 0.26;
    }
  }
  const rimX = side * (width * 0.51);
  const barrel = add(g, new THREE.CylinderGeometry(r * 0.72, r * 0.72, width * 0.91, 32, 1, true), M.darkAlloy, [0, 0, 0], 'open-rim-barrel'); barrel.rotation.z = Math.PI / 2;
  const lip = add(g, new THREE.TorusGeometry(r * 0.706, 0.012, 6, 40), M.alloy, [rimX, 0, 0]); lip.rotation.y = Math.PI / 2;
  const disc = cyl(g, r * 0.63, 0.025, [rimX - side * 0.04, 0, 0], M.brake); disc.rotation.z = Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const hole = cyl(g, 0.009, 0.026, [rimX - side * 0.018, Math.cos(a) * r * 0.50, Math.sin(a) * r * 0.50], M.black); hole.rotation.z = Math.PI / 2;
  }
  roundBox(g, [0.07, 0.18, 0.092], [rimX - side * 0.006, 0.04, r * 0.50], ferrari ? M.caliper : M.goldCaliper, 0.015);
  const spokes = ferrari ? 5 : 10;
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2, inner = r * 0.15, outer = r * 0.675;
    const spoke = box(g, [0.041, outer - inner, ferrari ? 0.047 : 0.027], [rimX + side * 0.016, Math.cos(a) * (inner + outer) / 2, Math.sin(a) * (inner + outer) / 2], M.alloy);
    spoke.rotation.x = a;
    if (ferrari) {
      const split = box(g, [0.032, r * 0.30, 0.023], [rimX + side * 0.021, Math.cos(a + 0.13) * r * 0.51, Math.sin(a + 0.13) * r * 0.51], M.alloy); split.rotation.x = a + 0.13;
    }
  }
  const hub = cyl(g, 0.053, 0.042, [rimX + side * 0.025, 0, 0], M.darkAlloy); hub.rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5, lug = cyl(g, 0.008, 0.013, [rimX + side * 0.050, Math.cos(a) * 0.039, Math.sin(a) * 0.039], M.alloy); lug.rotation.z = Math.PI / 2;
  }
}

function cabin(g: THREE.Group, ferrari: boolean, body: THREE.Material) {
  const roofY = ferrari ? 1.235 : 1.315, frontTop = ferrari ? 0.28 : 0.39, rearTop = ferrari ? -0.60 : -0.66;
  const frontBase = ferrari ? 1.05 : 1.08, rearBase = ferrari ? -1.33 : -1.67, topW = ferrari ? 0.604 : 0.610, baseW = ferrari ? 0.755 : 0.744;
  surface(g, 24, 18, (u, v) => {
    const x = u * 2 - 1, z = THREE.MathUtils.lerp(rearTop, frontTop, v);
    return [x * topW, roofY - x * x * 0.050 - 0.022 * Math.pow(v * 2 - 1, 2), z];
  }, body, 'curved-painted-roof', true);
  for (const end of [-1, 1]) {
    const baseZ = end > 0 ? frontBase : rearBase, topZ = end > 0 ? frontTop : rearTop, bottomY = end > 0 ? 0.885 : (ferrari ? 0.915 : 0.865);
    surface(g, 24, 16, (u, v) => {
      const x = u * 2 - 1, w = THREE.MathUtils.lerp(baseW, topW, v), curvature = (1 - x * x) * Math.sin(v * Math.PI) * (ferrari ? 0.025 : 0.048);
      return [x * w, THREE.MathUtils.lerp(bottomY, roofY - 0.022, v) - 0.049 * x * x + curvature,
        THREE.MathUtils.lerp(baseZ, topZ, v) + end * (1 - x * x) * Math.sin(Math.PI * v) * 0.037];
    }, M.glass, end > 0 ? 'curved-windscreen' : 'fastback-rear-glass', end < 0);
    for (const side of [-1, 1]) {
      let previous: P = [side * baseW, bottomY - 0.049, baseZ];
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, next: P = [side * THREE.MathUtils.lerp(baseW, topW, t), THREE.MathUtils.lerp(bottomY, roofY - 0.022, t) - 0.049, THREE.MathUtils.lerp(baseZ, topZ, t)];
        rod(g, previous, next, end > 0 ? 0.029 : 0.040, body); previous = next;
      }
    }
  }
  for (const side of [-1, 1]) {
    const b = side * baseW, t = side * topW, bPillar = ferrari ? -0.46 : -0.48;
    quad(g, [[b, 0.855, frontBase - 0.07], [b, 0.862, bPillar], [t, roofY - 0.07, bPillar], [t, roofY - 0.07, frontTop - 0.04]], M.glass, 'main-side-window');
    quad(g, [[b, 0.862, bPillar - 0.058], [b, 0.825, rearBase + 0.16], [t, roofY - 0.10, rearTop + 0.09], [t, roofY - 0.07, bPillar - 0.058]], M.glass, 'quarter-window');
    rod(g, [b, 0.850, rearBase + 0.16], [b, 0.855, frontBase - 0.05], 0.017, M.rubber);
    rod(g, [b, 0.858, bPillar - 0.03], [t, roofY - 0.055, bPillar - 0.03], 0.029, M.rubber);
    rod(g, [t, roofY - 0.07, rearTop], [t, roofY - 0.07, frontTop], 0.026, body);
    const mirrorX = side * 1.005;
    rod(g, [b, 0.87, 0.80], [mirrorX, 0.955, 0.75], 0.024, M.carbon);
    const mirror = add(g, new THREE.SphereGeometry(1, 16, 10), body, [mirrorX, 0.968, 0.727], 'aerodynamic-mirror'); mirror.scale.set(0.14, 0.066, 0.108);
    const silver = add(g, new THREE.SphereGeometry(1, 12, 8), M.alloy, [mirrorX, 0.968, 0.639]); silver.scale.set(0.112, 0.051, 0.018);
    roundBox(g, [0.023, 0.033, 0.17], [side * 0.911, 0.777, -0.39], body, 0.009);
  }
  box(g, [1.38, 0.09, 2.07], [0, 0.59, -0.06], M.black, 'cockpit-floor');
  for (const side of [-1, 1]) {
    const x = side * 0.365;
    roundBox(g, [0.45, 0.12, 0.56], [x, 0.68, -0.05], M.seat, 0.04);
    const back = roundBox(g, [0.43, 0.49, 0.12], [x, 0.9, -0.31], M.seat, 0.039); back.rotation.x = -0.18;
    roundBox(g, [0.25, 0.20, 0.14], [x, 1.11, -0.35], M.seat, 0.038);
    for (const sign of [-1, 1]) roundBox(g, [0.077, 0.16, 0.43], [x + sign * 0.20, 0.765, -0.08], M.black, 0.025);
    rod(g, [x + side * 0.20, 1.05, -0.36], [x - side * 0.12, 0.72, 0.10], 0.011, M.belt);
  }
  roundBox(g, [1.34, 0.14, 0.32], [0, 0.85, 0.70], M.black, 0.035);
  box(g, [0.18, 0.16, 0.54], [0, 0.735, 0.19], M.carbon);
  const steering = add(g, new THREE.TorusGeometry(0.137, 0.016, 7, 24), M.rubber, [-0.37, 0.97, 0.50]); steering.rotation.x = -0.30;
  for (const x of [-0.10, 0.10]) rod(g, [-0.37, 0.97, 0.51], [-0.37 + x, 0.945, 0.51], 0.012, M.alloy);
  for (const side of [-1, 1]) rod(g, [side * 0.10, 0.908, frontBase + 0.009], [side * 0.56, 0.960, frontBase - 0.075], 0.009, M.rubber);
}

function frontIntakes(g: THREE.Group, body: THREE.Material, ferrari: boolean) {
  const z = ferrari ? 2.272 : 2.253;
  for (const side of [-1, 1]) {
    const opening = roundBox(g, [0.59, ferrari ? 0.235 : 0.18, 0.084], [side * 0.48, ferrari ? 0.405 : 0.39, z], M.black, 0.035); opening.rotation.y = -side * 0.08;
    for (let i = 0; i < 4; i++) box(g, [0.49, 0.011, 0.016], [side * 0.48, 0.325 + i * 0.046, z + 0.046], M.carbon);
    rod(g, [side * 0.13, 0.255, z + 0.047], [side * 0.82, 0.275, z - 0.025], 0.034, M.carbon);
    if (!ferrari) roundBox(g, [0.20, 0.025, 0.035], [side * 0.73, 0.62, z - 0.04], M.headlamp, 0.007);
  }
  roundBox(g, [0.23, 0.11, 0.05], [0, 0.36, z + 0.048], M.black, 0.012);
  // Fine hood shut lines follow the tapered bonnet instead of rectangle outlines.
  for (const side of [-1, 1]) {
    rod(g, [side * 0.42, ferrari ? 0.786 : 0.772, 1.22], [side * 0.36, 0.653, 1.97], 0.0045, M.rubber);
    if (ferrari) rod(g, [side * 0.42, 0.786, 1.22], [side * 0.55, 0.848, 0.96], 0.0045, M.rubber);
  }
  void body;
}
function ferrariDetails(g: THREE.Group, body: THREE.Material) {
  for (const side of [-1, 1]) {
    const x = (v: number) => side * v;
    // Swept light housings rise along the front haunches, with thin blade LEDs.
    quad(g, [[x(0.43), 0.751, 2.10], [x(0.77), 0.831, 2.00], [x(0.895), 0.906, 1.65], [x(0.71), 0.82, 1.87]], M.lightBacking, 'swept-headlight-housing');
    rod(g, [x(0.445), 0.768, 2.096], [x(0.762), 0.845, 1.986], 0.013, M.headlamp);
    rod(g, [x(0.762), 0.845, 1.986], [x(0.858), 0.91, 1.715], 0.011, M.headlamp);
    // Deep sculpted side-air scoop behind the door, edged by a painted flying buttress.
    const mouth = quad(g, [[x(0.936), 0.50, -0.44], [x(0.966), 0.60, -1.01], [x(0.957), 0.865, -0.99], [x(0.941), 0.79, -0.47]], M.black, 'mid-engine-side-intake');
    if (side < 0) mouth.geometry.setIndex([0, 2, 1, 0, 3, 2]);
    rod(g, [x(0.957), 0.84, -0.46], [x(0.979), 0.905, -1.04], 0.035, body);
    rod(g, [x(0.95), 0.495, -0.46], [x(0.970), 0.57, -1.03], 0.025, M.carbon);
    for (const z of [-1.70, -1.96]) {
      const lamp = add(g, new THREE.TorusGeometry(0.083, 0.018, 8, 24), M.tail, [x(0.62), 0.76, z < -1.8 ? -2.286 : -2.283]);
      if (z > -1.8) lamp.position.x = x(0.82);
    }
  }
  roundBox(g, [1.11, 0.022, 0.53], [0, 0.923, -1.69], M.glass, 0.006);
  for (let i = 0; i < 7; i++) box(g, [0.85, 0.022, 0.030], [0, 0.943, -1.91 + i * 0.067], M.carbon, 'engine-cover-louvre');
  rearDetails(g, true);
}
function porscheDetails(g: THREE.Group, body: THREE.Material) {
  for (const side of [-1, 1]) {
    const lamp = new THREE.Group(); lamp.name = 'round-911-style-headlamp'; lamp.position.set(side * 0.659, 0.842, 1.91); lamp.rotation.x = -0.53; g.add(lamp);
    const backing = add(lamp, new THREE.SphereGeometry(0.173, 24, 14), body); backing.scale.set(1, 1.10, 0.43);
    const ring = add(lamp, new THREE.TorusGeometry(0.145, 0.013, 8, 32), M.headlamp, [0, 0, 0.070]); ring.scale.y = 1.08;
    const bowl = cyl(lamp, 0.132, 0.015, [0, 0, 0.075], M.darkAlloy); bowl.rotation.x = Math.PI / 2;
    for (const x of [-0.057, 0.057]) for (const y of [-0.058, 0.058]) {
      const led = add(lamp, new THREE.SphereGeometry(0.024, 10, 7), M.headlamp, [x, y, 0.091]); led.scale.z = 0.35;
    }
    for (const z of [-1.55, -1.71, -1.87]) rod(g, [side * 0.20, 0.907, z], [side * 0.52, 0.918, z], 0.010, M.carbon);
  }
  // Continuous rear lamp bar and subtle deployable spoiler define the wide rear silhouette.
  rod(g, [-0.83, 0.755, -2.269], [0.83, 0.755, -2.269], 0.018, M.tail);
  roundBox(g, [1.49, 0.045, 0.18], [0, 0.89, -1.95], body, 0.013);
  for (let i = 0; i < 11; i++) box(g, [0.034, 0.025, 0.30], [(i - 5) * 0.077, 0.922, -1.77], M.carbon, 'rear-engine-louvres');
  rearDetails(g, false);
}
function rearDetails(g: THREE.Group, ferrari: boolean) {
  const z = ferrari ? -2.295 : -2.278;
  roundBox(g, [1.40, 0.19, 0.045], [0, 0.46, z], M.black, 0.014);
  box(g, [1.31, 0.07, 0.39], [0, 0.256, z + 0.16], M.carbon, 'rear-diffuser');
  for (const x of [-0.51, -0.24, 0.24, 0.51]) box(g, [0.025, 0.135, 0.41], [x, 0.29, z + 0.12], M.carbon, 'diffuser-strake');
  for (const x of ferrari ? [-0.45, 0.45] : [-0.64, 0.64]) {
    const exhaust = cyl(g, ferrari ? 0.071 : 0.060, 0.14, [x, 0.405, z - 0.041], M.alloy); exhaust.rotation.x = Math.PI / 2;
    const hole = cyl(g, ferrari ? 0.053 : 0.045, 0.147, [x, 0.405, z - 0.045], M.black); hole.rotation.x = Math.PI / 2;
  }
  roundBox(g, [0.38, 0.092, 0.022], [0, 0.568, z - 0.027], M.plate, 0.007);
  for (let i = 0; i < 7; i++) box(g, [0.024, 0.044, 0.024], [(i - 3) * 0.043, 0.568, z - 0.041], M.black);
}

/** Build once per kind/color, then merge body materials; keep wheel-* Groups for local-X rolling. */
export function createLuxuryCar(kind: LuxuryCarKind, color?: number): THREE.Group {
  if(kind==='lamborghini')return createWedgeSupercar(color);
  const g = new THREE.Group(), ferrari = kind === 'ferrari'; g.name = `luxury-${kind}`;
  const body = paint(color ?? (ferrari ? 0xbc1824 : 0x78939e)), wheelRadius = ferrari ? 0.335 : 0.340, wheelZ = ferrari ? [-1.385, 1.36] : [-1.405, 1.31];
  const stations: Section[] = ferrari ? [
    [-2.285, 0.85, 0.67, 0.73], [-2.04, 0.935, 0.80, 0.88], [-1.38, 0.981, 0.90, 0.97], [-0.72, 0.938, 0.87, 0.91],
    [0.0, 0.907, 0.85, 0.875], [0.67, 0.933, 0.85, 0.88], [1.36, 0.976, 0.765, 0.93], [1.91, 0.925, 0.68, 0.86], [2.285, 0.84, 0.49, 0.61],
  ] : [
    [-2.27, 0.852, 0.72, 0.79], [-1.91, 0.957, 0.90, 0.925], [-1.405, 0.970, 0.91, 0.955], [-0.69, 0.910, 0.85, 0.88],
    [0.05, 0.88, 0.85, 0.865], [0.83, 0.896, 0.843, 0.895], [1.31, 0.941, 0.758, 0.934], [1.85, 0.881, 0.68, 0.86], [2.27, 0.783, 0.55, 0.66],
  ];
  sculptedBody(g, stations, wheelZ, wheelRadius, body);
  for (const side of [-1, 1]) for (const z of wheelZ) wheel(g, side * (z < 0 ? 0.852 : 0.842), z, wheelRadius, z < 0 ? 0.286 : 0.245, ferrari);
  cabin(g, ferrari, body); frontIntakes(g, body, ferrari);
  for (const side of [-1, 1]) {
    const shut: P[] = [[side * 0.928, 0.818, 0.99], [side * 0.925, 0.45, 0.83], [side * 0.917, 0.36, 0.62], [side * 0.917, 0.36, -0.40], [side * 0.945, 0.79, -0.59]];
    for (let i = 1; i < shut.length; i++) rod(g, shut[i - 1], shut[i], 0.0045, M.rubber);
  }
  if (ferrari) ferrariDetails(g, body); else porscheDetails(g, body);
  g.userData = { kind, forward: '+Z', passengerSide: '+X', wheelRotationAxis: 'X', nominalBodyLength: ferrari ? 4.57 : 4.54, nominalBodyWidth: ferrari ? 1.974 : 1.956, nominalRoofHeight: ferrari ? 1.235 : 1.315, referenceStyle: true };
  // The tread is proud of the tyre carcass; normalize the actual outer contact points to ground.
  g.updateMatrixWorld(true);
  const ground = new THREE.Box3().setFromObject(g, true).min.y;
  for (const child of g.children) {
    child.position.y -= ground;
    if (child.name.startsWith('wheel-')) child.userData.radius -= ground;
  }
  g.updateMatrixWorld(true); return g;
}

/** Low wedge nose, hexagonal intakes and Y-shaped lamps; reference-inspired geometry. */
function createWedgeSupercar(color=0xb8cf28){
 const g=new THREE.Group();g.name='luxury-lamborghini';const body=paint(color),wheels=[-1.40,1.35];
 const stations:Section[]=[[-2.34,.87,.76,.81],[-1.9,.98,.84,.88],[-1.4,1.0,.85,.94],[-.6,.95,.79,.84],[.4,.91,.74,.81],[1.35,.98,.68,.87],[1.95,.90,.50,.66],[2.34,.83,.42,.55]];
 sculptedBody(g,stations,wheels,.335,body);for(const side of [-1,1])for(const z of wheels)wheel(g,side*.86,z,.335,.28,true);
 const shell=new THREE.Group();cabin(shell,true,body);shell.scale.y=.94;g.add(shell);
 for(const side of [-1,1]){
  const x=(v:number)=>side*v;
  quad(g,[[x(.33),.52,2.18],[x(.81),.63,2.05],[x(.86),.76,1.73],[x(.49),.64,1.9]],M.lightBacking,'angular-headlight');
  rod(g,[x(.59),.64,2.05],[x(.72),.69,1.91],.014,M.headlamp);rod(g,[x(.59),.64,2.05],[x(.43),.58,2.13],.014,M.headlamp);rod(g,[x(.59),.64,2.05],[x(.77),.64,2.08],.014,M.headlamp);
  quad(g,[[x(.22),.28,2.348],[x(.78),.28,2.348],[x(.69),.46,2.348],[x(.34),.46,2.348]],M.black,'front-angular-intake');
  const intake=quad(g,[[x(.961),.36,-.4],[x(.984),.43,-1.1],[x(.978),.83,-.96],[x(.953),.69,-.43]],M.black,'side-air-intake');intake.material=M.black.clone();(intake.material as THREE.Material).side=THREE.DoubleSide;
  for(let i=0;i<3;i++)rod(g,[x(.953),.46+i*.08,-.49],[x(.985),.53+i*.08,-.99],.015,M.carbon);
  rod(g,[x(.3),.72,-2.345],[x(.58),.72,-2.345],.013,M.tail);rod(g,[x(.58),.72,-2.345],[x(.83),.79,-2.345],.013,M.tail);rod(g,[x(.58),.72,-2.345],[x(.83),.65,-2.345],.013,M.tail);
  box(g,[.07,.21,.12],[x(.61),.96,-1.90],M.carbon,'wing-upright');
 }
 const wing=box(g,[1.8,.055,.27],[0,1.08,-1.92],body,'rear-wing');wing.rotation.x=-.07;
 for(let i=0;i<8;i++)box(g,[.95,.035,.045],[0,.875,-1.8+i*.09],M.carbon,'engine-louvres');rearDetails(g,true);
 g.userData={kind:'lamborghini',referenceStyle:true,forward:'+Z',nominalBodyLength:4.68,nominalBodyWidth:2.04,nominalRoofHeight:1.17};
 g.updateMatrixWorld(true);const ground=new THREE.Box3().setFromObject(g,true).min.y;for(const child of g.children){child.position.y-=ground;if(child.name.startsWith('wheel-'))child.userData.radius-=ground;}g.updateMatrixWorld(true);return g;
}
