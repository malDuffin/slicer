export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export type Piece = {
  id: string;
  verts: Array<[number, number, number]>;
  position: Vec3;
  quaternion: Quat;
  fixed: boolean;
  generation: number;
  /** Original assembly parts stay welded. Smash / cut shards set this false. */
  glued?: boolean;
  /** Convex sub-hulls when the object is combined into one body. */
  hulls?: Array<Array<[number, number, number]>>;
  color?: [number, number, number];
  linvel?: Vec3;
  angvel?: Vec3;
  /** Volley split share, 0–100. */
  share?: number;
};

export type ToolMode = "cut" | "orbit";
export type LookMode = "wire" | "solid" | "both";
export type XrWeapon = "point" | "sword";
export type PhysicsEngine = "box3d" | "rapier" | "ammo" | "havok";

export const PHYSICS_ENGINES: Array<{ id: PhysicsEngine; label: string }> = [
  { id: "box3d", label: "Box3D WASM" },
  { id: "rapier", label: "Rapier" },
  { id: "ammo", label: "Ammo.js (Bullet)" },
  { id: "havok", label: "Havok (Babylon)" },
];

export function parsePhysicsEngine(value: unknown): PhysicsEngine {
  return PHYSICS_ENGINES.some((e) => e.id === value) ? (value as PhysicsEngine) : "box3d";
}

export const LOOK_CYCLE: LookMode[] = ["wire", "solid", "both"];

export function nextLook(look: LookMode): LookMode {
  return LOOK_CYCLE[(LOOK_CYCLE.indexOf(look) + 1) % LOOK_CYCLE.length];
}

export const MAX_GENERATION = 8;
export const MAX_PIECES = 80;
