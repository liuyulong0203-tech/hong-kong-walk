import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {createEquipment, type Weapon} from './equipment';
import {createLocomotionPose, createPlayerLocomotion, LEATHER_MAN_MOTION_PROFILE} from './player-locomotion';
import {maleMaterial} from './male-material';
import {applyMeleePose,type MeleeStrike} from './player-melee';

let asset: ReturnType<GLTFLoader['loadAsync']> | undefined;
function loadMale() {
  return asset ??= new GLTFLoader().loadAsync('/characters/leather-man.glb').catch(error => {
    asset = undefined;
    throw error;
  });
}

type Joint = {bone: T.Bone; position: T.Vector3; quaternion: T.Quaternion; parentFrame: T.Quaternion; parentInverse: T.Quaternion};

/** The supplied Mixamo skin is retained intact, including its non-identity bind
 * rotations. Procedural motion adds character-space rotations to that rest pose. */
export function createPlayerMale() {
  const root = new T.Group();
  root.name = 'Leather_man_player';
  root.visible = false;
  Object.assign(root.userData, {loading: true, loaded: false, loadError: null, characterId: 'leather-man', characterName: '皮衣男主角'});
  const body = new T.Group(), normalizer = new T.Group(), equipmentAnchor = new T.Group();
  body.name = 'Leather_man_motion';normalizer.name = 'Leather_man_normalized';equipmentAnchor.name = 'Leather_man_hand_equipment_anchor';
  root.add(body, equipmentAnchor);body.add(normalizer);
  const equipment = createEquipment();equipmentAnchor.add(equipment.root);
  const joints = new Map<string, Joint>(), skins: T.SkinnedMesh[] = [];
  const geometries = new Set<T.BufferGeometry>(), materials = new Set<T.Material>();
  const footSamples: {mesh: T.SkinnedMesh; index: number}[] = [];
  const rootInverse = new T.Matrix4(), parentFrame = new T.Quaternion(), rootFrame = new T.Quaternion();
  const delta = new T.Quaternion(), localDelta = new T.Quaternion(), euler = new T.Euler();
  const vector = new T.Vector3(), handPosition = new T.Vector3(), handQuaternion = new T.Quaternion();
  const gripRestInverse = new T.Quaternion(), gripLocal = new T.Vector3();
  let model: T.Object3D | undefined, rightHand: T.Bone | undefined;
  let disposed = false, loaded = false, aiming = false;
  let meleeStrike:MeleeStrike|null=null,meleePhase=0;
  const pose = createLocomotionPose();
  // The heroine's 14.5-degree shoe correction belongs to her source mesh only.
  const locomotion = createPlayerLocomotion(pose.bones, pose.rest, LEATHER_MAN_MOTION_PROFILE);
  // Shared pose order is physical -X then +X, not the source bone-name order.
  const motionBones = ['Hips','Spine','Head','RightUpLeg','RightLeg','RightFoot','RightArm','RightForeArm','LeftUpLeg','LeftLeg','LeftFoot','LeftArm','LeftForeArm'];

  function sync() {
    root.updateWorldMatrix(true, false);
    root.updateMatrixWorld(true);
    for (const skin of skins) skin.skeleton.update();
  }
  function restore() {
    for (const joint of joints.values()) {
      joint.bone.position.copy(joint.position);
      joint.bone.quaternion.copy(joint.quaternion);
    }
    body.position.set(0, 0, 0);
  }
  function rotate(name: string, x = 0, y = 0, z = 0) {
    delta.setFromEuler(euler.set(x, y, z, 'XYZ'));
    retargetRotation(name, delta);
  }
  function retargetRotation(name: string, rotation: T.Quaternion) {
    const joint = joints.get(name);if (!joint) return;
    localDelta.copy(joint.parentInverse).multiply(rotation).multiply(joint.parentFrame);
    joint.bone.quaternion.copy(localDelta).multiply(joint.quaternion).normalize();
  }
  function moveHips(x: number, y: number, z = 0) {
    const hips = joints.get('Hips');if (!hips) return;
    // Convert metre offsets through the actual bind parent, including GLB scale.
    root.updateWorldMatrix(true, false);
    vector.set(x, y, z).applyQuaternion(hips.parentInverse);
    hips.bone.parent!.getWorldScale(handPosition);
    root.getWorldScale(vectorScale);
    vector.multiply(vectorScale).divide(handPosition);
    hips.bone.position.copy(hips.position).add(vector);
  }
  const vectorScale = new T.Vector3();
  function syncEquipment() {
    if (!rightHand) return;
    root.updateWorldMatrix(true, false);
    rootInverse.copy(root.matrixWorld).invert();
    handPosition.copy(gripLocal);rightHand.localToWorld(handPosition);
    equipmentAnchor.position.copy(handPosition).applyMatrix4(rootInverse);
    root.getWorldQuaternion(rootFrame).invert();rightHand.getWorldQuaternion(handQuaternion);
    equipmentAnchor.quaternion.copy(rootFrame).multiply(handQuaternion).multiply(gripRestInverse);
    equipmentAnchor.scale.set(1, 1, 1);
    equipmentAnchor.updateMatrixWorld(true);
  }
  function groundCorrection() {
    if (!footSamples.length) return 0;
    sync();rootInverse.copy(root.matrixWorld).invert();let minimum = Infinity;
    for (const {mesh, index} of footSamples) {
      mesh.getVertexPosition(index, vector);vector.applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInverse);
      minimum = Math.min(minimum, vector.y);
    }
    return Number.isFinite(minimum) ? -minimum : 0;
  }
  const legParentInverse = new T.Matrix4(), legOffsetFrame = new T.Matrix3();
  function liftLeg(name: string, height: number) {
    const joint = joints.get(name);if (!joint || !height) return;
    // Convert vertical character metres through the animated hip and GLB units.
    // Translation is excluded: only the linear part transforms this offset.
    legParentInverse.copy(joint.bone.parent!.matrixWorld).invert().multiply(root.matrixWorld);
    legOffsetFrame.setFromMatrix4(legParentInverse);
    vector.set(0, height, 0).applyMatrix3(legOffsetFrame);
    joint.bone.position.add(vector);
  }

  const ready: Promise<void> = loadMale().then(gltf => {
    if (disposed) return;
    model = cloneSkeleton(gltf.scene);
    const materialCopies = new Map<T.Material, T.Material>();
    model.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      object.geometry = object.geometry.clone();geometries.add(object.geometry);
      const copy = (source: T.Material) => {
        let material = materialCopies.get(source);
        if (!material) {material = maleMaterial(source);materialCopies.set(source, material);materials.add(material);}
        return material;
      };
      object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
      // The player never enters shadow-map rendering; scene lighting is retained.
      object.castShadow = false;object.receiveShadow = true;
      if (object instanceof T.SkinnedMesh) {skins.push(object);object.frustumCulled = false;}
    });
    if (!skins.length) throw new Error('男性角色 GLB 缺少真实蒙皮');
    model.updateMatrixWorld(true);skins.forEach(skin => skin.skeleton.update());
    const bounds = new T.Box3().setFromObject(model), height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error('男性角色模型尺寸无效');
    const scale = 1.78 / height, center = bounds.getCenter(new T.Vector3());
    normalizer.scale.setScalar(scale);
    normalizer.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    normalizer.add(model);sync();
    root.getWorldQuaternion(rootFrame).invert();
    model.traverse(object => {
      if (!(object instanceof T.Bone)) return;
      // GLTFLoader sanitizes ':' in node names; accept both source/runtime names.
      const name = object.name.replace(/^mixamorig[:_]?/, '');
      object.parent!.getWorldQuaternion(parentFrame);parentFrame.premultiply(rootFrame);
      joints.set(name, {bone: object, position: object.position.clone(), quaternion: object.quaternion.clone(), parentFrame: parentFrame.clone(), parentInverse: parentFrame.clone().invert()});
    });
    for (const name of ['Hips','Spine','Head','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand']) {
      if (!joints.has(name)) throw new Error(`男性角色骨骼缺失：${name}`);
    }
    rightHand = joints.get('RightHand')!.bone;
    rightHand.getWorldQuaternion(gripRestInverse).premultiply(rootFrame).invert();
    const middle = joints.get('RightHandMiddle1')?.bone;
    if (middle) {middle.getWorldPosition(handPosition);rightHand.getWorldPosition(vector);handPosition.lerp(vector, .45);rightHand.worldToLocal(handPosition);gripLocal.copy(handPosition);}
    // Cache only a small sole sample; skin weights and geometry are never changed.
    rootInverse.copy(root.matrixWorld).invert();
    for (const mesh of skins) {
      const position = mesh.geometry.getAttribute('position'), candidates: number[] = [];
      for (let i = 0; i < position.count; i++) {mesh.getVertexPosition(i, vector);vector.applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInverse);if (vector.y < .035) candidates.push(i);}
      const stride = Math.max(1, Math.ceil(candidates.length / 64));
      for (let i = 0; i < candidates.length; i += stride) footSamples.push({mesh, index: candidates[i]});
    }
    loaded = true;
    Object.assign(root.userData, {loading: false, loaded: true, loadError: null, source: 'user-supplied leather-man.glb', rig: 'original Mixamo skin', height: 1.78});
    resetPose();
  }).catch(error => {
    root.userData.loading = false;root.userData.loaded = false;root.userData.loadError = error instanceof Error ? error.message : String(error);
    throw error;
  });

  function animate(dt: number, speed: number, airborne: boolean, verticalSpeed = 0, crouch = 0, vault = 0) {
    if (!loaded || disposed) return;
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0));
    speed = Math.max(0, Number.isFinite(speed) ? speed : 0);
    restore();
    locomotion.advance(dt, speed, airborne, verticalSpeed, crouch, vault, equipment.weapon !== 'unarmed', aiming, 0);
    applyMeleePose(pose.bones,equipment.weapon==='unarmed'&&!airborne&&vault<.01?meleeStrike:null,meleePhase);
    moveHips(pose.bones[0].position.x - pose.rest[0].x, pose.bones[0].position.y - pose.rest[0].y);
    for (let index = 0; index < motionBones.length; index++) retargetRotation(motionBones[index], pose.bones[index].quaternion);
    if (aiming && vault < .1 && (equipment.weapon === 'pistol' || equipment.weapon === 'watergun')) {
      // Preserve the supplied man's two-handed aiming grip.
      rotate('LeftArm', -.94, 0, -.06);rotate('LeftForeArm', -.56);
    }
    const grounded = locomotion.ground(groundCorrection());
    body.position.y = grounded.bodyY;
    liftLeg('RightUpLeg', grounded.legLift);liftLeg('LeftUpLeg', grounded.legLift);
    sync();syncEquipment();
  }

  const ikTarget = new T.Vector3(), ikTip = new T.Vector3(), ikOrigin = new T.Vector3(), ikFrom = new T.Vector3(), ikTo = new T.Vector3();
  const ikDelta = new T.Quaternion(), ikParent = new T.Quaternion(), ikParentInverse = new T.Quaternion();
  function gripHands(grips?: readonly T.Object3D[]) {
    if (!grips) return;
    for (let side = 0; side < 2; side++) {
      // Scooter targets are ordered -X,+X; this source skin labels +X as Left.
      const prefix = side ? 'Left' : 'Right', target = grips[side], hand = joints.get(prefix + 'Hand')?.bone;
      if (!target || !hand) continue;
      target.getWorldPosition(ikTarget);
      for (let iteration = 0; iteration < 7; iteration++) for (const name of [prefix + 'ForeArm', prefix + 'Arm']) {
        const joint = joints.get(name)!.bone;
        hand.getWorldPosition(ikTip);joint.getWorldPosition(ikOrigin);
        ikFrom.subVectors(ikTip, ikOrigin);ikTo.subVectors(ikTarget, ikOrigin);
        if (ikFrom.lengthSq() < 1e-10 || ikTo.lengthSq() < 1e-10) continue;
        ikDelta.setFromUnitVectors(ikFrom.normalize(), ikTo.normalize());
        joint.parent!.getWorldQuaternion(ikParent);ikParentInverse.copy(ikParent).invert();
        ikDelta.premultiply(ikParentInverse).multiply(ikParent);
        joint.quaternion.premultiply(ikDelta).normalize();joint.updateWorldMatrix(true, true);
      }
    }
  }
  function resetPose() {
    meleeStrike=null;meleePhase=0;
    locomotion.reset();
    if (!loaded || disposed) return;
    restore();sync();syncEquipment();
  }
  function seated(dt: number, kind: 'pilot' | 'scooter', grips?: readonly T.Object3D[]) {
    animate(dt, 0, false);if (!loaded || disposed) return;
    restore();moveHips(0, kind === 'pilot' ? -.28 : -.08);
    rotate('Spine', kind === 'pilot' ? .02 : .07);
    for (const prefix of ['Left','Right']) {
      rotate(prefix + 'UpLeg', kind === 'pilot' ? -1.35 : -1.20, 0, prefix === 'Left' ? .08 : -.08);
      rotate(prefix + 'Leg', kind === 'pilot' ? 1.48 : 1.32);rotate(prefix + 'Foot', -.12);
      rotate(prefix + 'Arm', kind === 'pilot' ? -.48 : -.85);rotate(prefix + 'ForeArm', kind === 'pilot' ? -.88 : -.4);
    }
    sync();gripHands(grips);sync();syncEquipment();
  }
  return {
    root, ready, animate, resetPose,
    setMeleePose(strike:MeleeStrike|null,phase=0){meleeStrike=strike;meleePhase=phase;},
    setWaterAim(value: boolean) {aiming = value;},
    aimEquipment(target: T.Vector3) {if (!loaded || disposed) return;syncEquipment();equipment.aim(target);},
    waterNozzle(out: T.Vector3) {syncEquipment();return equipment.nozzle(out);},
    setWeapon(weapon: Weapon) {equipment.select(weapon);if(weapon!=='unarmed'){meleeStrike=null;meleePhase=0;}},
    setEquipmentVisible(value: boolean) {equipmentAnchor.visible = value;},
    pilot(dt: number) {seated(dt, 'pilot');},
    scooter(dt: number, grips?: readonly T.Object3D[]) {seated(dt, 'scooter', grips);},
    helm(dt: number) {
      animate(dt, 0, false);if (!loaded || disposed) return;
      for (const prefix of ['Left','Right']) {rotate(prefix + 'Arm', -.92);rotate(prefix + 'ForeArm', -.53);}
      sync();syncEquipment();
    },
    dispose() {
      if (disposed) return;disposed = true;equipment.dispose();
      Object.assign(root.userData, {loading: false, loaded: false, disposed: true});
      geometries.forEach(geometry => geometry.dispose());materials.forEach(material => material.dispose());
      new Set(skins.map(skin => skin.skeleton)).forEach(skeleton => skeleton.dispose());
      root.removeFromParent();root.clear();
    },
  };
}
