import * as THREE from 'three';

/** Film-reference interpretation, not surveyed buildings. Metres, +Z toward the harbour. */
type P = [number, number, number];
const palette = new Map<string, THREE.MeshStandardMaterial>();
function mat(name: string, color: number, roughness = 0.85, metalness = 0, emissive?: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: emissive ?? 0, emissiveIntensity: emissive ? 0.85 : 0 });
  m.name = `kennedy-${name}`; palette.set(name, m); return m;
}
const M = {
  cream: mat('aged-cream', 0xc1b393), beige: mat('beige', 0xa89d88), grey: mat('grey-plaster', 0x8b9090),
  ivory: mat('ivory-plaster', 0xd3d1c4), pale: mat('pale-yellow', 0xc0bda6), warmGrey: mat('warm-grey', 0xa8a394),
  blue: mat('blue-floor-bands', 0x3b6684), sill: mat('concrete-sills', 0xa1a49e),
  frames: mat('green-grey-steel', 0x58685c, 0.55, 0.45), whiteFrames: mat('old-white-frames', 0xc0c2b7, 0.54, 0.32),
  glass: mat('dark-glass', 0x233c42, 0.23, 0.45), glassAlt: mat('dusty-glass', 0x4d6265, 0.34, 0.3),
  warmGlass: mat('occupied-window', 0xc7a26e, 0.42, 0.1, 0xe6ad59), dark: mat('deep-recess', 0x252b2c),
  metal: mat('old-metal', 0x6e7774, 0.63, 0.58), ac: mat('ac-enamel', 0xb8b8a8, 0.7, 0.18),
  rust: mat('rust-and-weathering', 0x74634b), awning: mat('awning-green', 0x294b3e), cloth: mat('laundry-offwhite', 0xd0cbb6),
};
const cube = new THREE.BoxGeometry(1, 1, 1);
const pipe = new THREE.CylinderGeometry(1, 1, 1, 7);
const fan = new THREE.CylinderGeometry(1, 1, 1, 12);
function mesh(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, p: P, scale: P, name = '') {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.scale.set(...scale); o.name = name;
  o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
function box(g: THREE.Group, p: P, size: P, m: THREE.Material, name = '') { return mesh(g, cube, m, p, size, name); }
function rod(g: THREE.Group, a: P, b: P, radius: number, m: THREE.Material) {
  const av = new THREE.Vector3(...a), delta = new THREE.Vector3(...b).sub(av);
  const o = mesh(g, pipe, m, [0, 0, 0], [radius, delta.length(), radius]);
  o.position.copy(av).addScaledVector(delta, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return o;
}
// Shared round-front projecting balcony deck. Local +X is its inward/street projection.
const balconyShape = new THREE.Shape();
balconyShape.moveTo(0, -1.8); balconyShape.lineTo(0.63, -1.8);
balconyShape.quadraticCurveTo(1.08, -1.8, 1.08, -1.35); balconyShape.lineTo(1.08, 1.35);
balconyShape.quadraticCurveTo(1.08, 1.8, 0.63, 1.8); balconyShape.lineTo(0, 1.8); balconyShape.closePath();
const balconyDeck = new THREE.ExtrudeGeometry(balconyShape, { depth: 0.15, bevelEnabled: false, curveSegments: 5 });
balconyDeck.rotateX(Math.PI / 2);

function acUnit(g: THREE.Group, side: number, x: number, y: number, z: number, grille = true) {
  const inward = -side;
  box(g, [x + inward * 0.34, y, z], [0.56, 0.58, 0.84], M.ac, 'wall-mounted-air-conditioner');
  box(g, [x + inward * 0.645, y, z - 0.1], [0.025, 0.42, 0.46], M.dark);
  const disk = mesh(g, fan, M.metal, [x + inward * 0.665, y, z - 0.1], [0.18, 0.016, 0.18]); disk.rotation.z = Math.PI / 2;
  if (grille) for (let i = 0; i < 5; i++) box(g, [x + inward * 0.68, y - 0.16 + i * 0.08, z - 0.1], [0.02, 0.014, 0.40], M.ac);
  box(g, [x + inward * 0.31, y - 0.35, z], [0.61, 0.035, 0.89], M.rust);
  for (const dz of [-0.31, 0.31]) rod(g, [x, y - 0.62, z + dz], [x + inward * 0.52, y - 0.35, z + dz], 0.019, M.metal);
}
function window(g: THREE.Group, side: number, x: number, y: number, z: number, width: number, height: number, white: boolean, key: number) {
  const inward = -side, frame = white ? M.whiteFrames : M.frames;
  box(g, [x + inward * 0.023, y, z], [0.075, height + 0.15, width + 0.15], M.dark, 'window-recess');
  box(g, [x + inward * 0.069, y, z], [0.022, height, width], key % 17 === 0 || key % 31 === 2 ? M.warmGlass : key % 4 === 0 ? M.glassAlt : M.glass);
  for (const yy of [y - height / 2, y + height / 2]) box(g, [x + inward * 0.104, yy, z], [0.10, 0.06, width + 0.10], frame);
  for (const zz of [z - width / 2, z, z + width / 2]) box(g, [x + inward * 0.104, y, zz], [0.10, height, 0.055], frame);
  box(g, [x + inward * 0.115, y + height * 0.18, z], [0.08, 0.042, width], frame);
  box(g, [x + inward * 0.19, y - height / 2 - 0.11, z], [0.39, 0.12, width + 0.28], M.sill);
  // A few old window cages and sash bars are concentrated on the visible near blocks.
  if (key % 6 === 0) {
    for (let j = 0; j < 5; j++) box(g, [x + inward * 0.30, y - 0.1, z - width * 0.43 + j * width * 0.215], [0.025, height - 0.18, 0.021], frame);
    for (const yy of [y - height * 0.39, y + height * 0.28]) box(g, [x + inward * 0.30, yy, z], [0.04, 0.023, width], frame);
  }
}
function balcony(g: THREE.Group, side: number, x: number, y: number, z: number) {
  const inward = -side;
  const deck = mesh(g, balconyDeck, M.ivory, [x, y, z], [1, 1, 1], 'rounded-balcony');
  if (inward < 0) deck.rotation.y = Math.PI;
  // Curved blue parapet follows the quarter-rounded deck edge, with steel infill above it.
  const pts: [number, number][] = [[0, -1.8], [0.63, -1.8], [0.80, -1.765], [0.948, -1.668], [1.046, -1.52], [1.08, -1.35], [1.08, 1.35], [1.046, 1.52], [0.948, 1.668], [0.80, 1.765], [0.63, 1.8], [0, 1.8]];
  for (let i = 1; i < pts.length; i++) {
    const a: P = [x + inward * pts[i - 1][0], y + 0.33, z + pts[i - 1][1]], b: P = [x + inward * pts[i][0], y + 0.33, z + pts[i][1]];
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const wall = box(g, [(a[0] + b[0]) / 2, y + 0.33, (a[2] + b[2]) / 2], [0.09, 0.56, d.length() + 0.015], M.ivory);
    wall.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    rod(g, [a[0], y + 0.64, a[2]], [b[0], y + 0.64, b[2]], 0.044, M.blue);
    rod(g, [a[0], y + 0.99, a[2]], [b[0], y + 0.99, b[2]], 0.024, M.whiteFrames);
  }
  for (let i = 0; i < 9; i++) rod(g, [x + inward * 1.08, y + 0.60, z - 1.30 + i * 0.325], [x + inward * 1.08, y + 1.0, z - 1.30 + i * 0.325], 0.014, M.whiteFrames);
}
function shop(g: THREE.Group, side: number, x: number, center: number, width: number, key: number) {
  const inward = -side;
  box(g, [x + inward * 0.04, 1.55, center], [0.08, 3.0, width], M.dark, 'shop-recess');
  if (key % 3 !== 0) {
    box(g, [x + inward * 0.11, 1.46, center], [0.08, 2.67, width - 0.15], M.metal, 'roller-shutter');
    for (let i = 0; i < 17; i++) box(g, [x + inward * 0.16, 0.19 + i * 0.153, center], [0.025, 0.025, width - 0.17], M.dark);
  } else {
    box(g, [x + inward * 0.1, 1.47, center], [0.028, 2.50, width - 0.15], M.warmGlass);
    for (const zz of [center - width * 0.45, center, center + width * 0.45]) box(g, [x + inward * 0.19, 1.5, zz], [0.11, 2.9, 0.085], M.frames);
  }
  box(g, [x + inward * 0.14, 3.09, center], [0.28, 0.44, width + 0.10], key % 2 ? M.cream : M.awning, 'blank-shop-sign');
  if (key % 2 === 0) {
    const awn = box(g, [x + inward * 0.75, 3.05, center], [1.32, 0.085, width + 0.24], M.awning, 'shop-awning'); awn.rotation.z = inward * -0.12;
    box(g, [x + inward * 1.41, 2.89, center], [0.07, 0.25, width + 0.24], M.awning);
    for (const dz of [-width * 0.43, width * 0.43]) rod(g, [x, 2.34, center + dz], [x + inward * 1.25, 2.97, center + dz], 0.025, M.metal);
  }
}

const leftBlocks = [
  [0, 25, 45, 'cream'], [25, 22, 35, 'grey'], [47, 18, 51, 'beige'], [82, 24, 31, 'ivory'],
  [106, 22, 42, 'pale'], [128, 24, 33, 'warmGrey'], [152, 22, 48, 'grey'], [174, 16, 27, 'cream'],
] as const;
const rightBlocks = [
  [0, 27, 48, 'ivory'], [27, 20, 37, 'warmGrey'], [47, 18, 55, 'pale'], [82, 25, 32, 'ivory'],
  [107, 22, 43, 'beige'], [129, 24, 36, 'grey'], [153, 21, 46, 'ivory'], [174, 16, 25, 'pale'],
] as const;

/** The closest z-negative end walls are prominent in the camera: wrap real facade detail around them. */
function nearEndFacade(g: THREE.Group, side: number, faceX: number, floors: number, blueSide: boolean) {
  const front = new THREE.Group(); front.name = 'detailed-camera-facing-end-wall';
  // Reuse the side-facing window/AC/shop builders; their inward -X normal rotates to world -Z.
  front.rotation.y = -Math.PI / 2;
  front.position.set(faceX + side * 6.3, 0, 0.035); g.add(front);
  for (let floor = 0; floor < floors; floor++) {
    const y = 5.24 + floor * 3.15;
    box(front, [-0.095, y - 1.25, 0], [0.20, blueSide ? 0.25 : 0.10, 12.58], blueSide ? M.blue : M.sill, 'end-wall-floor-band');
    for (let bay = 0; bay < 4; bay++) {
      const z = -4.65 + bay * 3.1, key = 101 + floor * 7 + bay * 3;
      window(front, 1, 0, y, z, 1.92, 1.93, blueSide, key);
      if ((floor + bay) % 3 === 0) acUnit(front, 1, 0, y - 1.10, z + 0.57, true);
    }
  }
  for (const z of [-6.07, 6.07]) {
    rod(front, [-0.17, 0.2, z], [-0.17, 3.15 * floors + 4.1, z], 0.045, blueSide ? M.metal : M.frames);
    for (let y = 2; y < 3.15 * floors + 3; y += 4.2) box(front, [-0.17, y, z], [0.17, 0.04, 0.16], M.rust);
  }
  for (let bay = 0; bay < 3; bay++) shop(front, 1, 0, -4.18 + bay * 4.18, 3.88, bay + (blueSide ? 1 : 0));
}

export function createKennedyFacades(): THREE.Group {
  const g = new THREE.Group(); g.name = 'kennedy-film-reference-facades';
  for (const side of [-1, 1]) {
    // Camera looks along +Z: world +X is screen-left, and world -X is screen-right.
    const creamSide = side > 0, blueSide = side < 0;
    const blocks = creamSide ? leftBlocks : rightBlocks;
    blocks.forEach(([start, length, height, color], bi) => {
      const building = new THREE.Group(); building.name = `${creamSide ? 'screen-left-cream' : 'screen-right-blue-balcony'}-block-${bi + 1}`; g.add(building);
      const faceX = side * (8.05 + (bi % 3 === 1 ? 0.26 : 0)), inward = -side;
      const shell = M[color], center = start + length / 2;
      box(building, [faceX + side * 6.3, height / 2, center], [12.6, height, length - 0.07], shell, 'building-shell');
      box(building, [faceX + side * 6.25, height + 0.30, center], [12.7, 0.60, length], M.sill, 'roof-parapet');
      box(building, [faceX + inward * 0.09, 3.65, center], [0.26, 0.22, length], blueSide && bi % 3 === 0 ? M.blue : M.sill);
      const floors = Math.floor((height - 4) / 3.15), bays = Math.floor(length / 3.35), pitch = length / bays;
      for (let floor = 0; floor < floors; floor++) {
        const y = 5.24 + floor * 3.15;
        if (blueSide && (bi === 0 || bi === 3 || bi === 6)) box(building, [faceX + inward * 0.085, y - 1.25, center], [0.20, 0.25, length - 0.02], M.blue, 'blue-floor-band');
        else if (floor % 3 === 0) box(building, [faceX + inward * 0.065, y - 1.35, center], [0.17, 0.10, length], M.sill);
        for (let bay = 0; bay < bays; bay++) {
          const z = start + (bay + 0.5) * pitch, key = bi * 31 + floor * 7 + bay * 3 + (blueSide ? 5 : 0);
          window(building, side, faceX, y, z, bi % 2 ? 1.68 : 1.96, floor % 4 === 2 ? 1.63 : 1.93, blueSide, key);
          if (key % 3 === 0) acUnit(building, side, faceX, y - 1.10, z + 0.66, start < 75);
          if (blueSide && [0, 3, 6].includes(bi) && bay % 3 === 1 && floor < floors - 1) balcony(building, side, faceX + inward * 0.09, y - 1.15, z);
          if (creamSide && start < 75 && key % 11 === 0) {
            const outX = faceX + inward * 0.93;
            for (const dz of [-0.79, 0.79]) rod(building, [faceX, y - 0.39, z + dz], [outX, y - 0.39, z + dz], 0.017, M.rust);
            rod(building, [outX, y - 0.38, z - 0.88], [outX, y - 0.38, z + 0.88], 0.014, M.metal);
            for (let cloth = 0; cloth < 3; cloth++) {
              const laundry = box(building, [outX, y - 0.70, z - 0.49 + cloth * 0.47], [0.028, 0.56 + cloth * 0.09, 0.36], cloth === 1 ? M.blue : M.cloth, 'hanging-laundry'); laundry.rotation.x = (cloth - 1) * 0.08;
            }
          }
        }
      }
      // Exposed utility runs, elbows, mounting clips, and small staining patches on old plaster.
      for (const off of [0.32, length - 0.37]) {
        const z = start + off, x = faceX + inward * 0.17;
        rod(building, [x, 0.25, z], [x, height - 0.6, z], 0.052, creamSide ? M.frames : M.metal);
        rod(building, [x, 3.52, z], [x, 3.52, z + (off < 1 ? 1.3 : -1.3)], 0.038, M.metal);
        for (let yy = 2; yy < height; yy += 4.2) box(building, [x, yy, z], [0.17, 0.045, 0.18], M.rust);
      }
      for (let i = 0; i < Math.floor(length / 4.2); i++) shop(building, side, faceX, start + (i + 0.5) * length / Math.floor(length / 4.2), length / Math.floor(length / 4.2) - 0.36, bi + i);
      if (bi < 4) for (let patch = 0; patch < 6; patch++) box(building, [faceX + inward * 0.012, 4.1 + patch * 4.9, start + 0.9 + (patch % 3) * 0.42], [0.025, 1.15 + (patch % 2), 0.26], patch % 2 ? M.beige : M.warmGrey, 'plaster-weathering');
      // Simple rooftop plant stays secondary to the street-facing window walls.
      box(building, [faceX + side * 2.2, height + 1.05, center + 2], [2.8, 1.5, 3.1], M.grey);
      if (bi === 0) nearEndFacade(building, side, faceX, floors, blueSide);
      building.userData = { start, length, height, side, referenceInterpretation: true };
    });
  }
  g.userData = { units: 'metres', harbourDirection: '+Z', streetEdges: [-7, 7], buildingFaceX: [-8.05, 8.05], extentZ: [0, 190], crossStreetClearZ: [65, 82], creamSide: '+X', blueBalconySide: '-X', referenceInterpretation: true };
  g.updateMatrixWorld(true); return g;
}
