import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { planeFromScreenSwipe, planeAcrossExtent } from "./clip";
import { applyCutFromHandle, applySwipeCut } from "./cut";
import { findHandleByObject, type PieceHandle } from "./registry";
import { unlockAudio } from "./audio";
import { useSlicer } from "./store";
import { useFx } from "./fx/store";

const ndc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const TAP_PX = 10;
const _size = new THREE.Vector3();
const _box = new THREE.Box3();

function extentPlane(hit: THREE.Vector3, object: THREE.Object3D) {
  const mesh = object as THREE.Mesh;
  if (mesh.geometry) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) {
      _box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      _box.getSize(_size);
      return planeAcrossExtent(hit, _size);
    }
  }
  return null;
}

type Contact = {
  handle: PieceHandle;
  sx: number;
  sy: number;
  point: THREE.Vector3;
};

export function PointerSlicer() {
  const { camera, gl, scene } = useThree();
  const lastHit = useRef<THREE.Vector3 | null>(null);
  const startPx = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);
  const didSwipeCut = useRef(false);
  const contact = useRef<Contact | null>(null);
  const worldStroke = useRef<Array<[number, number, number]>>([]);

  useEffect(() => {
    const el = gl.domElement;

    const hitAt = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const h of hits) {
        const handle = findHandleByObject(h.object);
        if (handle) return { handle, point: h.point.clone() };
      }
      return null;
    };

    const uiBlock = (e: Event) => {
      const t = e.target as HTMLElement | null;
      return !!t?.closest?.("button, select, a, label, input");
    };

    const trySwipe = (e: PointerEvent, from: { x: number; y: number }) => {
      if (didSwipeCut.current) return;
      const rect = el.getBoundingClientRect();
      const hint = lastHit.current ?? contact.current?.point ?? null;
      if (applySwipeCut(camera, from.x, from.y, e.clientX, e.clientY, rect.width, rect.height, hint)) {
        didSwipeCut.current = true;
      }
    };

    const cutExit = (e: PointerEvent, live: Contact) => {
      trySwipe(e, { x: live.sx, y: live.sy });
    };

    const onDown = (e: PointerEvent) => {
      if (useSlicer.getState().tool !== "cut") return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (uiBlock(e)) return;
      unlockAudio();
      dragging.current = true;
      didSwipeCut.current = false;
      startPx.current = { x: e.clientX, y: e.clientY };
      worldStroke.current = [];
      useSlicer.getState().setCutting(true);
      useFx.getState().beginTrail(e.clientX, e.clientY);
      const hit = hitAt(e);
      lastHit.current = hit?.point.clone() ?? null;
      contact.current = hit
        ? { handle: hit.handle, sx: e.clientX, sy: e.clientY, point: hit.point.clone() }
        : null;
      if (hit) {
        worldStroke.current.push([hit.point.x, hit.point.y, hit.point.z]);
        useFx.getState().setWorldStroke([...worldStroke.current]);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging.current) return;
      if (useSlicer.getState().tool !== "cut") return;
      useFx.getState().pushTrail(e.clientX, e.clientY);
      const start = startPx.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dx * dx + dy * dy < TAP_PX * TAP_PX) return;

      const hit = hitAt(e);
      const volley = useSlicer.getState().mode === "volley";
      const through = useSlicer.getState().throughCut && !volley;
      const live = contact.current;

      if (through) {
        if (live && !hit) {
          cutExit(e, live);
          contact.current = null;
          lastHit.current = null;
          return;
        }
        if (live && hit && hit.handle.id !== live.handle.id) {
          cutExit(e, live);
          contact.current = { handle: hit.handle, sx: e.clientX, sy: e.clientY, point: hit.point.clone() };
        } else if (!live && hit) {
          contact.current = { handle: hit.handle, sx: e.clientX, sy: e.clientY, point: hit.point.clone() };
        }
        if (hit) {
          useSlicer.getState().setCutting(true);
          lastHit.current = hit.point;
          const last = worldStroke.current[worldStroke.current.length - 1];
          if (!last || Math.hypot(hit.point.x - last[0], hit.point.y - last[1], hit.point.z - last[2]) > 0.012) {
            worldStroke.current.push([hit.point.x, hit.point.y, hit.point.z]);
            if (worldStroke.current.length > 48) worldStroke.current.shift();
            useFx.getState().setWorldStroke([...worldStroke.current]);
          }
        }
        return;
      }

      const rect = el.getBoundingClientRect();
      trySwipe(e, start);
      if (hit) {
        useSlicer.getState().setCutting(true);
        lastHit.current = hit.point;
        const last = worldStroke.current[worldStroke.current.length - 1];
        if (!last || Math.hypot(hit.point.x - last[0], hit.point.y - last[1], hit.point.z - last[2]) > 0.012) {
          worldStroke.current.push([hit.point.x, hit.point.y, hit.point.z]);
          if (worldStroke.current.length > 48) worldStroke.current.shift();
          useFx.getState().setWorldStroke([...worldStroke.current]);
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!dragging.current) return;
      dragging.current = false;
      const start = startPx.current;
      startPx.current = null;
      useSlicer.getState().setCutting(false);
      useFx.getState().endTrail();
      worldStroke.current = [];
      const through = useSlicer.getState().throughCut && useSlicer.getState().mode !== "volley";
      const live = contact.current;
      contact.current = null;
      if (useSlicer.getState().tool !== "cut") {
        lastHit.current = null;
        return;
      }
      if (through) {
        const now = hitAt(e);
        if (live && !now) cutExit(e, live);
        if (!didSwipeCut.current && start) {
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (dx * dx + dy * dy > TAP_PX * TAP_PX) trySwipe(e, start);
        }
        lastHit.current = null;
        didSwipeCut.current = false;
        return;
      }
      if (!didSwipeCut.current && start) {
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (dx * dx + dy * dy > TAP_PX * TAP_PX) {
          trySwipe(e, start);
        } else {
          const now = hitAt(e);
          if (now) {
            const across = extentPlane(now.point, now.handle.mesh);
            applyCutFromHandle(now.handle, across ?? planeFromScreenSwipe(now.point, camera, 0, 0, 0, 0, 1, 1));
          }
        }
      }
      lastHit.current = null;
      didSwipeCut.current = false;
    };

    el.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [camera, gl, scene]);

  return null;
}
