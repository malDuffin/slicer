import * as THREE from "three";
import type { Box3DModule, b3BodyId, b3JointId, b3Quat, b3Vec3, b3WorldId } from "box3d.js";
import type { Piece } from "./types";

const PAD = 0.016;
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _mn = new THREE.Vector3();
const _mx = new THREE.Vector3();
const _ca = new THREE.Vector3();
const _cb = new THREE.Vector3();
const _center = new THREE.Vector3();

export function isGlueable(piece: Piece): boolean {
  return piece.glued !== false && piece.generation === 0;
}

export function pieceWorldAabb(piece: Piece, mesh?: THREE.Object3D | null): THREE.Box3 {
  const box = new THREE.Box3();
  if (mesh) {
    mesh.updateWorldMatrix(true, false);
    const geo = (mesh as THREE.Mesh).geometry;
    if (geo) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) return geo.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    }
  }
  _q.set(piece.quaternion[0], piece.quaternion[1], piece.quaternion[2], piece.quaternion[3]);
  _p.set(piece.position[0], piece.position[1], piece.position[2]);
  for (const [x, y, z] of piece.verts) {
    box.expandByPoint(_v.set(x, y, z).applyQuaternion(_q).add(_p));
  }
  return box;
}

function overlapMid(a: THREE.Box3, b: THREE.Box3): THREE.Vector3 {
  _mn.copy(a.min).max(b.min);
  _mx.copy(a.max).min(b.max);
  if (_mn.x <= _mx.x && _mn.y <= _mx.y && _mn.z <= _mx.z) {
    return _mid.copy(_mn).add(_mx).multiplyScalar(0.5);
  }
  a.clampPoint(b.getCenter(_center), _ca);
  b.clampPoint(a.getCenter(_center), _cb);
  return _mid.copy(_ca).add(_cb).multiplyScalar(0.5);
}

function worldToLocal(pos: b3Vec3, rot: b3Quat, world: THREE.Vector3): b3Vec3 {
  _q.set(rot[0], rot[1], rot[2], rot[3]).invert();
  _v.copy(world).sub(_p.set(pos[0], pos[1], pos[2])).applyQuaternion(_q);
  return [_v.x, _v.y, _v.z];
}

function invQuat(rot: b3Quat): b3Quat {
  _q.set(rot[0], rot[1], rot[2], rot[3]).invert();
  return [_q.x, _q.y, _q.z, _q.w];
}

export function aabbsTouch(a: THREE.Box3, b: THREE.Box3, pad = PAD): boolean {
  return a.clone().expandByScalar(pad).intersectsBox(b);
}

const _posA: b3Vec3 = [0, 0, 0];
const _rotA: b3Quat = [0, 0, 0, 1];
const _posB: b3Vec3 = [0, 0, 0];
const _rotB: b3Quat = [0, 0, 0, 1];

export function weldPair(
  b3: Box3DModule,
  world: b3WorldId,
  bodyA: b3BodyId,
  bodyB: b3BodyId,
  aabbA: THREE.Box3,
  aabbB: THREE.Box3,
): b3JointId | null {
  if (!b3.b3Body_IsValid(bodyA) || !b3.b3Body_IsValid(bodyB)) return null;
  b3.b3Body_GetPosition(_posA, bodyA);
  b3.b3Body_GetRotation(_rotA, bodyA);
  b3.b3Body_GetPosition(_posB, bodyB);
  b3.b3Body_GetRotation(_rotB, bodyB);
  const mid = overlapMid(aabbA, aabbB);
  const def = b3.b3DefaultWeldJointDef();
  def.base.bodyIdA = bodyA;
  def.base.bodyIdB = bodyB;
  def.base.localFrameA = { position: worldToLocal(_posA, _rotA, mid), quaternion: invQuat(_rotA) };
  def.base.localFrameB = { position: worldToLocal(_posB, _rotB, mid), quaternion: invQuat(_rotB) };
  def.base.collideConnected = false;
  return b3.b3CreateWeldJoint(world, def);
}

export function destroyJoints(b3: Box3DModule, joints: b3JointId[]) {
  for (const j of joints) {
    if (b3.b3Joint_IsValid(j)) b3.b3DestroyJoint(j, false);
  }
}
