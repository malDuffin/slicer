import type { MutableRefObject, ReactNode } from "react";
import { useSlicer } from "../store";
import { Box3DBody } from "../box3d/Body";
import { RapierBody } from "./RapierBody";
import { AmmoBody } from "./ammo/Body";
import { HavokBody } from "./havok/Body";
import type { PhysBody } from "../box3d/api";

export type PhysicsBodyProps = {
  type: "fixed" | "dynamic";
  position: [number, number, number];
  quaternion?: [number, number, number, number];
  verts?: Array<[number, number, number]>;
  hulls?: Array<Array<[number, number, number]>>;
  size?: [number, number, number];
  linvel?: [number, number, number];
  angvel?: [number, number, number];
  friction?: number;
  restitution?: number;
  density?: number;
  ccd?: boolean;
  linearDamping?: number;
  angularDamping?: number;
  bodyRef?: MutableRefObject<PhysBody | null>;
  pieceId?: string;
  collide?: "all" | "ground" | "floor";
  children?: ReactNode;
};

export function PhysicsBody(props: PhysicsBodyProps) {
  const engine = useSlicer((s) => s.physicsEngine);
  if (engine === "rapier") return <RapierBody {...props} />;
  if (engine === "ammo") return <AmmoBody {...props} />;
  if (engine === "havok") return <HavokBody {...props} />;
  return <Box3DBody {...props} />;
}
