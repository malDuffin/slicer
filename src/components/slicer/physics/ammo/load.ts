type AmmoFactory = (opts?: object) => Promise<AmmoLib>;
export type AmmoLib = {
  destroy: (obj: unknown) => void;
  btDefaultCollisionConfiguration: new () => unknown;
  btCollisionDispatcher: new (cfg: unknown) => unknown;
  btDbvtBroadphase: new () => unknown;
  btSequentialImpulseConstraintSolver: new () => unknown;
  btDiscreteDynamicsWorld: new (a: unknown, b: unknown, c: unknown, d: unknown) => AmmoWorld;
  btVector3: new (x: number, y: number, z: number) => AmmoVec;
  btQuaternion: new (x: number, y: number, z: number, w: number) => AmmoQuat;
  btTransform: new () => AmmoTransform;
  btBoxShape: new (half: AmmoVec) => AmmoShape;
  btConvexHullShape: new () => AmmoHull;
  btCompoundShape: new (enableDynamicAabb?: boolean) => AmmoCompound;
  btDefaultMotionState: new (t: AmmoTransform) => AmmoMotion;
  btRigidBodyConstructionInfo: new (mass: number, motion: AmmoMotion, shape: AmmoShape, inertia: AmmoVec) => unknown;
  btRigidBody: new (info: unknown) => AmmoRigid;
};

export type AmmoVec = { setValue: (x: number, y: number, z: number) => void; x: () => number; y: () => number; z: () => number; op_mul: (s: number) => AmmoVec };
export type AmmoQuat = { setValue: (x: number, y: number, z: number, w: number) => void; x: () => number; y: () => number; z: () => number; w: () => number };
export type AmmoTransform = {
  setIdentity: () => void;
  setOrigin: (v: AmmoVec) => void;
  setRotation: (q: AmmoQuat) => void;
  getOrigin: () => AmmoVec;
  getRotation: () => AmmoQuat;
};
export type AmmoShape = { calculateLocalInertia: (mass: number, inertia: AmmoVec) => void };
export type AmmoHull = AmmoShape & { addPoint: (v: AmmoVec, recalc: boolean) => void };
export type AmmoCompound = AmmoShape & { addChildShape: (t: AmmoTransform, s: AmmoShape) => void };
export type AmmoMotion = { getWorldTransform: (t: AmmoTransform) => void; setWorldTransform: (t: AmmoTransform) => void };
export type AmmoRigid = {
  setFriction: (n: number) => void;
  setRestitution: (n: number) => void;
  setDamping: (lin: number, ang: number) => void;
  setLinearVelocity: (v: AmmoVec) => void;
  setAngularVelocity: (v: AmmoVec) => void;
  getLinearVelocity: () => AmmoVec;
  getAngularVelocity: () => AmmoVec;
  getMotionState: () => AmmoMotion;
  getCenterOfMassTransform: () => AmmoTransform;
  setCenterOfMassTransform: (t: AmmoTransform) => void;
  activate: (force?: boolean) => void;
  setActivationState: (s: number) => void;
  setMassProps: (mass: number, inertia: AmmoVec) => void;
  updateInertiaTensor: () => void;
  setCcdMotionThreshold: (n: number) => void;
  setCcdSweptSphereRadius: (n: number) => void;
  getCollisionFlags: () => number;
  setCollisionFlags: (n: number) => void;
};
export type AmmoWorld = {
  setGravity: (v: AmmoVec) => void;
  addRigidBody: (b: AmmoRigid, group?: number, mask?: number) => void;
  removeRigidBody: (b: AmmoRigid) => void;
  stepSimulation: (dt: number, max: number, fixed: number) => void;
};

let pending: Promise<AmmoLib> | null = null;

export function loadAmmo(): Promise<AmmoLib> {
  if (!pending) {
    pending = (async () => {
      const wasmUrl = (await import("ammojs3/dist/ammo.wasm.wasm?url")).default as string;
      const mod = (await import("ammojs3/dist/ammo.wasm.js")) as { default?: AmmoFactory };
      const factory = (mod.default ?? (mod as unknown as AmmoFactory)) as AmmoFactory;
      return factory({ locateFile: () => wasmUrl });
    })();
  }
  return pending;
}
