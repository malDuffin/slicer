import { useLayoutEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PhysBody } from "../../box3d/api";
import { setPieceBody } from "../../registry";
import { useAmmo } from "./World";
import type { AmmoLib, AmmoRigid, AmmoShape } from "./load";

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

function makeShape(
  ammo: AmmoLib,
  verts: Array<[number, number, number]> | undefined,
  hulls: Array<Array<[number, number, number]>> | undefined,
  size: [number, number, number] | undefined,
): { shape: AmmoShape; extras: unknown[] } {
  const extras: unknown[] = [];
  if (size) {
    const half = new ammo.btVector3(size[0] / 2, size[1] / 2, size[2] / 2);
    extras.push(half);
    return { shape: new ammo.btBoxShape(half), extras };
  }
  const parts = hulls?.length ? hulls : verts && verts.length >= 4 ? [verts] : [];
  if (parts.length === 1) {
    const hull = new ammo.btConvexHullShape();
    for (const v of parts[0]) {
      const p = new ammo.btVector3(v[0], v[1], v[2]);
      hull.addPoint(p, true);
      extras.push(p);
    }
    return { shape: hull, extras };
  }
  const compound = new ammo.btCompoundShape(true);
  const ident = new ammo.btTransform();
  ident.setIdentity();
  extras.push(ident);
  for (const part of parts) {
    const hull = new ammo.btConvexHullShape();
    for (const v of part) {
      const p = new ammo.btVector3(v[0], v[1], v[2]);
      hull.addPoint(p, true);
      extras.push(p);
    }
    extras.push(hull);
    compound.addChildShape(ident, hull);
  }
  return { shape: compound, extras };
}

export function AmmoBody({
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
  const { ammo, world } = useAmmo();
  const group = useRef<THREE.Group>(null);
  const bodyRefAmmo = useRef<AmmoRigid | null>(null);
  const scratch = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    const { shape, extras } = makeShape(ammo, verts, hulls, size);
    const local = new ammo.btTransform();
    local.setIdentity();
    const origin = new ammo.btVector3(position[0], position[1], position[2]);
    const rot = new ammo.btQuaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]);
    local.setOrigin(origin);
    local.setRotation(rot);
    const motion = new ammo.btDefaultMotionState(local);
    const inertia = new ammo.btVector3(0, 0, 0);
    const mass = type === "fixed" ? 0 : Math.max(0.2, density);
    if (mass > 0) shape.calculateLocalInertia(mass, inertia);
    const info = new ammo.btRigidBodyConstructionInfo(mass, motion, shape, inertia);
    const body = new ammo.btRigidBody(info);
    body.setFriction(friction);
    body.setRestitution(restitution);
    body.setDamping(linearDamping, angularDamping);
    if (type !== "fixed") body.activate(true);
    if (ccd) {
      body.setCcdMotionThreshold(0.02);
      body.setCcdSweptSphereRadius(0.04);
    }
    const groupBits = collide === "ground" ? GROUND : PIECE;
    const mask = collide === "ground" ? PIECE : collide === "floor" ? GROUND : GROUND | PIECE;
    world.addRigidBody(body, groupBits, mask);
    if (linvel) {
      const v = new ammo.btVector3(linvel[0], linvel[1], linvel[2]);
      body.setLinearVelocity(v);
      extras.push(v);
    }
    if (angvel) {
      const v = new ammo.btVector3(angvel[0], angvel[1], angvel[2]);
      body.setAngularVelocity(v);
      extras.push(v);
    }
    extras.push(local, origin, rot, motion, inertia, info, shape);
    bodyRefAmmo.current = body;

    const tmpT = new ammo.btTransform();
    const tmpV = new ammo.btVector3(0, 0, 0);
    extras.push(tmpT, tmpV);

    const phys: PhysBody = {
      id: body,
      linvel: () => {
        const v = body.getLinearVelocity();
        return [v.x(), v.y(), v.z()];
      },
      angvel: () => {
        const v = body.getAngularVelocity();
        return [v.x(), v.y(), v.z()];
      },
      position: () => {
        body.getMotionState().getWorldTransform(tmpT);
        const o = tmpT.getOrigin();
        return [o.x(), o.y(), o.z()];
      },
      rotation: () => {
        body.getMotionState().getWorldTransform(tmpT);
        const q = tmpT.getRotation();
        return [q.x(), q.y(), q.z(), q.w()];
      },
      setLinvel: (v) => {
        tmpV.setValue(v[0], v[1], v[2]);
        body.setLinearVelocity(tmpV);
        body.activate(true);
      },
      setAngvel: (v) => {
        tmpV.setValue(v[0], v[1], v[2]);
        body.setAngularVelocity(tmpV);
        body.activate(true);
      },
      setTransform: (p, q) => {
        tmpT.setIdentity();
        tmpV.setValue(p[0], p[1], p[2]);
        tmpT.setOrigin(tmpV);
        const qq = new ammo.btQuaternion(q[0], q[1], q[2], q[3]);
        tmpT.setRotation(qq);
        ammo.destroy(qq);
        body.setCenterOfMassTransform(tmpT);
        body.getMotionState().setWorldTransform(tmpT);
        body.activate(true);
      },
      setDynamic: () => {
        shape.calculateLocalInertia(Math.max(0.2, density), inertia);
        body.setMassProps(Math.max(0.2, density), inertia);
        body.updateInertiaTensor();
        body.setCollisionFlags(body.getCollisionFlags() & ~1);
        body.activate(true);
      },
      sleep: () => {
        tmpV.setValue(0, 0, 0);
        body.setLinearVelocity(tmpV);
        body.setAngularVelocity(tmpV);
        body.setActivationState(2);
      },
    };
    if (bodyRef) bodyRef.current = phys;
    if (pieceId) setPieceBody(pieceId, phys);

    return () => {
      if (bodyRef) bodyRef.current = null;
      if (pieceId) setPieceBody(pieceId, null);
      world.removeRigidBody(body);
      ammo.destroy(body);
      for (const obj of extras) ammo.destroy(obj);
      bodyRefAmmo.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ammo, world]);

  useFrame(() => {
    const body = bodyRefAmmo.current;
    const g = group.current;
    if (!body || !g) return;
    const t = body.getCenterOfMassTransform();
    const o = t.getOrigin();
    const q = t.getRotation();
    g.position.set(o.x(), o.y(), o.z());
    g.quaternion.set(q.x(), q.y(), q.z(), q.w());
  });

  return (
    <group ref={group} position={position} quaternion={quaternion}>
      <group ref={scratch} />
      {children}
    </group>
  );
}
