import * as THREE from "three";
import { recenter, splitConvex, centroidOf, splitMeshGeometry, hullFromGeometry, hullsFromGeometry, averageVertexColor, ribbonFromLoops, orderLoopOnPlane, planeFromScreenSwipe } from "./clip";
import { playSlice } from "./audio";
import { useSlicer } from "./store";
import { useFx } from "./fx/store";
import { MAX_GENERATION, MAX_PIECES, type Piece } from "./types";
import { getHandle, type PieceHandle } from "./registry";
import type { PhysBody } from "./box3d/api";
import { getPaint, setPaint, setCutGlow } from "./paint";
import { dumpVolleyMomentum } from "./volley";
import { playRealtime } from "./audio";

const lastByPiece = new Map<string, number>();
const _fallback = new THREE.Vector3(0.78, 0.76, 0.7);

function pieceFromMesh(
  geo: THREE.BufferGeometry,
  meshWorld: THREE.Matrix4,
  worldQuat: THREE.Quaternion,
  live: Piece,
  sign: number,
  worldPlane: THREE.Plane,
  lin: [number, number, number],
  ang: [number, number, number],
  loops: THREE.Vector3[][],
): Piece | null {
  const paintCenter = (() => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    return geo.boundingBox ? geo.boundingBox.getCenter(new THREE.Vector3()) : new THREE.Vector3();
  })();
  geo.translate(-paintCenter.x, -paintCenter.y, -paintCenter.z);
  const clusters = hullsFromGeometry(geo);
  if (!clusters.length || clusters.every((h) => h.length < 4)) {
    const fallback = hullFromGeometry(geo);
    if (fallback.length >= 4) clusters.push(fallback);
    else {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = geo.boundingBox;
      if (b && !b.isEmpty()) {
        const min = b.min;
        const max = b.max;
        clusters.push([
          new THREE.Vector3(min.x, min.y, min.z),
          new THREE.Vector3(max.x, min.y, min.z),
          new THREE.Vector3(min.x, max.y, min.z),
          new THREE.Vector3(max.x, max.y, min.z),
          new THREE.Vector3(min.x, min.y, max.z),
          new THREE.Vector3(max.x, min.y, max.z),
          new THREE.Vector3(min.x, max.y, max.z),
          new THREE.Vector3(max.x, max.y, max.z),
        ]);
      } else {
        geo.dispose();
        return null;
      }
    }
  }
  const hulls = clusters.map((h) => h.map((v) => [v.x, v.y, v.z] as [number, number, number]));
  const verts = hulls.flat();
  const id = `${live.id}-${sign > 0 ? 0 : 1}-${Math.random().toString(36).slice(2, 7)}`;
  setPaint(id, geo);
  const ribbon = ribbonFromLoops(loops, worldPlane.normal, 0.028);
  if (ribbon) {
    ribbon.translate(-paintCenter.x, -paintCenter.y, -paintCenter.z);
    setCutGlow(id, ribbon);
  }
  const pos = paintCenter.clone().applyMatrix4(meshWorld);
  const localMinY = verts.reduce((m, v) => Math.min(m, v[1]), Infinity);
  if (pos.y + localMinY < 0.012) pos.y = 0.012 - localMinY;
  const n = worldPlane.normal;
  const gap = 0.12;
  pos.addScaledVector(n, sign * gap);
  const volley = useSlicer.getState().mode === "volley";
  const dumped = volley
    ? dumpVolleyMomentum(lin, ang, [pos.x, pos.y, pos.z], n, sign)
    : null;
  const kick = 0.85 + live.generation * 0.08;
  return {
    id,
    verts,
    hulls: hulls.length ? hulls : undefined,
    position: [pos.x, pos.y, pos.z],
    quaternion: [worldQuat.x, worldQuat.y, worldQuat.z, worldQuat.w],
    fixed: false,
    generation: live.generation + 1,
    glued: false,
    color: averageVertexColor(geo) ?? live.color,
    linvel: dumped
      ? dumped.lin
      : [
          lin[0] + n.x * kick * sign,
          lin[1] + 0.22 + n.y * kick * sign,
          lin[2] + n.z * kick * sign,
        ],
    angvel: dumped
      ? dumped.ang
      : [
          ang[0] + (Math.random() - 0.5) * 3,
          ang[1] + (Math.random() - 0.5) * 3,
          ang[2] + (Math.random() - 0.5) * 3,
        ],
  };
}

export function applyCut(
  piece: Piece,
  worldPlane: THREE.Plane,
  mesh: THREE.Object3D,
  body: PhysBody | null,
  cooldown = 70,
) {
  const now = performance.now();
  if (now - (lastByPiece.get(piece.id) ?? 0) < cooldown) return false;

  const state = useSlicer.getState();
  if (state.pieces.length >= MAX_PIECES) return false;
  const live = state.pieces.find((p) => p.id === piece.id);
  if (!live) return false;

  if (live.generation >= MAX_GENERATION) {
    lastByPiece.set(live.id, now);
    if (live.fixed && live.glued === false) state.replacePiece(live.id, [{ ...live, fixed: false }]);
    return false;
  }

  mesh.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const localPlane = worldPlane.clone().applyMatrix4(inv);

  const worldQuat = new THREE.Quaternion();
  mesh.getWorldQuaternion(worldQuat);
  let lin: [number, number, number] = [0, 0, 0];
  let ang: [number, number, number] = [0, 0, 0];
  if (body) {
    lin = body.linvel();
    ang = body.angvel();
  }

  const paint = getPaint(live.id);
  if (paint) {
    const tint = live.color ? new THREE.Vector3(...live.color) : _fallback;
    const fill = useSlicer.getState().fillCuts;
    let split = splitMeshGeometry(paint, localPlane, tint, fill);
    if (!split) {
      if (!paint.boundingBox) paint.computeBoundingBox();
      const mid = paint.boundingBox?.getCenter(new THREE.Vector3());
      if (mid) {
        localPlane.setFromNormalAndCoplanarPoint(localPlane.normal, mid);
        split = splitMeshGeometry(paint, localPlane, tint, fill);
      }
    }
    if (split) {
      const a = pieceFromMesh(split.pos, mesh.matrixWorld, worldQuat, live, 1, worldPlane, lin, ang, split.posLoops);
      const b = pieceFromMesh(split.neg, mesh.matrixWorld, worldQuat, live, -1, worldPlane, lin, ang, split.negLoops);
      if (a && b) {
        lastByPiece.set(live.id, now);
        setPaint(live.id, null);
        setCutGlow(live.id, null);
        state.replacePiece(live.id, [a, b]);
        playSlice();
        if (state.mode === "volley") {
          useFx.getState().snapRealtime();
          playRealtime();
        }
        state.markStarted();
        useFx.getState().burst(a.position, [worldPlane.normal.x, worldPlane.normal.y, worldPlane.normal.z]);
        return true;
      }
      a && setPaint(a.id, null);
      b && setPaint(b.id, null);
    }
    return false;
  }

  const sources: THREE.Vector3[][] = live.hulls?.length
    ? live.hulls.map((h) => h.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
    : [live.verts.map(([x, y, z]) => new THREE.Vector3(x, y, z))];

  const posGroups: THREE.Vector3[][] = [];
  const negGroups: THREE.Vector3[][] = [];
  for (const hull of sources) {
    const split = splitConvex(hull, localPlane);
    if (split) {
      posGroups.push(split[0]);
      negGroups.push(split[1]);
      continue;
    }
    if (hull.length < 4) continue;
    const side = localPlane.distanceToPoint(centroidOf(hull));
    if (side >= 0) posGroups.push(hull);
    else negGroups.push(hull);
  }

  if (!posGroups.length || !negGroups.length) {
    if (live.fixed && live.glued === false) {
      lastByPiece.set(live.id, now);
      state.replacePiece(live.id, [{ ...live, fixed: false }]);
      return true;
    }
    return false;
  }

  const next: Piece[] = [posGroups, negGroups].map((groups, i) => {
    const all = groups.flat();
    const { centroid } = recenter(all);
    const hulls = groups.map((g) =>
      g.map((v) => {
        const p = v.clone().sub(centroid);
        return [p.x, p.y, p.z] as [number, number, number];
      }),
    );
    const pos = centroid.clone().applyMatrix4(mesh.matrixWorld);
    const sign = i === 0 ? 1 : -1;
    const n = worldPlane.normal;
    const gap = 0.12;
    pos.addScaledVector(n, sign * gap);
    const kick = 0.85 + live.generation * 0.08;
    const id = `${live.id}-${i}-${Math.random().toString(36).slice(2, 7)}`;
    const volley = useSlicer.getState().mode === "volley";
    const dumped = volley
      ? dumpVolleyMomentum(lin, ang, [pos.x, pos.y, pos.z], n, sign)
      : null;
    const rim = orderLoopOnPlane(
      all.filter((v) => Math.abs(localPlane.distanceToPoint(v)) < 0.016),
      localPlane,
    );
    const ribbon = ribbonFromLoops(rim.length >= 2 ? [rim] : [], localPlane.normal, 0.028);
    if (ribbon) {
      ribbon.translate(-centroid.x, -centroid.y, -centroid.z);
      setCutGlow(id, ribbon);
    }
    return {
      id,
      verts: hulls.flat(),
      hulls: hulls.length > 1 ? hulls : undefined,
      position: [pos.x, pos.y, pos.z] as [number, number, number],
      quaternion: [worldQuat.x, worldQuat.y, worldQuat.z, worldQuat.w] as [number, number, number, number],
      fixed: false,
      generation: live.generation + 1,
      glued: false,
      color: live.color,
      linvel: dumped
        ? dumped.lin
        : [
            lin[0] + n.x * kick * sign,
            lin[1] + 0.18 + n.y * kick * sign,
            lin[2] + n.z * kick * sign,
          ],
      angvel: dumped
        ? dumped.ang
        : [
            ang[0] + (Math.random() - 0.5) * 3,
            ang[1] + (Math.random() - 0.5) * 3,
            ang[2] + (Math.random() - 0.5) * 3,
          ],
    };
  });

  lastByPiece.set(live.id, now);
  state.replacePiece(live.id, next);
  playSlice();
  if (state.mode === "volley") {
    useFx.getState().snapRealtime();
    playRealtime();
  }
  state.markStarted();
  const origin: [number, number, number] = [next[0].position[0], next[0].position[1], next[0].position[2]];
  const n = worldPlane.normal;
  useFx.getState().burst(origin, [n.x, n.y, n.z]);
  return true;
}

export function applyCutFromHandle(handle: PieceHandle, worldPlane: THREE.Plane, cooldown = 70) {
  const piece = useSlicer.getState().pieces.find((p) => p.id === handle.id);
  if (!piece) return false;
  return applyCut(piece, worldPlane, handle.mesh, handle.getBody(), cooldown);
}

const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _ndc = new THREE.Vector3();

function planeHitsMesh(plane: THREE.Plane, mesh: THREE.Object3D) {
  const geo = (mesh as THREE.Mesh).geometry;
  const pos = geo?.getAttribute("position");
  mesh.updateWorldMatrix(true, false);
  if (geo) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox) {
      _box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
      if (_box.intersectsPlane(plane)) return true;
    }
  }
  if (!pos || pos.count < 3) return false;
  let plus = false;
  let minus = false;
  const step = Math.max(1, Math.ceil(pos.count / 160));
  for (let i = 0; i < pos.count; i += step) {
    _v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld);
    const d = plane.distanceToPoint(_v);
    if (d > 1e-4) plus = true;
    else if (d < -1e-4) minus = true;
    if (plus && minus) return true;
  }
  return false;
}

function worldCenter(mesh: THREE.Object3D) {
  const geo = (mesh as THREE.Mesh).geometry;
  mesh.updateWorldMatrix(true, false);
  if (geo) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox) {
      _box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
      return _box.getCenter(_center.clone());
    }
  }
  return mesh.getWorldPosition(_center.clone());
}

function projectPx(p: THREE.Vector3, camera: THREE.Camera, w: number, h: number) {
  _ndc.copy(p).project(camera);
  return { x: (_ndc.x * 0.5 + 0.5) * w, y: (-_ndc.y * 0.5 + 0.5) * h, behind: _ndc.z > 1 };
}

function swipeHitsBox(
  camera: THREE.Camera,
  mesh: THREE.Object3D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  h: number,
) {
  const geo = (mesh as THREE.Mesh).geometry;
  mesh.updateWorldMatrix(true, false);
  if (!geo) return false;
  if (!geo.boundingBox) geo.computeBoundingBox();
  if (!geo.boundingBox) return false;
  _box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
  const min = { x: Infinity, y: Infinity };
  const max = { x: -Infinity, y: -Infinity };
  const c = [
    [_box.min.x, _box.min.y, _box.min.z],
    [_box.max.x, _box.min.y, _box.min.z],
    [_box.min.x, _box.max.y, _box.min.z],
    [_box.max.x, _box.max.y, _box.min.z],
    [_box.min.x, _box.min.y, _box.max.z],
    [_box.max.x, _box.min.y, _box.max.z],
    [_box.min.x, _box.max.y, _box.max.z],
    [_box.max.x, _box.max.y, _box.max.z],
  ] as const;
  let any = false;
  for (const p of c) {
    const px = projectPx(_v.set(p[0], p[1], p[2]), camera, w, h);
    if (px.behind) continue;
    any = true;
    if (px.x < min.x) min.x = px.x;
    if (px.y < min.y) min.y = px.y;
    if (px.x > max.x) max.x = px.x;
    if (px.y > max.y) max.y = px.y;
  }
  if (!any) return false;
  const pad = 28;
  min.x -= pad;
  min.y -= pad;
  max.x += pad;
  max.y += pad;
  const inside = (x: number, y: number) => x >= min.x && x <= max.x && y >= min.y && y <= max.y;
  if (inside(x0, y0) || inside(x1, y1)) return true;
  const hits = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
    const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (Math.abs(den) < 1e-8) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };
  return (
    hits(x0, y0, x1, y1, min.x, min.y, max.x, min.y) ||
    hits(x0, y0, x1, y1, max.x, min.y, max.x, max.y) ||
    hits(x0, y0, x1, y1, max.x, max.y, min.x, max.y) ||
    hits(x0, y0, x1, y1, min.x, max.y, min.x, min.y)
  );
}

/** One swipe plane — every intersecting piece splits, one cut on the budget. */
export function applyPlaneSweep(worldPlane: THREE.Plane, cooldown = 70) {
  const state = useSlicer.getState();
  const targets = state.pieces.filter((p) => {
    const handle = getHandle(p.id);
    return handle ? planeHitsMesh(worldPlane, handle.mesh) : false;
  });
  if (!targets.length) return false;
  const before = state.cuts;
  let hit = false;
  for (const piece of targets) {
    const handle = getHandle(piece.id);
    if (!handle) continue;
    if (applyCut(piece, worldPlane, handle.mesh, handle.getBody(), cooldown)) hit = true;
  }
  if (!hit) return false;
  const after = useSlicer.getState();
  if (after.cuts > before + 1) {
    useSlicer.setState({ cuts: before + 1 });
  }
  return true;
}

/** Swipe in screen space — plane always goes through the object so the cut cannot miss. */
export function applySwipeCut(
  camera: THREE.Camera,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  screenW: number,
  screenH: number,
  hint?: THREE.Vector3 | null,
) {
  const state = useSlicer.getState();
  const oriented = planeFromScreenSwipe(
    hint ?? new THREE.Vector3(0, 1.2, -2),
    camera,
    sx0,
    sy0,
    sx1,
    sy1,
    screenW,
    screenH,
  );
  const n = oriented.normal.clone();
  const volley = state.mode === "volley" && state.pieces.length <= 2;
  const picks = state.pieces.filter((p) => {
    const handle = getHandle(p.id);
    if (!handle) return false;
    if (volley) return true;
    if (swipeHitsBox(camera, handle.mesh, sx0, sy0, sx1, sy1, screenW, screenH)) return true;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, worldCenter(handle.mesh));
    return planeHitsMesh(plane, handle.mesh);
  });
  const list = picks.length ? picks : volley && state.pieces[0] ? [state.pieces[0]] : [];
  if (!list.length) return false;
  const before = state.cuts;
  let hit = false;
  for (const piece of list) {
    const handle = getHandle(piece.id);
    if (!handle) continue;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, worldCenter(handle.mesh));
    if (applyCut(piece, plane, handle.mesh, handle.getBody(), 40)) hit = true;
  }
  if (!hit) return false;
  const after = useSlicer.getState();
  if (after.cuts > before + 1) useSlicer.setState({ cuts: before + 1 });
  return true;
}
