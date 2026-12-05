import * as T from 'three';

/**
 * Lightweight, editable illustration assets. Coordinates are metres, Y is up.
 * Trees: [x, y, z, yawRadians, uniformScale, ...].
 * People: [x, y, z, yawRadians?, uniformScale?, walkingSpeed?, stableIdentity?].
 * Person local forward is +Z. Supply positions from the existing walk routes.
 * update(dt, points) updates poses and instance transforms; it never invents routes.
 * Call updatePalms(orthographicCamera) before rendering the illustration view.
 * Palms use 3 visible batches of 6 allocated LOD batches; people use 7 batches.
 */
export function createIllustrationActors(
  trees: number[][],
  pedestrianPoints: number[][],
  pedestrianCapacity = pedestrianPoints.length,
) {
  const root = new T.Group();
  root.name = 'Illustration_palms_and_people';
  const ownedGeometries: T.BufferGeometry[] = [];
  const ownedMeshes: T.InstancedMesh[] = [];
  const material = new T.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: .94, metalness: 0,
    side: T.DoubleSide,
  });
  // Color facets create fine illustrated edges without expensive outline passes.
  const position = new T.Vector3(), scale = new T.Vector3();
  const quaternion = new T.Quaternion(), euler = new T.Euler(0, 0, 0, 'YXZ');
  const matrix = new T.Matrix4(), base = new T.Matrix4(), local = new T.Matrix4();
  const color = new T.Color();
  const valid = (p: number[]) => p.length >= 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
  const value = (n: number | undefined, fallback: number) => Number.isFinite(n) ? n! : fallback;
  const safeScale = (n: number | undefined) => T.MathUtils.clamp(value(n, 1), .05, 20);

  function instances(name: string, geometry: T.BufferGeometry, count: number, dynamic = false) {
    ownedGeometries.push(geometry);
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(dynamic ? T.DynamicDrawUsage : T.StaticDrawUsage);
    // Dynamic walkers are route driven and can travel beyond their first bounds.
    mesh.frustumCulled = !dynamic;
    ownedMeshes.push(mesh);
    root.add(mesh);
    return mesh;
  }

  type PalmBatch = {
    fine: T.InstancedMesh; distant: T.InstancedMesh; active?: T.InstancedMesh;
    transforms: Float32Array; bounds: Float32Array; colors: Float32Array;
    selected: Int32Array; selectedCount: number; count: number;
  };
  const palmBatches: PalmBatch[] = [];
  const palmFrustum = new T.Frustum(), palmProjection = new T.Matrix4();
  const palmSphere = new T.Sphere(), cachedPalmMatrices = new Float64Array(48);
  let palmCameraCached = false, cachedPalmHeight = NaN;

  for (let variant = 0; variant < 3; variant++) {
    const rows = trees.filter((p, i) => i % 3 === variant && valid(p));
    if (!rows.length) continue;
    const fineGeometry = palmGeometry(variant), distantGeometry = distantPalmGeometry(variant);
    fineGeometry.computeBoundingBox(); distantGeometry.computeBoundingBox();
    const bounds = fineGeometry.boundingBox!.clone().union(distantGeometry.boundingBox!).getBoundingSphere(new T.Sphere());
    const fine = instances('Illustration_ringed_palms_' + variant, fineGeometry, rows.length, true);
    const distant = instances('Illustration_distant_palms_' + variant, distantGeometry, rows.length, true);
    const batch: PalmBatch = {
      fine, distant, transforms: new Float32Array(rows.length * 16),
      bounds: new Float32Array(rows.length * 4), colors: new Float32Array(rows.length * 3),
      selected: new Int32Array(rows.length), selectedCount: 0, count: rows.length,
    };
    // Do not submit the city-wide instance count before the first camera selection.
    fine.count = distant.count = 0;
    fine.visible = distant.visible = false;
    fine.instanceColor = new T.InstancedBufferAttribute(new Float32Array(rows.length * 3), 3).setUsage(T.DynamicDrawUsage);
    distant.instanceColor = new T.InstancedBufferAttribute(new Float32Array(rows.length * 3), 3).setUsage(T.DynamicDrawUsage);
    rows.forEach((p, i) => {
      position.set(p[0], p[1], p[2]);
      quaternion.setFromAxisAngle(T.Object3D.DEFAULT_UP, value(p[3], 0));
      scale.setScalar(safeScale(p[4]));
      matrix.compose(position, quaternion, scale).toArray(batch.transforms, i * 16);
      position.copy(bounds.center).applyMatrix4(matrix).toArray(batch.bounds, i * 4);
      batch.bounds[i * 4 + 3] = bounds.radius * scale.x;
      color.setRGB(.94 + (i % 4) * .018, .95 + (i % 3) * .016, .94).toArray(batch.colors, i * 3);
    });
    palmBatches.push(batch);
  }

  function updatePalms(camera: T.OrthographicCamera) {
    if (disposed || !palmBatches.length) return;
    camera.updateMatrixWorld(true);
    root.updateWorldMatrix(true, false);
    const viewHeight = Math.abs(camera.top - camera.bottom) / Math.max(camera.zoom, .0001);
    let changed = !palmCameraCached || viewHeight !== cachedPalmHeight;
    const cameraElements = camera.matrixWorld.elements;
    const projectionElements = camera.projectionMatrix.elements;
    const rootElements = root.matrixWorld.elements;
    for (let i = 0; i < 16; i++) {
      if (cachedPalmMatrices[i] !== cameraElements[i] ||
          cachedPalmMatrices[i + 16] !== projectionElements[i] ||
          cachedPalmMatrices[i + 32] !== rootElements[i]) changed = true;
    }
    if (!changed) return;
    for (let i = 0; i < 16; i++) {
      cachedPalmMatrices[i] = cameraElements[i];
      cachedPalmMatrices[i + 16] = projectionElements[i];
      cachedPalmMatrices[i + 32] = rootElements[i];
    }
    palmCameraCached = true; cachedPalmHeight = viewHeight;
    // This local-space frustum also respects any transform on the illustration root.
    palmProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    palmFrustum.setFromProjectionMatrix(palmProjection,camera.coordinateSystem,camera.reversedDepth);
    const detailed = viewHeight <= 500;
    for (let b = 0; b < palmBatches.length; b++) {
      const batch = palmBatches[b], target = detailed ? batch.fine : batch.distant;
      let visibleCount = 0, membershipChanged = target !== batch.active;
      for (let i = 0; i < batch.count; i++) {
        const offset = i * 4;
        palmSphere.center.set(batch.bounds[offset], batch.bounds[offset + 1], batch.bounds[offset + 2]);
        palmSphere.radius = batch.bounds[offset + 3];
        if (!palmFrustum.intersectsSphere(palmSphere)) continue;
        if (batch.selected[visibleCount] !== i) membershipChanged = true;
        batch.selected[visibleCount++] = i;
      }
      if (visibleCount !== batch.selectedCount) membershipChanged = true;
      if (!membershipChanged) continue;
      batch.fine.visible = batch.distant.visible = false;
      batch.fine.count = batch.distant.count = 0;
      batch.active = target; batch.selectedCount = visibleCount;
      target.count = visibleCount; target.visible = visibleCount > 0;
      if (!visibleCount) continue;
      const matrixRows = target.instanceMatrix.array as Float32Array;
      const colorRows = target.instanceColor!.array as Float32Array;
      for (let i = 0; i < visibleCount; i++) {
        const source = batch.selected[i];
        // Direct scalar copies avoid creating a subarray object for every tree.
        for (let j = 0; j < 16; j++) matrixRows[i * 16 + j] = batch.transforms[source * 16 + j];
        for (let j = 0; j < 3; j++) colorRows[i * 3 + j] = batch.colors[source * 3 + j];
      }
      target.instanceMatrix.clearUpdateRanges();
      target.instanceMatrix.addUpdateRange(0, visibleCount * 16);
      target.instanceMatrix.needsUpdate = true;
      target.instanceColor!.clearUpdateRanges();
      target.instanceColor!.addUpdateRange(0, visibleCount * 3);
      target.instanceColor!.needsUpdate = true;
    }
  }

  const capacity = Math.max(0, Math.floor(value(pedestrianCapacity, pedestrianPoints.length)));
  let points = pedestrianPoints;
  let elapsed = 0, disposed = false;
  const shirts = [0xc36151, 0x539c92, 0xc8a44d, 0x6b84ac, 0x8c7599, 0xeee5cc, 0x779b66].map(hex => new T.Color(hex));
  const skins = [0xe0b38b, 0xc98f68, 0xedc6a3, 0xb97c59].map(hex => new T.Color(hex));
  const hairColors = [0x745139, 0x343633].map(hex => new T.Color(hex));
  const trouserColors = [0x657b81, 0x565c6c, 0x82735e].map(hex => new T.Color(hex));
  const shoeColors = [0xe9dfc8, 0x373d42].map(hex => new T.Color(hex));
  const slotIdentities = new Float64Array(capacity).fill(NaN);
  const parts: Record<string, T.InstancedMesh> = {};
  const personBatches: { mesh: T.InstancedMesh; instancesPerPerson: number }[] = [];

  if (capacity) {
    const body = new GeometryBuilder();
    body.add(new T.CylinderGeometry(.215, .17, .53, 7), 0xffffff, [0, 0, 0], [1, 1, .70]);
    // A tiny light collar gives the shirt a readable upper edge from above.
    body.add(new T.CylinderGeometry(.082, .086, .03, 8), 0xeee3cc, [0, .277, 0], [1, 1, .85]);
    parts.body = instances('Illustration_people_shirts', body.finish(), capacity, true);
    const head = new GeometryBuilder();
    head.add(new T.IcosahedronGeometry(.165, 1), 0xffffff, [0, 0, 0], [.87, 1.1, .9]);
    head.add(new T.CylinderGeometry(.066, .067, .14, 6), 0xffffff, [0, -.20, 0]);
    parts.head = instances('Illustration_people_faces', head.finish(), capacity, true);
    const hair = new GeometryBuilder();
    hair.add(new T.SphereGeometry(.168, 8, 4, 0, Math.PI * 2, 0, Math.PI * .56), 0xffffff, [0, 0, -.012], [.9, 1.13, .94]);
    parts.hair = instances('Illustration_people_hair', hair.finish(), capacity, true);
    const sleeve = new GeometryBuilder();
    sleeve.add(new T.CylinderGeometry(.087, .076, .235, 6), 0xffffff, [0, -.10, 0]);
    parts.sleeve = instances('Illustration_people_sleeves', sleeve.finish(), capacity * 2, true);
    const hand = new GeometryBuilder();
    hand.add(new T.CylinderGeometry(.053, .046, .295, 6), 0xffffff, [0, -.34, .015]);
    hand.add(new T.IcosahedronGeometry(.065, 0), 0xffffff, [0, -.505, .018], [.85, 1.12, .85]);
    parts.hand = instances('Illustration_people_arms', hand.finish(), capacity * 2, true);
    const leg = new GeometryBuilder();
    leg.add(new T.CylinderGeometry(.082, .06, .735, 6), 0xffffff, [0, -.365, 0]);
    parts.leg = instances('Illustration_people_trousers', leg.finish(), capacity * 2, true);
    const shoe = new GeometryBuilder();
    shoe.add(new T.BoxGeometry(.135, .095, .265), 0xffffff, [0, -.755, .057]);
    parts.shoe = instances('Illustration_people_shoes', shoe.finish(), capacity * 2, true);

    for (const name of Object.keys(parts)) {
      const mesh = parts[name], instancesPerPerson = name === 'body' || name === 'head' || name === 'hair' ? 1 : 2;
      personBatches.push({ mesh, instancesPerPerson });
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * instancesPerPerson * 3), 3).setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
    }
  }

  function pose(mesh: T.InstancedMesh, index: number, x: number, y: number, z: number, rx = 0, rz = 0) {
    position.set(x, y, z);
    quaternion.setFromEuler(euler.set(rx, 0, rz, 'YXZ'));
    scale.set(1, 1, 1);
    local.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix.multiplyMatrices(base, local));
  }

  function update(dt: number, transforms?: number[][]) {
    if (disposed) return;
    if (transforms) points = transforms;
    elapsed += T.MathUtils.clamp(value(dt, 0), 0, .1);
    if (!capacity) return;
    let used = 0, firstColorChange = capacity, lastColorChange = -1;
    for (let i = 0; i < Math.min(capacity, points.length); i++) {
      const p = points[i];
      if (!valid(p)) continue;
      const identity = value(p[6], i), seed = Math.floor(Math.abs(identity));
      if (slotIdentities[used] !== identity) {
        slotIdentities[used] = identity;
        firstColorChange = Math.min(firstColorChange, used);
        lastColorChange = used;
        const shirt = shirts[seed % shirts.length], skin = skins[seed % skins.length];
        parts.body.setColorAt(used, shirt);
        parts.head.setColorAt(used, skin);
        parts.hair.setColorAt(used, hairColors[seed % 4 === 0 ? 0 : 1]);
        for (let side = 0; side < 2; side++) {
          const j = used * 2 + side;
          parts.sleeve.setColorAt(j, shirt);
          parts.hand.setColorAt(j, skin);
          parts.leg.setColorAt(j, trouserColors[seed % 3]);
          parts.shoe.setColorAt(j, shoeColors[seed % 3 === 0 ? 0 : 1]);
        }
      }
      const speed = T.MathUtils.clamp(value(p[5], 1), 0, 3);
      const identityPhase = (identity % 65536) * 2.399963;
      const phase = elapsed * (5.4 + speed * 1.6) + identityPhase;
      const swing = Math.sin(phase) * Math.min(.35, speed * .30);
      const bob = Math.abs(Math.cos(phase)) * .018 * Math.min(speed, 1);
      position.set(p[0], p[1] + bob, p[2]);
      quaternion.setFromAxisAngle(T.Object3D.DEFAULT_UP, value(p[3], identityPhase));
      scale.setScalar(safeScale(p[4]));
      base.compose(position, quaternion, scale);
      pose(parts.body, used, 0, 1.13, 0, .035);
      pose(parts.head, used, 0, 1.585, .006);
      pose(parts.hair, used, 0, 1.585, .006);
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1, j = used * 2 + side;
        pose(parts.sleeve, j, sign * .232, 1.345, 0, -swing * sign * .86, sign * .08);
        pose(parts.hand, j, sign * .232, 1.345, 0, -swing * sign * .86, sign * .08);
        pose(parts.leg, j, sign * .097, .86, 0, swing * sign);
        pose(parts.shoe, j, sign * .097, .86, 0, swing * sign);
      }
      used++;
    }
    for (let i = 0; i < personBatches.length; i++) {
      const { mesh, instancesPerPerson } = personBatches[i];
      mesh.count = used * instancesPerPerson;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.clearUpdateRanges();
      if (mesh.count) {
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (lastColorChange >= firstColorChange) {
        const colors = mesh.instanceColor!;
        colors.clearUpdateRanges();
        colors.addUpdateRange(firstColorChange * instancesPerPerson * 3, (lastColorChange - firstColorChange + 1) * instancesPerPerson * 3);
        colors.needsUpdate = true;
      }
    }
  }

  update(0);
  return {
    root,
    update,
    updatePalms,
    /** Capacity is fixed by the optional third constructor argument; surplus rows are ignored. */
    setPedestrianTransforms(transforms: number[][]) { update(0, transforms); },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      ownedMeshes.forEach(mesh => mesh.dispose());
      ownedGeometries.forEach(geometry => geometry.dispose());
      material.dispose();
      root.clear();
    },
  };
}

/** Small one-material geometry builder; no addon or texture dependencies. */
class GeometryBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private color = new T.Color();

  triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, hex: number) {
    const normal = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a)).normalize();
    this.color.setHex(hex);
    for (const p of [a, b, c]) {
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  add(geometry: T.BufferGeometry, hex: number, position = [0, 0, 0], scale = [1, 1, 1]) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.scale(scale[0], scale[1], scale[2]).translate(position[0], position[1], position[2]);
    this.color.setHex(hex);
    const p = flat.getAttribute('position'), n = flat.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      this.positions.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    flat.dispose();
    if (flat !== geometry) geometry.dispose();
  }

  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

export function palmGeometry(variant: number, trunkHeight?: number) {
  const geometry = new GeometryBuilder();
  const height = trunkHeight ?? 5.9 + variant * .36;
  const lean = .38 + variant * .10;
  const trunkCenter = (t: number) => new T.Vector3(lean * t * t, height * t, .19 * Math.sin(t * 1.8));
  // Eight sides, subtle taper, and narrow warm bands give the curved trunk its rings.
  const levels: number[] = [0];
  const rings = trunkHeight ? 36 : 12;
  for (let ring = 1; ring <= rings; ring++) levels.push(ring / rings - .006, ring / rings);
  for (let k = 0; k < levels.length - 1; k++) {
    const t0 = levels[k], t1 = levels[k + 1];
    const a = trunkCenter(t0), b = trunkCenter(t1);
    const r0 = .135 - t0 * .048, r1 = .135 - t1 * .048;
    const darkBand = k % 2 === 1;
    for (let side = 0; side < 8; side++) {
      const u = side / 8 * Math.PI * 2, v = (side + 1) / 8 * Math.PI * 2;
      const p = new T.Vector3(a.x + Math.cos(u) * r0, a.y, a.z + Math.sin(u) * r0);
      const q = new T.Vector3(a.x + Math.cos(v) * r0, a.y, a.z + Math.sin(v) * r0);
      const r = new T.Vector3(b.x + Math.cos(v) * r1, b.y, b.z + Math.sin(v) * r1);
      const s = new T.Vector3(b.x + Math.cos(u) * r1, b.y, b.z + Math.sin(u) * r1);
      const hue = trunkHeight ? (darkBand ? 0x74796b : side < 4 ? 0xa1a392 : 0x8a907e) : (darkBand ? 0xa58157 : side < 4 ? 0xc7a279 : 0xb48b60);
      geometry.triangle(p, q, s, hue); geometry.triangle(q, r, s, hue);
    }
  }
  const crown = trunkCenter(1);
  geometry.add(new T.IcosahedronGeometry(.235, 0), 0x8e9b53, crown.toArray(), [.8, 1.75, .8]);
  const palette = trunkHeight ? [0x375e3e, 0x477450, 0x2a5037] : [0x6e9a5d, 0x88ad68, 0x537e52];
  // Split pointed leaflets form a serrated palm silhouette, with a folded center.
  for (let f = 0; f < 10; f++) {
    const upright = f >= 7;
    const angle = f * Math.PI * 2 / (upright ? 3 : 7) + variant * .37;
    const forward = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new T.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const length = upright ? 1.95 : 2.65 + .20 * Math.sin(f * 2.1 + variant);
    const center = (t: number) => crown.clone().addScaledVector(forward, length * t)
      .add(new T.Vector3(0, .18 + (upright ? 1.45 : .92) * Math.sin(t * Math.PI * .86) - (upright ? .08 : .86) * t * t, 0));
    for (let j = 0; j < 7; j++) {
      const t = .11 + j * .12;
      const c = center(t), next = center(Math.min(t + .135, 1));
      const width = (upright ? .43 : .64) * Math.pow(Math.sin(t * Math.PI), .65);
      for (const sign of [-1, 1]) {
        const tip = center(Math.min(1.04, t + .24)).addScaledVector(across, sign * width);
        tip.y -= width * .20;
        const fold = c.clone().lerp(tip, .58); fold.y += .043;
        const hue = palette[(f + (sign > 0 ? 0 : 1)) % palette.length];
        geometry.triangle(c, tip, fold, hue);
        geometry.triangle(fold, tip, next, palette[(f + 1) % palette.length]);
        geometry.triangle(c, fold, next, hue);
      }
      const r0 = c.clone().addScaledVector(across, .021 * (1 - t));
      const r1 = c.clone().addScaledVector(across, -.021 * (1 - t));
      geometry.triangle(r0, r1, next, 0xa5b975);
    }
    const end = center(1), a = center(.88).addScaledVector(across, .07), b = center(.88).addScaledVector(across, -.07);
    geometry.triangle(a, b, end, palette[f % 3]);
  }
  return geometry.finish();
}

/** 170 triangles, retaining the near palm's lean, height and ten-frond silhouette. */
function distantPalmGeometry(variant: number) {
  const geometry = new GeometryBuilder();
  const height = 5.9 + variant * .36, lean = .38 + variant * .10;
  const trunkCenter = (t: number) => new T.Vector3(lean * t * t, height * t, .19 * Math.sin(t * 1.8));
  for (let level = 0; level < 3; level++) {
    const t0 = level / 3, t1 = (level + 1) / 3;
    const a = trunkCenter(t0), b = trunkCenter(t1);
    const r0 = .135 - t0 * .048, r1 = .135 - t1 * .048;
    for (let side = 0; side < 5; side++) {
      const u = side / 5 * Math.PI * 2, v = (side + 1) / 5 * Math.PI * 2;
      const p = new T.Vector3(a.x + Math.cos(u) * r0, a.y, a.z + Math.sin(u) * r0);
      const q = new T.Vector3(a.x + Math.cos(v) * r0, a.y, a.z + Math.sin(v) * r0);
      const r = new T.Vector3(b.x + Math.cos(v) * r1, b.y, b.z + Math.sin(v) * r1);
      const s = new T.Vector3(b.x + Math.cos(u) * r1, b.y, b.z + Math.sin(u) * r1);
      const hue = side < 3 ? 0xc7a279 : 0xb48b60;
      geometry.triangle(p, q, s, hue); geometry.triangle(q, r, s, hue);
    }
  }
  const crown = trunkCenter(1), palette = [0x6e9a5d, 0x88ad68, 0x537e52];
  geometry.add(new T.IcosahedronGeometry(.235, 0), 0x8e9b53, crown.toArray(), [.8, 1.75, .8]);
  for (let f = 0; f < 10; f++) {
    const upright = f >= 7;
    const angle = f * Math.PI * 2 / (upright ? 3 : 7) + variant * .37;
    const forward = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new T.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const length = upright ? 1.95 : 2.65 + .20 * Math.sin(f * 2.1 + variant);
    const center = (t: number) => crown.clone().addScaledVector(forward, length * t)
      .add(new T.Vector3(0, .18 + (upright ? 1.45 : .92) * Math.sin(t * Math.PI * .86) - (upright ? .08 : .86) * t * t, 0));
    for (let j = 0; j < 3; j++) {
      const t0 = j / 3, t1 = (j + 1) / 3;
      const a = center(t0), b = center(t1);
      const w0 = (upright ? .43 : .64) * Math.pow(Math.sin(t0 * Math.PI), .65) + .008;
      const w1 = (upright ? .43 : .64) * Math.pow(Math.sin(t1 * Math.PI), .65) + .008;
      for (const sign of [-1, 1]) {
        const p = a.clone().addScaledVector(across, sign * w0); p.y -= w0 * .15;
        const q = b.clone().addScaledVector(across, sign * w1); q.y -= w1 * .15;
        const hue = palette[(f + (sign > 0 ? 0 : 1)) % 3];
        geometry.triangle(a, p, b, hue); geometry.triangle(p, q, b, hue);
      }
    }
  }
  return geometry.finish();
}
