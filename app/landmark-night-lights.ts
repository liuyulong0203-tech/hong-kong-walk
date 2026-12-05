import * as T from 'three';

/**
 * Sparse, reference-inspired architectural lighting for the existing v6 massing.
 * This is an artistic night treatment, not a survey of installed luminaires.
 * Dimensions/rotation mirror src/ifc-model.ts and landmarkModel in city-model.ts.
 * Pass the complete manifest landmark objects, including their optional rect.
 * No additional building height, light sources, random windows or sky beams.
 */
type Landmark = {
  kind: string; x: number; z: number; b: number; h: number; r: any;
  rect?: number[][];
};
type P = [number, number, number];
type Stroke = { a: P; b: P; radius: number };
type Tint = 'ivory' | 'white' | 'gold';

// These are the current buildIFC(defaults) dimensions, not manifest height/base.
const IFC = { height: 412, width: 57.5, depth: 57.5, rotation: 58, base: 5.8 };
const OCTAGON: [number, number][] = [
  [-.32, -.5], [.32, -.5], [.5, -.32], [.5, .32],
  [.32, .5], [-.32, .5], [-.5, .32], [-.5, -.32],
];
const materials: Record<Tint, T.MeshBasicMaterial> = {
  ivory: new T.MeshBasicMaterial({ color: 0xffefd3, toneMapped: false }),
  white: new T.MeshBasicMaterial({ color: 0xeef5ff, toneMapped: false }),
  gold: new T.MeshBasicMaterial({ color: 0xfad08a, toneMapped: false }),
};
// Small HDR headroom for the film's bloom pass; narrow geometry limits glare.
materials.ivory.color.multiplyScalar(1.60);
materials.white.color.multiplyScalar(1.42);
materials.gold.color.multiplyScalar(1.55);

/** Merge four-sided, capped light strips into one draw call per colour/building. */
function strokeGeometry(strokes: Stroke[]): T.BufferGeometry {
  const positions: number[] = [];
  const tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (const stroke of strokes) {
    const a = new T.Vector3(...stroke.a), b = new T.Vector3(...stroke.b);
    const along = b.clone().sub(a).normalize();
    const helper = Math.abs(along.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
    const u = new T.Vector3().crossVectors(along, helper).normalize().multiplyScalar(stroke.radius);
    const v = new T.Vector3().crossVectors(along, u).normalize().multiplyScalar(stroke.radius);
    const offsets = [u, v, u.clone().negate(), v.clone().negate()];
    const lo = offsets.map(o => a.clone().add(o)), hi = offsets.map(o => b.clone().add(o));
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      tri(lo[i], lo[n], hi[n]); tri(lo[i], hi[n], hi[i]);
    }
    tri(lo[0], lo[2], lo[1]); tri(lo[0], lo[3], lo[2]);
    tri(hi[0], hi[1], hi[2]); tri(hi[0], hi[2], hi[3]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}

function octagon(width: number, depth: number, scale: number, y: number, outset = 0): P[] {
  return OCTAGON.map(([x, z]) => {
    const px = x * width * scale, pz = z * depth * scale;
    const length = Math.hypot(px, pz);
    return [px + px / length * outset, y, pz + pz / length * outset];
  });
}

export function createLandmarkNightLights(landmarks: Array<Landmark>): T.Group {
  const root = new T.Group();
  root.name = 'Landmark_night_architectural_accents';
  let totalStrips = 0, totalMeshes = 0;
  for (const landmark of landmarks) {
    const kind = landmark.kind;
    if (!['ifc', 'boc', 'oneifc', 'icc', 'plaza'].includes(kind)) continue;
    if (![landmark.x, landmark.z, landmark.b, landmark.h].every(Number.isFinite) || landmark.h <= 0) continue;
    const group = new T.Group();
    group.name = `${kind}_night_contours`;
    const strokes: Record<Tint, Stroke[]> = { ivory: [], white: [], gold: [] };
    const add = (tint: Tint, a: P, b: P, radius = .15) => {
      if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > .001) strokes[tint].push({ a, b, radius });
    };
    const ring = (tint: Tint, points: P[], radius = .14) => {
      points.forEach((point, i) => add(tint, point, points[(i + 1) % points.length], radius));
    };
    // landmarkModel uses the same 45 m fallback if rect was not provided.
    const rect = landmark.rect || [[0, 0], [45, 0], [45, 45], [0, 45]];
    const width = Math.hypot(rect[1][0] - rect[0][0], rect[1][1] - rect[0][1]);
    const depth = Math.hypot(rect[2][0] - rect[1][0], rect[2][1] - rect[1][1]);
    const rotation = -Math.atan2(rect[1][1] - rect[0][1], rect[1][0] - rect[0][0]);
    group.position.set(landmark.x, landmark.b, landmark.z);
    group.rotation.y = rotation;

    if (kind === 'ifc') {
      group.position.y = IFC.base;
      group.rotation.y = -IFC.rotation * Math.PI / 180;
      // The crown is eight open fins. Do not invent a tip ring or extra spire.
      // Their source axes run from .954 H / .53 W to H / (.53*.92 W).
      // Emitters sit on the outer surface of the existing radius-.65 fin rods.
      const finishY = IFC.height - .18;
      const t = (finishY / IFC.height - .954) / .046;
      const finishScale = .53 * (1 - .08 * t);
      const low = octagon(IFC.width, IFC.depth, .53, IFC.height * .954, .68);
      const high = octagon(IFC.width, IFC.depth, finishScale, finishY, .68);
      for (let i = 0; i < 8; i++) add('ivory', low[i], high[i], .16);
      // Both gold belts coincide with real changes in the existing envelope.
      // Lower parts of the fins remain correctly occluded inside that envelope.
      ring('gold', octagon(IFC.width, IFC.depth, .70, IFC.height * .95, .25), .14);
      ring('ivory', octagon(IFC.width, IFC.depth, .48, IFC.height * .982, .25), .14);
      group.userData.placement = { base: IFC.base, height: IFC.height, width: IFC.width,
        depth: IFC.depth, rotationDegrees: -IFC.rotation, crownY: [.954 * IFC.height, finishY],
        notes: 'Eight existing crown fins; no connecting ring across fin tips. Envelope shoulder belts at .95 H and .982 H.' };
    } else if (kind === 'boc') {
      const corners: [number, number][] = [[-width / 2, -depth / 2], [width / 2, -depth / 2],
        [width / 2, depth / 2], [-width / 2, depth / 2]];
      const heights = [.6, .76, 1, .88].map(f => f * landmark.h);
      for (let face = 0; face < 4; face++) {
        const c = corners[face], n = corners[(face + 1) % 4];
        // rotateX(-PI/2) in the source extrusion flips the plan's z coordinate.
        const mx = (c[0] + n[0]) / 2, mz = -(c[1] + n[1]) / 2;
        const length = Math.hypot(mx, mz), ox = mx / length * .68, oz = mz / length * .68;
        const point = (v: [number, number], y: number): P => [v[0] + ox, y, -v[1] + oz];
        // Three separated structural bays at most; unlit gaps remain between Xs.
        // These coincide with actual 40 m braces, not diagonal lines in free air.
        for (const y of [40, 120, 200]) {
          if (y + 40 > heights[face] - .2) continue;
          add('white', point(c, y), point(n, y + 40), .19);
          add('white', point(n, y), point(c, y + 40), .19);
        }
      }
      group.userData.placement = { base: landmark.b, height: landmark.h, width, depth,
        rotationDegrees: T.MathUtils.radToDeg(rotation), faceHeights: heights,
        structuralBayStarts: [40, 120, 200], structuralBayHeight: 40, outwardOffset: .68,
        notes: 'Sparse white X braces within the four existing wedge facades. Antennas remain unlit.' };
    } else if (kind === 'oneifc') {
      group.rotation.y = -IFC.rotation * Math.PI / 180;
      ring('gold', octagon(45, 45, .70, landmark.h * .95, .23), .13);
      ring('gold', octagon(45, 45, .48, landmark.h * .982, .23), .13);
      group.userData.placement = { base: landmark.b, height: landmark.h, width: 45, depth: 45,
        rotationDegrees: -IFC.rotation, ringLevels: [.95, .982] };
    } else if (kind === 'icc') {
      // Match ICC's own corner chamfer: its chamfer stays constant during taper.
      const chamfer = Math.min(width, depth) * .065;
      const iccRing = (y: number): P[] => {
        const x = width * .45, z = depth * .45, c = chamfer;
        return [[-x + c, y, -z], [x - c, y, -z], [x, y, -z + c], [x, y, z - c],
          [x - c, y, z], [-x + c, y, z], [-x, y, z - c], [-x, y, -z + c]]
          .map(p => {
            const length = Math.hypot(p[0], p[2]);
            return [p[0] + .22 * p[0] / length, p[1], p[2] + .22 * p[2] / length] as P;
          });
      };
      ring('gold', iccRing(landmark.h * .985), .13);
      ring('gold', iccRing(landmark.h - .25), .13);
      group.userData.placement = { base: landmark.b, height: landmark.h, width, depth,
        rotationDegrees: T.MathUtils.radToDeg(rotation), ringY: [.985 * landmark.h, landmark.h - .25] };
    } else if (kind === 'plaza') {
      const y = landmark.h * .83 - .12;
      // The actual triangular body's horizontal cornice, below the existing roof.
      const corners: P[] = [[-width * .48, y, depth * .27], [width * .48, y, depth * .27], [0, y, -depth * .55]];
      ring('gold', corners.map(([x, py, z]) => {
        const length = Math.hypot(x, z);
        return [x + x / length * .72, py, z + z / length * .72];
      }), .14);
      group.userData.placement = { base: landmark.b, height: landmark.h, width, depth,
        rotationDegrees: T.MathUtils.radToDeg(rotation), corniceY: y };
    }

    let count = 0;
    for (const tint of ['ivory', 'white', 'gold'] as Tint[]) {
      if (!strokes[tint].length) continue;
      const mesh = new T.Mesh(strokeGeometry(strokes[tint]), materials[tint]);
      mesh.name = `${kind}_${tint}_light_strips`;
      mesh.castShadow = false; mesh.receiveShadow = false;
      mesh.userData = { strips: strokes[tint].length, triangles: strokes[tint].length * 12,
        surfaceRadiusRange: [Math.min(...strokes[tint].map(s => s.radius)), Math.max(...strokes[tint].map(s => s.radius))] };
      group.add(mesh); count += strokes[tint].length; totalMeshes++;
    }
    group.userData = { ...group.userData, kind, strips: count, triangles: count * 12,
      surfaceConstrained: true, reference: 'v6 landmarkModel geometry; reference-inspired sparse architectural lighting' };
    totalStrips += count;
    root.add(group);
  }
  root.userData = { units: 'metres', strips: totalStrips, triangles: totalStrips * 12,
    drawCalls: totalMeshes, sharedMaterials: 3, usage: 'Add once to the city group; set visible only at night.',
    hdrColourMultipliers: { ivory: 1.60, white: 1.42, gold: 1.55 },
    geometrySource: 'Current ifc-model.ts defaults and city-model.ts landmarkModel; retain manifest rect for exact rotation.' };
  return root;
}
