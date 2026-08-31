import * as THREE from "three";
import { ConvexHull } from "three/addons/math/ConvexHull.js";

const EPS = 1e-5;

export function boxVertices(sx: number, sy: number, sz: number): THREE.Vector3[] {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const out: THREE.Vector3[] = [];
  for (const x of [-hx, hx]) {
    for (const y of [-hy, hy]) {
      for (const z of [-hz, hz]) {
        out.push(new THREE.Vector3(x, y, z));
      }
    }
  }
  return out;
}

export function uniqueVerts(verts: THREE.Vector3[], tol = 1e-4): THREE.Vector3[] {
  const kept: THREE.Vector3[] = [];
  for (const v of verts) {
    if (!kept.some((k) => k.distanceToSquared(v) < tol * tol)) {
      kept.push(v.clone());
    }
  }
  return kept;
}

/** Clip a convex point set by a plane. Returns verts on the positive side (incl. intersections). */
function clipConvexSide(verts: THREE.Vector3[], plane: THREE.Plane, keepPositive: boolean): THREE.Vector3[] {
  const extra: THREE.Vector3[] = [];
  for (let i = 0; i < verts.length; i++) {
    const da = plane.distanceToPoint(verts[i]);
    const keepI = keepPositive ? da >= -EPS : da <= EPS;
    if (keepI) extra.push(verts[i].clone());
    for (let j = i + 1; j < verts.length; j++) {
      const db = plane.distanceToPoint(verts[j]);
      if (da * db < 0) {
        const t = da / (da - db);
        extra.push(new THREE.Vector3().lerpVectors(verts[i], verts[j], t));
      }
    }
  }
  return uniqueVerts(extra);
}

export function centroidOf(verts: THREE.Vector3[]): THREE.Vector3 {
  const c = new THREE.Vector3();
  if (!verts.length) return c;
  for (const v of verts) c.add(v);
  return c.multiplyScalar(1 / verts.length);
}

export function recenter(verts: THREE.Vector3[]): { verts: THREE.Vector3[]; centroid: THREE.Vector3 } {
  const centroid = centroidOf(verts);
  return {
    verts: verts.map((v) => v.clone().sub(centroid)),
    centroid,
  };
}

export function aabbVolume(verts: THREE.Vector3[]): number {
  if (!verts.length) return 0;
  const box = new THREE.Box3().setFromPoints(verts);
  const s = box.getSize(new THREE.Vector3());
  return Math.max(0, s.x) * Math.max(0, s.y) * Math.max(0, s.z);
}

export function meshVolume(geo: THREE.BufferGeometry): number {
  const pos = geo.getAttribute("position");
  if (!pos || pos.count < 3) return 0;
  const idx = geo.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let acc = 0;
  const tri = (i0: number, i1: number, i2: number) => {
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    acc += a.dot(b.clone().cross(c));
  };
  if (idx) {
    for (let i = 0; i + 2 < idx.count; i += 3) tri(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  } else {
    for (let i = 0; i + 2 < pos.count; i += 3) tri(i, i + 1, i + 2);
  }
  return Math.abs(acc) / 6;
}

export function meshArea(geo: THREE.BufferGeometry): number {
  const pos = geo.getAttribute("position");
  if (!pos || pos.count < 3) return 0;
  const idx = geo.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let acc = 0;
  const tri = (i0: number, i1: number, i2: number) => {
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    acc += b.sub(a).cross(c.sub(a)).length();
  };
  if (idx) {
    for (let i = 0; i + 2 < idx.count; i += 3) tri(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  } else {
    for (let i = 0; i + 2 < pos.count; i += 3) tri(i, i + 1, i + 2);
  }
  return acc * 0.5;
}

export function geometryAabbVolume(geo: THREE.BufferGeometry): number {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const box = geo.boundingBox;
  if (!box) return 0;
  const s = box.getSize(new THREE.Vector3());
  return Math.max(0, s.x) * Math.max(0, s.y) * Math.max(0, s.z);
}

export function convexHullVolume(geo: THREE.BufferGeometry): number {
  const pts = sampleSurface(geo, 900);
  if (pts.length < 4) return geometryAabbVolume(geo);
  try {
    const hull = new ConvexHull().setFromPoints(pts);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let acc = 0;
    for (const face of hull.faces) {
      const e = face.edge;
      if (!e?.next?.next) continue;
      a.copy(e.head().point as THREE.Vector3);
      b.copy(e.next.head().point as THREE.Vector3);
      c.copy(e.next.next.head().point as THREE.Vector3);
      acc += a.dot(b.clone().cross(c));
    }
    const vol = Math.abs(acc) / 6;
    return vol > 1e-12 ? vol : geometryAabbVolume(geo);
  } catch {
    return geometryAabbVolume(geo);
  }
}

/** How big a piece looks — not used for volley share. */
export function visualSize(geo: THREE.BufferGeometry): number {
  const box = geometryAabbVolume(geo);
  const area = meshArea(geo);
  const len = Math.cbrt(Math.max(0, box));
  const span = Math.sqrt(Math.max(0, area));
  if (len < 1e-6 && span < 1e-6) return 0;
  return len * 0.7 + span * 0.3;
}

export function geometryMass(geo: THREE.BufferGeometry): number {
  const solid = meshVolume(geo);
  if (solid > 1e-10) return solid;
  const hull = convexHullVolume(geo);
  if (hull > 1e-10) return hull;
  const box = geometryAabbVolume(geo);
  if (box > 1e-12) return box;
  return meshArea(geo) * 0.02;
}

export function splitMasses(geos: Array<THREE.BufferGeometry | null | undefined>): number[] {
  return geos.map((g) => (g ? geometryMass(g) : 0));
}

export function splitConvex(
  verts: THREE.Vector3[],
  plane: THREE.Plane,
  minVolume = 0.00002,
): [THREE.Vector3[], THREE.Vector3[]] | null {
  if (verts.length < 4) return null;
  const pos = clipConvexSide(verts, plane, true);
  const neg = clipConvexSide(verts, plane, false);
  if (pos.length < 4 || neg.length < 4) return null;
  if (aabbVolume(pos) < minVolume || aabbVolume(neg) < minVolume) return null;
  return [pos, neg];
}

export function planeFromSwipe(
  start: THREE.Vector3,
  end: THREE.Vector3,
  cameraDir: THREE.Vector3,
): THREE.Plane | null {
  const swipe = end.clone().sub(start);
  if (swipe.lengthSq() < 1e-6) return null;
  const normal = new THREE.Vector3().crossVectors(swipe, cameraDir);
  if (normal.lengthSq() < 1e-8) {
    normal.crossVectors(swipe, new THREE.Vector3(0, 1, 0));
  }
  if (normal.lengthSq() < 1e-8) return null;
  normal.normalize();
  const mid = start.clone().add(end).multiplyScalar(0.5);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, mid);
}

const _right = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _swipe = new THREE.Vector3();
const _screenN = new THREE.Vector3();

/**
 * Orient a cut from the *screen* swipe, not 3D mesh-hit sliding.
 *
 * On a thin vertical leg the ray hit crawls along the length even when the
 * finger moves sideways, so a 3D-delta plane splits the leg lengthwise.
 * Horizontal screen drag → near-horizontal plane (cuts the leg across).
 */
export function planeFromScreenSwipe(
  hit: THREE.Vector3,
  camera: THREE.Camera,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  screenW: number,
  screenH: number,
): THREE.Plane {
  camera.updateMatrixWorld();
  _right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  camera.getWorldDirection(_forward);

  const dx = ((sx1 - sx0) / Math.max(1, screenW)) * 2;
  const dy = -((sy1 - sy0) / Math.max(1, screenH)) * 2;
  _swipe.copy(_right).multiplyScalar(dx).addScaledVector(_camUp, dy);

  // Tap / tiny move: treat as a horizontal swipe so vertical pieces cut across.
  if (_swipe.lengthSq() < 1e-8) _swipe.copy(_right);
  _swipe.normalize();

  _screenN.crossVectors(_swipe, _forward);
  if (_screenN.lengthSq() < 1e-8) _screenN.crossVectors(_right, _forward);
  _screenN.normalize();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(_screenN, hit);
}

/** Tap fallback: cut across the piece's longest world extent. */
export function planeAcrossExtent(hit: THREE.Vector3, size: THREE.Vector3): THREE.Plane {
  const n = new THREE.Vector3();
  if (size.y >= size.x && size.y >= size.z) n.set(0, 1, 0);
  else if (size.z >= size.x && size.z >= size.y) n.set(0, 0, 1);
  else n.set(1, 0, 0);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit);
}

export function planeFromView(hit: THREE.Vector3, camera: THREE.Camera): THREE.Plane {
  return planeFromScreenSwipe(hit, camera, 0, 0, 0, 0, 1, 1);
}

type MVert = { p: THREE.Vector3; c: THREE.Vector3 };

function lerpVert(a: MVert, b: MVert, t: number): MVert {
  return {
    p: new THREE.Vector3().lerpVectors(a.p, b.p, t),
    c: new THREE.Vector3().lerpVectors(a.c, b.c, t),
  };
}

function clipPoly(poly: MVert[], plane: THREE.Plane, keepPos: boolean): MVert[] {
  if (poly.length < 2) return [];
  const out: MVert[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = plane.distanceToPoint(a.p);
    const db = plane.distanceToPoint(b.p);
    const aKeep = keepPos ? da >= -EPS : da <= EPS;
    const bKeep = keepPos ? db >= -EPS : db <= EPS;
    if (aKeep) out.push(a);
    if (aKeep !== bKeep) {
      const t = da / (da - db);
      if (Number.isFinite(t)) out.push(lerpVert(a, b, THREE.MathUtils.clamp(t, 0, 1)));
    }
  }
  return out;
}

function pushTri(list: number[], colors: number[], a: MVert, b: MVert, c: MVert) {
  const ab = b.p.clone().sub(a.p);
  const ac = c.p.clone().sub(a.p);
  if (ab.cross(ac).lengthSq() < 1e-14) return;
  for (const v of [a, b, c]) {
    list.push(v.p.x, v.p.y, v.p.z);
    colors.push(v.c.x, v.c.y, v.c.z);
  }
}

function geoFromArrays(pos: number[], col: number[]): THREE.BufferGeometry | null {
  if (pos.length < 9) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function readVert(geo: THREE.BufferGeometry, i: number, fallback: THREE.Vector3): MVert {
  const pos = geo.getAttribute("position");
  const col = geo.getAttribute("color");
  const p = new THREE.Vector3().fromBufferAttribute(pos, i);
  const c = col
    ? new THREE.Vector3(col.getX(i), col.getY(i), col.getZ(i))
    : fallback.clone();
  return { p, c };
}

/** Clip a triangle mesh with vertex colors against a plane. Both sides keep the original shape. */
export function splitMeshGeometry(
  geo: THREE.BufferGeometry,
  plane: THREE.Plane,
  fallbackColor = new THREE.Vector3(0.78, 0.76, 0.7),
  cap = true,
): { pos: THREE.BufferGeometry; neg: THREE.BufferGeometry; posLoops: THREE.Vector3[][]; negLoops: THREE.Vector3[][] } | null {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.getAttribute("position");
  if (!pos || pos.count < 3) return null;
  const posArr: number[] = [];
  const posCol: number[] = [];
  const negArr: number[] = [];
  const negCol: number[] = [];
  const capSegs: Array<[MVert, MVert]> = [];

  for (let i = 0; i < pos.count; i += 3) {
    const a = readVert(src, i, fallbackColor);
    const b = readVert(src, i + 1, fallbackColor);
    const c = readVert(src, i + 2, fallbackColor);
    const poly = [a, b, c];
    const keepPos = clipPoly(poly, plane, true);
    const keepNeg = clipPoly(poly, plane, false);
    for (let t = 1; t < keepPos.length - 1; t++) pushTri(posArr, posCol, keepPos[0], keepPos[t], keepPos[t + 1]);
    for (let t = 1; t < keepNeg.length - 1; t++) pushTri(negArr, negCol, keepNeg[0], keepNeg[t], keepNeg[t + 1]);
    if (keepPos.length >= 2 && keepNeg.length >= 2) {
      const hits: MVert[] = [];
      for (let e = 0; e < 3; e++) {
        const u = poly[e];
        const v = poly[(e + 1) % 3];
        const du = plane.distanceToPoint(u.p);
        const dv = plane.distanceToPoint(v.p);
        if (du * dv < 0) {
          const t = du / (du - dv);
          hits.push(lerpVert(u, v, t));
        }
      }
      if (hits.length >= 2) capSegs.push([hits[0], hits[1]]);
    }
  }

  const capMesh = capFan(capSegs, plane);
  if (cap) {
    for (const tri of capMesh.pos) pushTri(posArr, posCol, tri[0], tri[1], tri[2]);
    for (const tri of capMesh.neg) pushTri(negArr, negCol, tri[0], tri[1], tri[2]);
  }

  const posGeo = geoFromArrays(posArr, posCol);
  const negGeo = geoFromArrays(negArr, negCol);
  if (src !== geo) src.dispose();
  if (!posGeo || !negGeo) {
    posGeo?.dispose();
    negGeo?.dispose();
    return null;
  }
  return { pos: posGeo, neg: negGeo, posLoops: capMesh.loops, negLoops: capMesh.loops };
}

function hashV(v: THREE.Vector3, grid = 0.002) {
  const q = (n: number) => Math.round(n / grid);
  return `${q(v.x)},${q(v.y)},${q(v.z)}`;
}

function planeBasis(plane: THREE.Plane) {
  const origin = new THREE.Vector3();
  plane.coplanarPoint(origin);
  const x = new THREE.Vector3(1, 0, 0).cross(plane.normal);
  if (x.lengthSq() < 1e-8) x.set(0, 1, 0).cross(plane.normal);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(plane.normal, x).normalize();
  return { origin, x, y };
}

export function orderLoopOnPlane(pts: THREE.Vector3[], plane: THREE.Plane): THREE.Vector3[] {
  if (pts.length < 3) return pts.map((p) => p.clone());
  const { origin, x, y } = planeBasis(plane);
  const mid = centroidOf(pts);
  return [...pts]
    .map((p) => p.clone())
    .sort((a, b) => {
      const ax = a.clone().sub(mid).dot(x);
      const ay = a.clone().sub(mid).dot(y);
      const bx = b.clone().sub(mid).dot(x);
      const by = b.clone().sub(mid).dot(y);
      return Math.atan2(ay, ax) - Math.atan2(by, bx);
    })
    .filter((p, i, arr) => i === 0 || p.distanceToSquared(arr[i - 1]) > 1e-8);
}

function capFan(segs: Array<[MVert, MVert]>, plane: THREE.Plane) {
  const empty = { pos: [] as MVert[][], neg: [] as MVert[][], loops: [] as THREE.Vector3[][] };
  if (segs.length < 2) return empty;
  const verts = new Map<string, MVert>();
  const adj = new Map<string, Set<string>>();
  for (const [a, b] of segs) {
    const ka = hashV(a.p);
    const kb = hashV(b.p);
    if (ka === kb) continue;
    if (!verts.has(ka)) verts.set(ka, a);
    if (!verts.has(kb)) verts.set(kb, b);
    if (!adj.has(ka)) adj.set(ka, new Set());
    if (!adj.has(kb)) adj.set(kb, new Set());
    adj.get(ka)!.add(kb);
    adj.get(kb)!.add(ka);
  }

  const usedEdge = new Set<string>();
  const loops: MVert[][] = [];
  const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const walk = (start: string) => {
    const loop: MVert[] = [];
    let cur = start;
    let prev = "";
    for (let n = 0; n < verts.size + 3; n++) {
      loop.push(verts.get(cur)!);
      const nbrs = [...(adj.get(cur) ?? [])];
      const next = nbrs.find((k) => k !== prev && !usedEdge.has(edgeKey(cur, k))) ?? nbrs.find((k) => k !== prev);
      if (!next) break;
      usedEdge.add(edgeKey(cur, next));
      prev = cur;
      cur = next;
      if (cur === start) break;
    }
    if (loop.length >= 3) loops.push(loop);
  };

  for (const start of verts.keys()) {
    const open = [...(adj.get(start) ?? [])].some((k) => !usedEdge.has(edgeKey(start, k)));
    if (open) walk(start);
  }

  if (!loops.length && verts.size >= 3) {
    const ordered = orderLoopOnPlane(
      [...verts.values()].map((v) => v.p),
      plane,
    );
    const color = [...verts.values()].reduce((c, v) => c.add(v.c), new THREE.Vector3()).multiplyScalar(1 / verts.size);
    loops.push(ordered.map((p) => ({ p, c: color.clone() })));
  }

  const { origin, x, y } = planeBasis(plane);
  const pos: MVert[][] = [];
  const neg: MVert[][] = [];
  for (const loop of loops) {
    const c = new THREE.Vector3();
    const cc = new THREE.Vector3();
    for (const v of loop) {
      c.add(v.p);
      cc.add(v.c);
    }
    c.multiplyScalar(1 / loop.length);
    cc.multiplyScalar(1 / loop.length);
    const mid: MVert = { p: c, c: cc.clone().multiplyScalar(0.85) };
    let area = 0;
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i].p.clone().sub(origin);
      const b = loop[(i + 1) % loop.length].p.clone().sub(origin);
      area += a.dot(x) * b.dot(y) - b.dot(x) * a.dot(y);
    }
    const order = area >= 0 ? loop : [...loop].reverse();
    for (let i = 0; i < order.length; i++) {
      const a = order[i];
      const b = order[(i + 1) % order.length];
      pos.push([mid, a, b]);
      neg.push([mid, b, a]);
    }
  }
  return { pos, neg, loops: loops.map((loop) => loop.map((v) => v.p.clone())) };
}

export function ribbonFromLoops(loops: THREE.Vector3[][], normal: THREE.Vector3, width = 0.026): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const uvs: number[] = [];
  const n = normal.clone().normalize();
  const half = width * 0.5;
  const lift = Math.max(0.007, width * 0.35);
  for (const raw of loops) {
    const loop = raw.filter((p, i, arr) => i === 0 || p.distanceToSquared(arr[i - 1]) > 1e-10);
    if (loop.length < 2) continue;
    const closed = loop.length > 2;
    const count = closed ? loop.length : loop.length - 1;
    let dist = 0;
    for (let i = 0; i < count; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const dir = b.clone().sub(a);
      const len = dir.length();
      if (len < 1e-5) continue;
      dir.multiplyScalar(1 / len);
      let side = new THREE.Vector3().crossVectors(dir, n);
      if (side.lengthSq() < 1e-8) side.crossVectors(dir, new THREE.Vector3(0, 1, 0));
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
      side.normalize().multiplyScalar(half);
      const bump = n.clone().multiplyScalar(lift);
      const a0 = a.clone().add(side).add(bump);
      const a1 = a.clone().sub(side).add(bump);
      const b0 = b.clone().add(side).add(bump);
      const b1 = b.clone().sub(side).add(bump);
      const a2 = a.clone().add(side).sub(bump);
      const a3 = a.clone().sub(side).sub(bump);
      const b2 = b.clone().add(side).sub(bump);
      const b3 = b.clone().sub(side).sub(bump);
      const u0 = dist;
      dist += len;
      const u1 = dist;
      positions.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z);
      positions.push(a1.x, a1.y, a1.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
      positions.push(a2.x, a2.y, a2.z, b2.x, b2.y, b2.z, a3.x, a3.y, a3.z);
      positions.push(a3.x, a3.y, a3.z, b2.x, b2.y, b2.z, b3.x, b3.y, b3.z);
      uvs.push(u0, 1, u1, 1, u0, 0, u0, 0, u1, 1, u1, 0);
      uvs.push(u0, 1, u1, 1, u0, 0, u0, 0, u1, 1, u1, 0);
    }
  }
  if (positions.length < 9) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  return g;
}

export function hullFromGeometry(geo: THREE.BufferGeometry, max = 64): THREE.Vector3[] {
  const clusters = hullsFromGeometry(geo);
  if (!clusters.length) return [];
  if (clusters.length === 1) return clusters[0].slice(0, max);
  return uniqueVerts(clusters.flat(), 1e-3).slice(0, max);
}

function sampleSurface(geo: THREE.BufferGeometry, cap = 1600): THREE.Vector3[] {
  const pos = geo.getAttribute("position");
  if (!pos || pos.count < 4) return [];
  const step = Math.max(1, Math.ceil(pos.count / cap));
  const pts: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += step) {
    v.fromBufferAttribute(pos, i);
    pts.push(v.clone());
  }
  return uniqueVerts(pts, 8e-4);
}

function convexVerts(pts: THREE.Vector3[]): THREE.Vector3[] {
  if (pts.length < 4) return pts.map((p) => p.clone());
  try {
    const hull = new ConvexHull().setFromPoints(pts);
    const out: THREE.Vector3[] = [];
    for (const face of hull.faces) {
      let edge = face.edge;
      if (!edge) continue;
      const start = edge;
      do {
        const p = edge.head().point as THREE.Vector3;
        out.push(p.clone());
        edge = edge.next;
      } while (edge && edge !== start);
    }
    const uniq = uniqueVerts(out, 6e-4);
    if (uniq.length >= 4) return uniq;
  } catch {
    /* fall through */
  }
  return uniqueVerts(pts, 1e-3).slice(0, 48);
}

/**
 * One true convex hull of the cut mesh vertices — matches the visible piece
 * instead of a grid or kd-cluster cage.
 */
export function hullsFromGeometry(geo: THREE.BufferGeometry): THREE.Vector3[][] {
  const pts = sampleSurface(geo);
  if (pts.length < 4) return [];
  const hull = convexVerts(pts);
  return hull.length >= 4 ? [hull] : [];
}

export function averageVertexColor(geo: THREE.BufferGeometry): [number, number, number] | undefined {
  const col = geo.getAttribute("color");
  if (!col || !col.count) return undefined;
  let r = 0;
  let g = 0;
  let b = 0;
  const step = Math.max(1, Math.ceil(col.count / 200));
  let n = 0;
  for (let i = 0; i < col.count; i += step) {
    r += col.getX(i);
    g += col.getY(i);
    b += col.getZ(i);
    n += 1;
  }
  if (!n) return undefined;
  return [r / n, g / n, b / n];
}
