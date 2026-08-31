import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import { useSlicer } from "../store";
import { getPieceBody } from "../registry";
import { getPaint } from "../paint";
import { slowAmount } from "../simTime";
import { VOLLEY_CAM, VOLLEY_LOOK, VOLLEY_WALL_H, VOLLEY_WALL_T, VOLLEY_WALL_Z, behindWall } from "../volley";
import type { Piece } from "../types";

const Y = new THREE.Vector3(0, 1, 0);
const _rest = new THREE.Vector3();
const _to = new THREE.Vector3();
const _off = new THREE.Vector3();
const _look = new THREE.Vector3();
const _desired = new THREE.Vector3();

export function BulletTimeCam() {
  const { camera } = useThree();
  const session = useXR((s) => s.session);
  const mode = useSlicer((s) => s.mode);
  const pieces = useSlicer((s) => s.pieces);
  const yaw = useRef(0);
  const amt = useRef(0);
  const look = useRef(new THREE.Vector3(...VOLLEY_LOOK));
  const pos = useRef(new THREE.Vector3(...VOLLEY_CAM));

  useFrame((_, dt) => {
    if (session || mode !== "volley") return;
    const cam = camera as THREE.PerspectiveCamera;
    if (!cam.isPerspectiveCamera) return;
    const want = slowAmount();
    const k = want < amt.current ? dt * 20 : dt * 8;
    amt.current += (want - amt.current) * Math.min(1, k);
    const a = amt.current;
    yaw.current += a > 0.04 ? dt * 0.55 : -yaw.current * Math.min(1, dt * 4);

    let cx = 0;
    let cy = 0;
    let cz = 0;
    let n = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const piece of pieces) {
      const p = getPieceBody(piece.id)?.position() ?? piece.position;
      if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) continue;
      cx += p[0];
      cy += p[1];
      cz += p[2];
      n += 1;
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    if (n > 0) {
      cx /= n;
      cy /= n;
      cz /= n;
    } else {
      cx = 0;
      cy = VOLLEY_WALL_H + 0.4;
      cz = VOLLEY_WALL_Z;
    }

    _to.set(cx, Math.max(0.35, cy), cz);
    const split = pieces.length > 1;
    const spanX = split ? Math.max(1.2, maxX - minX + 1.4) : 1.1;
    const spanY = split ? Math.max(0.8, maxY - minY + 0.8) : 0.9;
    const vFov = ((cam.fov ?? 42) * Math.PI) / 180;
    const aspect = Math.max(0.5, cam.aspect || 1);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const dist = split
      ? Math.max(spanX * 0.5 / Math.tan(hFov / 2), spanY * 0.5 / Math.tan(vFov / 2), 3.2)
      : 0;

    const orbit = a * 0.22;
    const ang = Math.sin(yaw.current) * 0.28 * orbit;
    _rest.set(...VOLLEY_CAM);
    _desired.set(_rest.x + cx * 0.08, _rest.y, split ? Math.max(_rest.z, Math.min(4.6, cz + dist)) : _rest.z);
    _off.copy(_desired).sub(_to);
    if (orbit > 0.02) _off.applyAxisAngle(Y, ang);
    pos.current.lerp(split ? _to.clone().add(_off) : _desired, Math.min(1, dt * 5.5));
    pos.current.x = THREE.MathUtils.clamp(pos.current.x, -1.2, 1.2);
    pos.current.y = THREE.MathUtils.clamp(pos.current.y, 1.15, 1.85);
    pos.current.z = Math.max(pos.current.z, VOLLEY_WALL_Z + VOLLEY_WALL_T * 0.5 + 1.2);
    look.current.lerp(_to, Math.min(1, dt * 8));
    cam.position.copy(pos.current);
    cam.lookAt(look.current);
  });

  return null;
}

function Ghost({ piece, yaw, color }: { piece: Piece; yaw: number; color: string }) {
  const mesh = useRef<THREE.LineSegments>(null);
  const edges = useMemo(() => {
    const paint = getPaint(piece.id);
    const src = paint ?? undefined;
    if (!src) return null;
    return new THREE.EdgesGeometry(src, 18);
  }, [piece.id, piece.verts]);

  useFrame(() => {
    const line = mesh.current;
    if (!line) return;
    const a = slowAmount();
    line.visible = a > 0.18;
    const mat = line.material as THREE.LineBasicMaterial;
    mat.opacity = Math.min(0.55, a * 0.5);
    const body = getPieceBody(piece.id);
    const p = body?.position() ?? piece.position;
    const q = body?.rotation() ?? piece.quaternion;
    if (!Number.isFinite(p[0])) return;
    line.position.set(p[0], p[1], p[2]);
    line.quaternion.set(q[0], q[1], q[2], q[3]);
    line.rotateOnWorldAxis(Y, yaw);
  });

  if (!edges) return null;
  return (
    <lineSegments ref={mesh} geometry={edges} userData={{ laserIgnore: true }} frustumCulled={false}>
      <lineBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </lineSegments>
  );
}

export function TimeSliceGhosts() {
  const pieces = useSlicer((s) => s.pieces);
  const mode = useSlicer((s) => s.mode);
  const shown = pieces.slice(0, 4);
  if (mode !== "volley" && shown.length === 0) return null;
  return (
    <group userData={{ laserIgnore: true }}>
      {shown.map((p) => (
        <Ghost key={`${p.id}-c`} piece={p} yaw={0.2} color="#7dfff0" />
      ))}
      {shown.map((p) => (
        <Ghost key={`${p.id}-m`} piece={p} yaw={-0.2} color="#ff6b8a" />
      ))}
    </group>
  );
}
