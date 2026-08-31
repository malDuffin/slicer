import { useLayoutEffect, useRef } from "react";
import type { b3BodyId, b3JointId } from "box3d.js";
import * as THREE from "three";
import { useBox3D } from "./box3d/World";
import { useSlicer } from "./store";
import { getPieceBody } from "./registry";
import { aabbsTouch, destroyJoints, isGlueable, pieceWorldAabb, weldPair } from "./glue";

declare global {
  interface Window {
    __glue?: { glueable: number; bodies: number; welds: number };
    __slicerPieces?: Array<{
      id: string;
      fixed: boolean;
      glued: boolean;
      gen: number;
      y: number;
      sx: number;
      sy: number;
      sz: number;
    }>;
  }
}

function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function Glue() {
  const pieces = useSlicer((s) => s.pieces);
  const { b3, world } = useBox3D();
  const joints = useRef(new Map<string, b3JointId>());

  useLayoutEffect(() => {
    return () => {
      destroyJoints(b3, [...joints.current.values()]);
      joints.current.clear();
    };
  }, [b3, world]);

  useLayoutEffect(() => {
    const glueable = pieces.filter(isGlueable);
    const items = [];
    for (const piece of glueable) {
      const body = getPieceBody(piece.id);
      if (!body || !b3.b3Body_IsValid(body.id as b3BodyId)) continue;
      items.push({ piece, body: body.id as b3BodyId, aabb: pieceWorldAabb(piece) });
    }

    const wanted = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.piece.fixed !== b.piece.fixed) continue;
        if (!aabbsTouch(a.aabb, b.aabb)) continue;
        const key = pairKey(a.piece.id, b.piece.id);
        wanted.add(key);
        const existing = joints.current.get(key);
        if (existing && b3.b3Joint_IsValid(existing)) continue;
        const joint = weldPair(b3, world, a.body, b.body, a.aabb, b.aabb);
        if (joint) joints.current.set(key, joint);
      }
    }

    for (const [key, joint] of joints.current) {
      if (wanted.has(key) && b3.b3Joint_IsValid(joint)) continue;
      if (b3.b3Joint_IsValid(joint)) b3.b3DestroyJoint(joint, false);
      joints.current.delete(key);
    }

    if (typeof window !== "undefined") {
      window.__glue = { glueable: glueable.length, bodies: items.length, welds: joints.current.size };
      if (window.__box3d) window.__box3d.welds = joints.current.size;
      window.__slicerPieces = pieces.map((p) => {
        const box = new THREE.Box3();
        for (const [x, y, z] of p.verts) box.expandByPoint(new THREE.Vector3(x, y, z));
        const s = box.getSize(new THREE.Vector3());
        return {
          id: p.id,
          fixed: p.fixed,
          glued: p.glued !== false,
          gen: p.generation,
          y: +p.position[1].toFixed(3),
          sx: +s.x.toFixed(3),
          sy: +s.y.toFixed(3),
          sz: +s.z.toFixed(3),
        };
      });
    }
  }, [b3, world, pieces]);

  return null;
}
