import { useLayoutEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Box3DModule, b3BodyId, b3BodyType } from "box3d.js";
import { useBox3D } from "./World";
import type { PhysBody } from "./api";
import { setPieceBody } from "../registry";

const _pos: [number, number, number] = [0, 0, 0];
const _quat: [number, number, number, number] = [0, 0, 0, 1];
const _lin: [number, number, number] = [0, 0, 0];
const _ang: [number, number, number] = [0, 0, 0];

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
  /** Pieces collide with the floor only so concave shards don't lock and jiggle. */
  collide?: "all" | "ground" | "floor";
  children?: ReactNode;
};

const GROUND = 1n;
const PIECE = 2n;

function asBodyType(b3: Box3DModule, type: "fixed" | "dynamic"): b3BodyType {
  return type === "fixed" ? b3.b3BodyType.b3_staticBody : b3.b3BodyType.b3_dynamicBody;
}

function attachShape(
  b3: Box3DModule,
  body: b3BodyId,
  verts: Array<[number, number, number]> | undefined,
  size: [number, number, number] | undefined,
  friction: number,
  restitution: number,
  density: number,
  collide: "all" | "ground" | "floor",
) {
  const sd = b3.b3DefaultShapeDef();
  sd.baseMaterial.friction = friction;
  sd.baseMaterial.restitution = restitution;
  sd.density = density;
  if (collide === "ground") {
    sd.filter.categoryBits = GROUND;
    sd.filter.maskBits = PIECE;
  } else if (collide === "floor") {
    sd.filter.categoryBits = PIECE;
    sd.filter.maskBits = GROUND;
  } else {
    sd.filter.categoryBits = PIECE;
    sd.filter.maskBits = GROUND | PIECE;
  }

  if (size) {
    b3.b3CreateBoxShape(body, sd, size[0] / 2, size[1] / 2, size[2] / 2);
    return;
  }
  if (verts && verts.length >= 4) {
    const flat: number[] = [];
    for (const v of verts) flat.push(v[0], v[1], v[2]);
    const hull = b3.b3CreateHull(flat);
    if (hull) {
      b3.b3CreateHullShape(body, sd, hull);
      b3.b3DestroyHull(hull);
      return;
    }
    const box = new THREE.Box3();
    for (const v of verts) box.expandByPoint(new THREE.Vector3(v[0], v[1], v[2]));
    const s = box.getSize(new THREE.Vector3());
    b3.b3CreateBoxShape(
      body,
      sd,
      Math.max(0.008, s.x / 2),
      Math.max(0.008, s.y / 2),
      Math.max(0.008, s.z / 2),
    );
  }
}

export function Box3DBody({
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
  density = 280,
  ccd = false,
  linearDamping = 0.1,
  angularDamping = 0.14,
  bodyRef,
  pieceId,
  collide = "all",
  children,
}: Props) {
  const { b3, world } = useBox3D();
  const group = useRef<THREE.Group>(null);
  const idRef = useRef<b3BodyId | null>(null);

  useLayoutEffect(() => {
    const bd = b3.b3DefaultBodyDef();
    bd.type = asBodyType(b3, type);
    bd.position = [position[0], position[1], position[2]];
    bd.rotation = [quaternion[0], quaternion[1], quaternion[2], quaternion[3]];
    if (linvel) bd.linearVelocity = [linvel[0], linvel[1], linvel[2]];
    if (angvel) bd.angularVelocity = [angvel[0], angvel[1], angvel[2]];
    bd.linearDamping = linearDamping;
    bd.angularDamping = angularDamping;
    bd.isBullet = ccd;
    bd.isAwake = true;
    const body = b3.b3CreateBody(world, bd);
    if (hulls?.length) {
      for (const h of hulls) attachShape(b3, body, h, undefined, friction, restitution, density, collide);
    } else {
      attachShape(b3, body, verts, size, friction, restitution, density, collide);
    }
    if (type !== "fixed") {
      b3.b3Body_SetType(body, b3.b3BodyType.b3_dynamicBody);
      b3.b3Body_ApplyMassFromShapes(body);
      b3.b3Body_SetGravityScale(body, 1);
      b3.b3Body_EnableSleep(body, true);
      b3.b3Body_SetAwake(body, true);
    }
    idRef.current = body;
    const phys: PhysBody = {
      id: body,
      linvel: () => {
        b3.b3Body_GetLinearVelocity(_lin, body);
        return [_lin[0], _lin[1], _lin[2]];
      },
      angvel: () => {
        b3.b3Body_GetAngularVelocity(_ang, body);
        return [_ang[0], _ang[1], _ang[2]];
      },
      position: () => {
        b3.b3Body_GetPosition(_pos, body);
        return [_pos[0], _pos[1], _pos[2]];
      },
      rotation: () => {
        b3.b3Body_GetRotation(_quat, body);
        return [_quat[0], _quat[1], _quat[2], _quat[3]];
      },
      setLinvel: (v) => {
        if (!b3.b3Body_IsValid(body)) return;
        b3.b3Body_SetLinearVelocity(body, v);
        b3.b3Body_SetAwake(body, true);
      },
      setAngvel: (v) => {
        if (!b3.b3Body_IsValid(body)) return;
        b3.b3Body_SetAngularVelocity(body, v);
        b3.b3Body_SetAwake(body, true);
      },
      setTransform: (p, q) => {
        if (!b3.b3Body_IsValid(body)) return;
        b3.b3Body_SetTransform(body, p, q);
        b3.b3Body_SetAwake(body, true);
      },
      setDynamic: () => {
        if (!b3.b3Body_IsValid(body)) return;
        b3.b3Body_SetType(body, b3.b3BodyType.b3_dynamicBody);
        b3.b3Body_ApplyMassFromShapes(body);
        b3.b3Body_SetGravityScale(body, 1);
        b3.b3Body_EnableSleep(body, true);
        b3.b3Body_SetAwake(body, true);
      },
      sleep: () => {
        if (!b3.b3Body_IsValid(body)) return;
        b3.b3Body_SetLinearVelocity(body, [0, 0, 0]);
        b3.b3Body_SetAngularVelocity(body, [0, 0, 0]);
        b3.b3Body_SetGravityScale(body, 0);
        b3.b3Body_EnableSleep(body, true);
        b3.b3Body_SetAwake(body, false);
      },
    };
    if (bodyRef) bodyRef.current = phys;
    if (pieceId) setPieceBody(pieceId, phys);
    return () => {
      if (bodyRef) bodyRef.current = null;
      if (pieceId) setPieceBody(pieceId, null);
      if (b3.b3Body_IsValid(body)) b3.b3DestroyBody(body);
      idRef.current = null;
    };
    // Spawn pose / velocities are captured at mount (smash / cut remount via new ids).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b3, world]);

  useLayoutEffect(() => {
    const body = idRef.current;
    if (!body || !b3.b3Body_IsValid(body)) return;
    b3.b3Body_SetType(body, asBodyType(b3, type));
    if (type !== "fixed") {
      b3.b3Body_SetType(body, b3.b3BodyType.b3_dynamicBody);
      b3.b3Body_ApplyMassFromShapes(body);
      b3.b3Body_SetGravityScale(body, 1);
      b3.b3Body_EnableSleep(body, true);
      b3.b3Body_SetAwake(body, true);
    }
  }, [b3, type]);

  useFrame(() => {
    const body = idRef.current;
    const g = group.current;
    if (!body || !g || !b3.b3Body_IsValid(body)) return;
    b3.b3Body_GetPosition(_pos, body);
    b3.b3Body_GetRotation(_quat, body);
    g.position.set(_pos[0], _pos[1], _pos[2]);
    g.quaternion.set(_quat[0], _quat[1], _quat[2], _quat[3]);
    if (type === "fixed") return;
    if (!b3.b3Body_IsAwake(body)) return;
    if (_pos[1] < -0.02) {
      _pos[1] = 0.04;
      b3.b3Body_SetTransform(body, _pos, _quat);
      g.position.y = _pos[1];
    }
    b3.b3Body_GetLinearVelocity(_lin, body);
    b3.b3Body_GetAngularVelocity(_ang, body);
    const speed =
      _lin[0] * _lin[0] + _lin[1] * _lin[1] + _lin[2] * _lin[2] + _ang[0] * _ang[0] + _ang[1] * _ang[1] + _ang[2] * _ang[2];
    if (_pos[1] > 0.02 && _pos[1] < 0.7 && speed < 0.9 && _lin[1] < 0.15) {
      _lin[0] *= 0.45;
      _lin[1] = Math.min(_lin[1], 0) * 0.2;
      _lin[2] *= 0.45;
      _ang[0] *= 0.4;
      _ang[1] *= 0.4;
      _ang[2] *= 0.4;
      b3.b3Body_SetLinearVelocity(body, _lin);
      b3.b3Body_SetAngularVelocity(body, _ang);
    }
  });

  return (
    <group ref={group} position={position} quaternion={quaternion}>
      {children}
    </group>
  );
}
