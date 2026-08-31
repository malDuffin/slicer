import type { Object3D } from "three";
import type { PhysBody } from "./box3d/api";

export type PieceHandle = {
  id: string;
  mesh: Object3D;
  getBody: () => PhysBody | null;
};

const handles = new Map<string, PieceHandle>();
const bodies = new Map<string, PhysBody>();

export function registerPiece(handle: PieceHandle) {
  handles.set(handle.id, handle);
}

export function unregisterPiece(id: string) {
  handles.delete(id);
}

export function getHandle(id: string) {
  return handles.get(id);
}

export function setPieceBody(id: string, body: PhysBody | null) {
  if (body) bodies.set(id, body);
  else bodies.delete(id);
}

export function getPieceBody(id: string) {
  return bodies.get(id) ?? null;
}

export function findHandleByObject(obj: Object3D | null): PieceHandle | undefined {
  let cur: Object3D | null = obj;
  while (cur) {
    const id = cur.userData?.pieceId as string | undefined;
    if (id) return handles.get(id);
    cur = cur.parent;
  }
  return undefined;
}
