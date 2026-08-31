import { useMemo, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import { ConvexHullCollider, CuboidCollider, RigidBody, interactionGroups } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import type { PhysBody } from "../box3d/api";
import { setPieceBody } from "../registry";

type Props = {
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

const GROUND = 0;
const PIECE = 1;
const ZERO: [number, number, number] = [0, 0, 0];

function flat(verts: Array<[number, number, number]>) {
  const out: number[] = [];
  for (const v of verts) out.push(v[0], v[1], v[2]);
  return out;
}

function vec(v: { x: number; y: number; z: number } | undefined | null, fallback: [number, number, number] = ZERO): [number, number, number] {
  if (!v) return fallback;
  return [v.x, v.y, v.z];
}

function makePhys(body: RapierRigidBody): PhysBody {
  return {
    id: body,
    linvel: () => vec(body.linvel()),
    angvel: () => vec(body.angvel()),
    position: () => vec(body.translation()),
    rotation: () => {
      const q = body.rotation();
      if (!q) return [0, 0, 0, 1];
      return [q.x, q.y, q.z, q.w];
    },
    setLinvel: (v) => body.setLinvel({ x: v[0], y: v[1], z: v[2] }, true),
    setAngvel: (v) => body.setAngvel({ x: v[0], y: v[1], z: v[2] }, true),
    setTransform: (p, q) => {
      body.setTranslation({ x: p[0], y: p[1], z: p[2] }, true);
      body.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true);
    },
    setDynamic: () => {
      body.setBodyType(0, true);
      body.wakeUp();
    },
    sleep: () => {
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.sleep();
    },
  };
}

export function RapierBody({
  type,
  position,
  quaternion = [0, 0, 0, 1],
  verts,
  hulls,
  size,
  linvel,
  angvel,
  friction = 0.78,
  restitution = 0.12,
  density = 1.2,
  ccd = false,
  linearDamping = 0.1,
  angularDamping = 0.14,
  bodyRef,
  pieceId,
  collide = "all",
  children,
}: Props) {
  const groups =
    collide === "ground"
      ? interactionGroups(GROUND, [PIECE])
      : collide === "floor"
        ? interactionGroups(PIECE, [GROUND])
        : interactionGroups(PIECE, [GROUND, PIECE]);
  const parts = hulls?.length ? hulls : verts && verts.length >= 4 ? [verts] : [];
  const euler = useMemo(() => {
    const e = new THREE.Euler();
    e.setFromQuaternion(new THREE.Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]));
    return [e.x, e.y, e.z] as [number, number, number];
  }, [quaternion]);

  const bind = (body: RapierRigidBody | null) => {
    if (!body) {
      if (bodyRef) bodyRef.current = null;
      if (pieceId) setPieceBody(pieceId, null);
      return;
    }
    const phys = makePhys(body);
    if (bodyRef) bodyRef.current = phys;
    if (pieceId) setPieceBody(pieceId, phys);
  };

  return (
    <RigidBody
      ref={bind}
      type={type}
      position={position}
      rotation={euler}
      friction={friction}
      restitution={restitution}
      density={density}
      ccd={ccd}
      linearDamping={linearDamping}
      angularDamping={angularDamping}
      linearVelocity={linvel ?? ZERO}
      angularVelocity={angvel ?? ZERO}
      colliders={false}
      canSleep
      collisionGroups={groups}
    >
      {size ? (
        <CuboidCollider
          args={[size[0] / 2, size[1] / 2, size[2] / 2]}
          friction={friction}
          restitution={restitution}
          density={density}
          collisionGroups={groups}
        />
      ) : (
        parts.map((h, i) =>
          h.length >= 4 ? (
            <ConvexHullCollider
              key={i}
              args={[flat(h)]}
              friction={friction}
              restitution={restitution}
              density={density}
              collisionGroups={groups}
            />
          ) : null,
        )
      )}
      {children}
    </RigidBody>
  );
}
