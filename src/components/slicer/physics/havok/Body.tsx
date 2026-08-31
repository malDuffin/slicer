import { useLayoutEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { HP_BodyId, HP_ShapeId } from "@babylonjs/havok";
import type { PhysBody } from "../../box3d/api";
import { setPieceBody } from "../../registry";
import { useHavok } from "./World";
import type { HavokLib } from "./load";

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

const GROUND = 1;
const PIECE = 2;
const IDENTITY: [number, number, number, number] = [0, 0, 0, 1];

function convex(hk: HavokLib, verts: Array<[number, number, number]>): HP_ShapeId | null {
  if (verts.length < 4) return null;
  const n = verts.length;
  const ptr = hk._malloc(n * 12);
  const base = ptr >> 2;
  for (let i = 0; i < n; i++) {
    hk.HEAPF32[base + i * 3] = verts[i][0];
    hk.HEAPF32[base + i * 3 + 1] = verts[i][1];
    hk.HEAPF32[base + i * 3 + 2] = verts[i][2];
  }
  const [, shape] = hk.HP_Shape_CreateConvexHull(ptr, n);
  hk._free(ptr);
  return shape;
}

function makeShape(
  hk: HavokLib,
  verts: Array<[number, number, number]> | undefined,
  hulls: Array<Array<[number, number, number]>> | undefined,
  size: [number, number, number] | undefined,
  density: number,
  friction: number,
  restitution: number,
  collide: "all" | "ground" | "floor",
): { shape: HP_ShapeId; extras: HP_ShapeId[] } {
  const extras: HP_ShapeId[] = [];
  const membership = collide === "ground" ? GROUND : PIECE;
  const mask = collide === "ground" ? PIECE : collide === "floor" ? GROUND : GROUND | PIECE;
  const material: [number, number, number, number, number] = [
    friction,
    friction,
    restitution,
    hk.MaterialCombine.MINIMUM,
    hk.MaterialCombine.MINIMUM,
  ];

  const finish = (shape: HP_ShapeId) => {
    hk.HP_Shape_SetDensity(shape, density);
    hk.HP_Shape_SetMaterial(shape, material);
    hk.HP_Shape_SetFilterInfo(shape, [membership, mask]);
    return shape;
  };

  if (size) {
    const [, box] = hk.HP_Shape_CreateBox([0, 0, 0], IDENTITY, [size[0], size[1], size[2]]);
    return { shape: finish(box), extras };
  }
  const parts = hulls?.length ? hulls : verts && verts.length >= 4 ? [verts] : [];
  if (parts.length === 1) {
    const hull = convex(hk, parts[0]);
    if (hull) return { shape: finish(hull), extras };
  }
  const [, container] = hk.HP_Shape_CreateContainer();
  for (const part of parts) {
    const child = convex(hk, part);
    if (!child) continue;
    extras.push(child);
    hk.HP_Shape_SetDensity(child, density);
    hk.HP_Shape_SetMaterial(child, material);
    hk.HP_Shape_SetFilterInfo(child, [membership, mask]);
    hk.HP_Shape_AddChild(container, child, [[0, 0, 0], IDENTITY, [1, 1, 1]]);
  }
  return { shape: finish(container), extras };
}

export function HavokBody({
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
  linearDamping = 0.1,
  angularDamping = 0.14,
  bodyRef,
  pieceId,
  collide = "all",
  children,
}: Props) {
  const { hk, world } = useHavok();
  const group = useRef<THREE.Group>(null);
  const idRef = useRef<HP_BodyId | null>(null);

  useLayoutEffect(() => {
    const { shape, extras } = makeShape(hk, verts, hulls, size, density, friction, restitution, collide);
    const [, body] = hk.HP_Body_Create();
    hk.HP_Body_SetShape(body, shape);
    hk.HP_Body_SetMotionType(body, type === "fixed" ? hk.MotionType.STATIC : hk.MotionType.DYNAMIC);
    const [, mass] = hk.HP_Shape_BuildMassProperties(shape);
    if (type !== "fixed") hk.HP_Body_SetMassProperties(body, mass);
    hk.HP_Body_SetLinearDamping(body, linearDamping);
    hk.HP_Body_SetAngularDamping(body, angularDamping);
    hk.HP_Body_SetQTransform(body, [position, quaternion]);
    if (linvel) hk.HP_Body_SetLinearVelocity(body, linvel);
    if (angvel) hk.HP_Body_SetAngularVelocity(body, angvel);
    if (type !== "fixed") {
      hk.HP_Body_SetGravityFactor(body, 1);
      hk.HP_Body_SetActivationControl(body, hk.ActivationControl.SIMULATION_CONTROLLED);
    }
    hk.HP_World_AddBody(world, body, false);
    idRef.current = body;

    const phys: PhysBody = {
      id: body,
      linvel: () => {
        const [, v] = hk.HP_Body_GetLinearVelocity(body);
        return v ?? [0, 0, 0];
      },
      angvel: () => {
        const [, v] = hk.HP_Body_GetAngularVelocity(body);
        return v ?? [0, 0, 0];
      },
      position: () => {
        const [, t] = hk.HP_Body_GetQTransform(body);
        return t?.[0] ?? [0, 0, 0];
      },
      rotation: () => {
        const [, t] = hk.HP_Body_GetQTransform(body);
        return t?.[1] ?? [0, 0, 0, 1];
      },
      setLinvel: (v) => {
        hk.HP_Body_SetLinearVelocity(body, v);
        hk.HP_Body_SetActivationState(body, hk.ActivationState.ACTIVE);
      },
      setAngvel: (v) => {
        hk.HP_Body_SetAngularVelocity(body, v);
        hk.HP_Body_SetActivationState(body, hk.ActivationState.ACTIVE);
      },
      setTransform: (p, q) => {
        hk.HP_Body_SetQTransform(body, [p, q]);
        hk.HP_Body_SetActivationState(body, hk.ActivationState.ACTIVE);
      },
      setDynamic: () => {
        hk.HP_Body_SetMotionType(body, hk.MotionType.DYNAMIC);
        const [, next] = hk.HP_Shape_BuildMassProperties(shape);
        hk.HP_Body_SetMassProperties(body, next);
        hk.HP_Body_SetGravityFactor(body, 1);
        hk.HP_Body_SetActivationControl(body, hk.ActivationControl.SIMULATION_CONTROLLED);
        hk.HP_Body_SetActivationState(body, hk.ActivationState.ACTIVE);
      },
      sleep: () => {
        hk.HP_Body_SetLinearVelocity(body, [0, 0, 0]);
        hk.HP_Body_SetAngularVelocity(body, [0, 0, 0]);
        hk.HP_Body_SetGravityFactor(body, 0);
        hk.HP_Body_SetActivationState(body, hk.ActivationState.INACTIVE);
      },
    };
    if (bodyRef) bodyRef.current = phys;
    if (pieceId) setPieceBody(pieceId, phys);

    return () => {
      if (bodyRef) bodyRef.current = null;
      if (pieceId) setPieceBody(pieceId, null);
      hk.HP_World_RemoveBody(world, body);
      hk.HP_Body_Release(body);
      hk.HP_Shape_Release(shape);
      for (const s of extras) hk.HP_Shape_Release(s);
      idRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hk, world]);

  useFrame(() => {
    const body = idRef.current;
    const g = group.current;
    if (!body || !g) return;
    const [, t] = hk.HP_Body_GetQTransform(body);
    if (!t) return;
    g.position.set(t[0][0], t[0][1], t[0][2]);
    g.quaternion.set(t[1][0], t[1][1], t[1][2], t[1][3]);
  });

  return (
    <group ref={group} position={position} quaternion={quaternion}>
      {children}
    </group>
  );
}
