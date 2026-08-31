export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export type PhysBody = {
  id: unknown;
  linvel: () => Vec3;
  angvel: () => Vec3;
  position: () => Vec3;
  rotation: () => Quat;
  setLinvel: (v: Vec3) => void;
  setAngvel: (v: Vec3) => void;
  setTransform: (p: Vec3, q: Quat) => void;
  setDynamic: () => void;
  sleep: () => void;
};
