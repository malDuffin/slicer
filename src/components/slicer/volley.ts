import { getPaint } from "./paint";

export const VOLLEY_WALL_Z = -10;
export const VOLLEY_WALL_H = 2;
export const VOLLEY_WALL_W = 8;
export const VOLLEY_WALL_T = 0.32;
export const VOLLEY_CAM: [number, number, number] = [0, 1.52, 0.18];
export const VOLLEY_LOOK: [number, number, number] = [0, 1.58, -10];
export const VOLLEY_FACE: [number, number, number] = [0, 1.58, 0.06];
export const VOLLEY_G = 9.81;
export const VOLLEY_HOLD_MS = 420;
/** After a slice: pieces must rest on the ground this long before stats. */
export const VOLLEY_SETTLE_S = 1;
/** After stats appear: fill + auto-throw. Was 5000. */
export const VOLLEY_RELOAD_MS = 2500;
export const VOLLEY_SLOW = 1 / 5;
export const VOLLEY_SLOW_FADE = 1000;
export const VOLLEY_SHOW_Z = -5.4;
export const VOLLEY_SHOW_X = 0.9;

export type VolleyShot = {
  from: [number, number, number];
  vel: [number, number, number];
  ang: [number, number, number];
  at: number;
  fired: boolean;
};

export function aimThrow(
  from: [number, number, number],
  to: [number, number, number],
  flight: number,
  g = VOLLEY_G,
): [number, number, number] {
  const T = Math.max(0.4, flight);
  return [
    (to[0] - from[0]) / T,
    (to[1] - from[1] + 0.5 * g * T * T) / T,
    (to[2] - from[2]) / T,
  ];
}

export function behindWall(z: number, y: number) {
  return z < VOLLEY_WALL_Z - 0.04 && y < VOLLEY_WALL_H + 0.04;
}

export function overTheHill(z: number, y: number) {
  return z >= VOLLEY_WALL_Z - 0.02 || y >= VOLLEY_WALL_H + 0.06;
}

export function roundUp1(n: number) {
  return Math.ceil(n * 10 - 1e-9) / 10;
}

export function shareColor(pct: number) {
  if (pct > 50) return "#3ddc8a";
  if (pct > 25) return "#f0a202";
  return "#ff4d4f";
}

export function dumpVolleyMomentum(
  lin: [number, number, number],
  ang: [number, number, number],
  pos: [number, number, number],
  n: { x: number; y: number; z: number },
  sign: number,
): { lin: [number, number, number]; ang: [number, number, number] } {
  const lx = Number.isFinite(lin[0]) ? lin[0] : 0;
  const ly = Number.isFinite(lin[1]) ? lin[1] : 0;
  const lz = Number.isFinite(lin[2]) ? lin[2] : 0;
  const over = overTheHill(pos[2], pos[1]) || pos[2] >= VOLLEY_WALL_Z - 0.35;
  const wantZ = -3.2;
  const pullZ = (wantZ - (Number.isFinite(pos[2]) ? pos[2] : wantZ)) * 0.85;
  const bounceZ = over ? Math.max(0.6, Math.min(4.2, pullZ + 1.1)) : Math.max(-1.2, Math.min(2.8, pullZ));
  const bounceY = Math.max(0.85, Math.min(1.7, 0.95 + Math.abs(ly) * 0.06));
  const bounceX = Math.max(-0.42, Math.min(0.42, n.x * 0.22 * sign + sign * 0.16));
  return {
    lin: [lx * 0.08 + bounceX, bounceY, lz * 0.06 + bounceZ + n.z * 0.1 * sign],
    ang: [
      (Number.isFinite(ang[0]) ? ang[0] : 0) * 0.22 + sign * 0.4,
      (Number.isFinite(ang[1]) ? ang[1] : 0) * 0.22 + sign * 1.1,
      (Number.isFinite(ang[2]) ? ang[2] : 0) * 0.22,
    ],
  };
}

export function pieceExtents(piece: {
  verts: Array<[number, number, number]>;
  hulls?: Array<Array<[number, number, number]>>;
}) {
  const pts = piece.hulls?.length ? piece.hulls.flat() : piece.verts;
  let minY = 0;
  let maxY = 0;
  let maxAbsZ = 0.25;
  let maxAbsX = 0.25;
  if (pts.length) {
    minY = Infinity;
    maxY = -Infinity;
    maxAbsZ = 0;
    maxAbsX = 0;
    for (const [x, y, z] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const az = Math.abs(z);
      const ax = Math.abs(x);
      if (az > maxAbsZ) maxAbsZ = az;
      if (ax > maxAbsX) maxAbsX = ax;
    }
  }
  return {
    down: Math.max(0.08, Number.isFinite(minY) ? -minY : 0.4),
    up: Math.max(0.08, Number.isFinite(maxY) ? maxY : 0.4),
    halfZ: Math.max(0.12, maxAbsZ),
    halfX: Math.max(0.12, maxAbsX),
  };
}

export function boundsOf(
  pieces: Array<{
    verts: Array<[number, number, number]>;
    hulls?: Array<Array<[number, number, number]>>;
    position?: [number, number, number];
  }>,
) {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const piece of pieces) {
    const pts = piece.hulls?.length ? piece.hulls.flat() : piece.verts;
    const ox = piece.position?.[0] ?? 0;
    const oy = piece.position?.[1] ?? 0;
    const oz = piece.position?.[2] ?? 0;
    for (const [x, y, z] of pts) {
      const px = x + ox;
      const py = y + oy;
      const pz = z + oz;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (pz < minZ) minZ = pz;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
      if (pz > maxZ) maxZ = pz;
    }
  }
  if (!Number.isFinite(minX)) return { sx: 0, sy: 0, sz: 0 };
  return { sx: maxX - minX, sy: maxY - minY, sz: maxZ - minZ };
}

function collectCloud(
  pieces: Array<{
    id?: string;
    verts: Array<[number, number, number]>;
    hulls?: Array<Array<[number, number, number]>>;
    position?: [number, number, number];
  }>,
) {
  const pts: Array<[number, number, number]> = [];
  for (const piece of pieces) {
    const ox = piece.position?.[0] ?? 0;
    const oy = piece.position?.[1] ?? 0;
    const oz = piece.position?.[2] ?? 0;
    const geo = piece.id ? getPaint(piece.id) : undefined;
    const pos = geo?.getAttribute("position");
    if (pos && pos.count > 8) {
      const step = Math.max(1, Math.ceil(pos.count / 480));
      for (let i = 0; i < pos.count; i += step) {
        pts.push([pos.getX(i) + ox, pos.getY(i) + oy, pos.getZ(i) + oz]);
      }
      continue;
    }
    const src = piece.hulls?.length ? piece.hulls.flat() : piece.verts;
    for (const [x, y, z] of src) pts.push([x + ox, y + oy, z + oz]);
  }
  return pts;
}

function principalSpans(pts: Array<[number, number, number]>) {
  const n = pts.length;
  if (n < 8) return { thin: 0, mid: 0, thick: 0 };
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (const p of pts) {
    mx += p[0];
    my += p[1];
    mz += p[2];
  }
  mx /= n;
  my /= n;
  mz /= n;
  let xx = 0;
  let xy = 0;
  let xz = 0;
  let yy = 0;
  let yz = 0;
  let zz = 0;
  for (const p of pts) {
    const x = p[0] - mx;
    const y = p[1] - my;
    const z = p[2] - mz;
    xx += x * x;
    xy += x * y;
    xz += x * z;
    yy += y * y;
    yz += y * z;
    zz += z * z;
  }
  xx /= n;
  xy /= n;
  xz /= n;
  yy /= n;
  yz /= n;
  zz /= n;
  const a = [
    [xx, xy, xz],
    [xy, yy, yz],
    [xz, yz, zz],
  ];
  for (let iter = 0; iter < 16; iter++) {
    let p = 0;
    let q = 1;
    let best = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > best) {
      p = 0;
      q = 2;
      best = Math.abs(a[0][2]);
    }
    if (Math.abs(a[1][2]) > best) {
      p = 1;
      q = 2;
      best = Math.abs(a[1][2]);
    }
    if (best < 1e-12) break;
    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = Math.sign(tau) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;
    const r = 3 - p - q;
    const apr = a[p][r];
    const aqr = a[q][r];
    a[p][r] = c * apr - s * aqr;
    a[r][p] = a[p][r];
    a[q][r] = s * apr + c * aqr;
    a[r][q] = a[q][r];
  }
  const vals = [a[0][0], a[1][1], a[2][2]].map((v) => Math.sqrt(Math.max(0, v * 12))).sort((x, y) => x - y);
  return { thin: vals[0], mid: vals[1], thick: vals[2] };
}

/** True when the mesh has real thickness on X, Y and Z — no cards, planks, or signs. */
export function isBulky3D(
  pieces: Array<{
    id?: string;
    verts: Array<[number, number, number]>;
    hulls?: Array<Array<[number, number, number]>>;
    position?: [number, number, number];
  }>,
) {
  const box = boundsOf(pieces);
  const boxDims = [box.sx, box.sy, box.sz].sort((a, b) => a - b);
  if (boxDims[0] < 0.14 || boxDims[1] < 0.18 || boxDims[2] < 0.2) return false;
  if (boxDims[0] / boxDims[2] < 0.22) return false;
  const pca = principalSpans(collectCloud(pieces));
  if (pca.thick < 0.18 || pca.mid < 0.14) return false;
  if (pca.thin < 0.12) return false;
  if (pca.thin / pca.thick < 0.28) return false;
  if (pca.thin / pca.mid < 0.36) return false;
  return true;
}

export function randomSpinQuat(): [number, number, number, number] {
  const u = Math.random();
  const v = Math.random();
  const w = Math.random();
  const s1 = Math.sqrt(1 - u);
  const s2 = Math.sqrt(u);
  return [
    s1 * Math.sin(2 * Math.PI * v),
    s1 * Math.cos(2 * Math.PI * v),
    s2 * Math.sin(2 * Math.PI * w),
    s2 * Math.cos(2 * Math.PI * w),
  ];
}

/** Aim so the object's leading edge clears the wall while still rising. */
export function throwOverWall(piece: {
  verts: Array<[number, number, number]>;
  hulls?: Array<Array<[number, number, number]>>;
}): {
  from: [number, number, number];
  to: [number, number, number];
  vel: [number, number, number];
  ang: [number, number, number];
} {
  const e = pieceExtents(piece);
  const rad = Math.max(e.halfX, e.halfZ, (e.down + e.up) * 0.5, 0.2);
  const zBack = Math.max(-20, VOLLEY_WALL_Z - VOLLEY_WALL_T * 0.5 - rad - 1.4);
  const from: [number, number, number] = [
    (Math.random() - 0.5) * 0.35,
    Math.max(e.down + 0.16, 0.55),
    zBack,
  ];
  if (from[2] + rad > VOLLEY_WALL_Z - VOLLEY_WALL_T) {
    from[1] = Math.max(from[1], VOLLEY_WALL_H + e.down + 0.85);
    from[2] = Math.min(from[2], VOLLEY_WALL_Z - 1.1);
  }
  const to: [number, number, number] = [
    VOLLEY_FACE[0] + (Math.random() - 0.5) * 0.03,
    VOLLEY_FACE[1] + (Math.random() - 0.5) * 0.02,
    VOLLEY_FACE[2],
  ];
  const zHit = Math.max(from[2] + 0.25, VOLLEY_WALL_Z - VOLLEY_WALL_T * 0.5 - rad - 0.12);
  const span = Math.max(0.6, to[2] - from[2]);
  const u = Math.min(0.42, Math.max(0.1, (zHit - from[2]) / span));
  const pad = 0.65 + rad * 0.18;
  const yNeed = VOLLEY_WALL_H + pad + e.down;
  const rise = yNeed - from[1] - u * (to[1] - from[1]);
  const denom = VOLLEY_G * u * (1 - u);
  const tMin = Math.sqrt(Math.max(0.2, (2 * Math.max(0.45, rise)) / Math.max(0.12, denom)));
  const flight = Math.min(3.2, Math.max(2.05, tMin + 0.28));
  const vel = aimThrow(from, to, flight);
  const spin = 0.7 + Math.random() * 1.1;
  const ang: [number, number, number] = [(Math.random() - 0.5) * 0.8, spin, (Math.random() - 0.5) * 0.7];
  return { from, to, vel, ang };
}
