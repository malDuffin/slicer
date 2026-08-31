import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import type { LookMode, Piece } from "./types";
import { registerPiece, unregisterPiece } from "./registry";
import { PhysicsBody } from "./physics/Body";
import type { PhysBody } from "./box3d/api";
import { makeEdgeGlowMaterial, makeLavaMaterial } from "./fx/shaders";
import { getPaint, getCutGlow } from "./paint";
import { behindWall, VOLLEY_WALL_H } from "./volley";
import { useSlicer } from "./store";

const wireFace = new THREE.MeshPhysicalMaterial({
  color: "#d5d8d6",
  roughness: 0.62,
  metalness: 0.04,
  transparent: true,
  opacity: 0.18,
  transmission: 0.08,
  thickness: 0.15,
  side: THREE.DoubleSide,
  depthWrite: false,
});

const solidFace = new THREE.MeshStandardMaterial({
  color: "#c8c2b4",
  roughness: 0.72,
  metalness: 0.06,
  side: THREE.DoubleSide,
});

const bothFace = new THREE.MeshStandardMaterial({
  color: "#c8c2b4",
  roughness: 0.72,
  metalness: 0.06,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});

const edgeMat = makeEdgeGlowMaterial();
const paintedFace = new THREE.MeshStandardMaterial({
  roughness: 0.58,
  metalness: 0.05,
  vertexColors: true,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});
const paintedOpen = new THREE.MeshStandardMaterial({
  roughness: 0.58,
  metalness: 0.05,
  vertexColors: true,
  side: THREE.FrontSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});
const hullFill = new THREE.MeshBasicMaterial({
  color: "#ff4d6d",
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
  side: THREE.DoubleSide,
  wireframe: false,
});
const hullLine = new THREE.LineBasicMaterial({
  color: "#ff6b8a",
  transparent: true,
  opacity: 0.95,
  depthTest: true,
});
const lavaMat = makeLavaMaterial();
const paintedWire = new THREE.MeshPhysicalMaterial({
  roughness: 0.55,
  metalness: 0.04,
  vertexColors: true,
  transparent: true,
  opacity: 0.22,
  side: THREE.DoubleSide,
  depthWrite: false,
});

const _floorBox = new THREE.Box3();

function geometryFromVerts(verts: Array<[number, number, number]>) {
  const pts = verts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  if (pts.length === 8) {
    const box = new THREE.Box3().setFromPoints(pts);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    if (center.length() < 1e-4) {
      return new THREE.BoxGeometry(
        Math.max(0.008, size.x),
        Math.max(0.008, size.y),
        Math.max(0.008, size.z),
      );
    }
  }
  try {
    const g = new ConvexGeometry(pts);
    g.computeVertexNormals();
    return g;
  } catch {
    const box = new THREE.Box3().setFromPoints(pts);
    const size = box.getSize(new THREE.Vector3());
    return new THREE.BoxGeometry(
      Math.max(0.01, size.x),
      Math.max(0.01, size.y),
      Math.max(0.01, size.z),
    );
  }
}

function boxSizeIfAxisAligned(verts: Array<[number, number, number]>): [number, number, number] | undefined {
  if (verts.length !== 8) return undefined;
  const box = new THREE.Box3();
  for (const [x, y, z] of verts) box.expandByPoint(new THREE.Vector3(x, y, z));
  const center = box.getCenter(new THREE.Vector3());
  if (center.length() > 1e-4) return undefined;
  const s = box.getSize(new THREE.Vector3());
  return [Math.max(0.008, s.x), Math.max(0.008, s.y), Math.max(0.008, s.z)];
}

type Props = {
  piece: Piece;
  look: LookMode;
  cutEnabled: boolean;
  onPointerDown: (e: ThreeEvent<PointerEvent>, piece: Piece, body: PhysBody | null) => void;
  onPointerMove: (e: ThreeEvent<PointerEvent>, piece: Piece, body: PhysBody | null) => void;
  onPointerUp: (e: ThreeEvent<PointerEvent>, piece: Piece, body: PhysBody | null) => void;
};

export function PieceBody({ piece, look, cutEnabled, onPointerDown, onPointerMove, onPointerUp }: Props) {
  const bodyRef = useRef<PhysBody | null>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const spawnLin = useRef(piece.linvel ?? ([0, 0, 0] as [number, number, number]));
  const spawnAng = useRef(piece.angvel ?? ([0, 0, 0] as [number, number, number]));
  const fillCuts = useSlicer((s) => s.fillCuts);
  const debugHulls = useSlicer((s) => s.debugHulls);
  const mode = useSlicer((s) => s.mode);
  const splitReport = useSlicer((s) => s.splitReport);
  const volleyFly = mode === "volley" && piece.generation === 0 && !splitReport;
  const vis = useRef<THREE.Group>(null);
  const restFrames = useRef(0);
  const frozen = useRef(false);

  const { geo, wire, size, painted, lava, hulls, hullWires } = useMemo(() => {
    const paint = getPaint(piece.id);
    const parts = piece.hulls?.length ? piece.hulls : [piece.verts];
    const hullGeos = parts.map((h) => geometryFromVerts(h));
    const lava = getCutGlow(piece.id) ?? null;
    const size = piece.hulls?.length ? undefined : boxSizeIfAxisAligned(piece.verts);
    const debugGeos = size
      ? [new THREE.BoxGeometry(size[0], size[1], size[2])]
      : hullGeos;
    const hullWires = debugGeos.map((h) => new THREE.WireframeGeometry(h));
    if (paint) {
      return {
        geo: paint,
        wire: new THREE.WireframeGeometry(paint),
        size: undefined,
        painted: true,
        lava,
        hulls: debugGeos,
        hullWires,
      };
    }
    let g = hullGeos[0];
    if (hullGeos.length > 1) {
      const merged = mergeGeometries(
        hullGeos.map((h) => h.clone()),
        false,
      );
      if (merged) g = merged;
    }
    if (piece.color) {
      const col = g.getAttribute("position");
      if (col) {
        const arr = new Float32Array(col.count * 3);
        for (let i = 0; i < col.count; i++) {
          arr[i * 3] = piece.color[0];
          arr[i * 3 + 1] = piece.color[1];
          arr[i * 3 + 2] = piece.color[2];
        }
        g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
      }
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return {
      geo: g,
      wire: new THREE.WireframeGeometry(g),
      size,
      painted: Boolean(piece.color),
      lava,
      hulls: debugGeos,
      hullWires,
    };
  }, [piece.hulls, piece.verts, piece.id, piece.color]);

  const face = painted
    ? look === "wire"
      ? paintedWire
      : fillCuts
        ? paintedFace
        : paintedOpen
    : look === "wire"
      ? wireFace
      : look === "both"
        ? bothFace
        : solidFace;

  useEffect(() => {
    return () => {
      if (!getPaint(piece.id)) geo.dispose();
      wire.dispose();
      for (const w of hullWires) w.dispose();
      for (const h of hulls) {
        if (h !== geo) h.dispose();
      }
    };
  }, [geo, wire, hulls, hullWires, piece.id]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.userData.pieceId = piece.id;
    registerPiece({
      id: piece.id,
      mesh,
      getBody: () => bodyRef.current,
    });
    return () => unregisterPiece(piece.id);
  }, [piece.id]);

  useFrame(() => {
    const body = bodyRef.current;
    if (mode === "volley") {
      const p = body?.position() ?? piece.position;
      const show = Boolean(splitReport) || !behindWall(p[2], p[1]) || p[1] > VOLLEY_WALL_H - 0.25;
      if (vis.current) vis.current.visible = show;
      if (!splitReport && behindWall(p[2], p[1])) return;
    } else if (vis.current && !vis.current.visible) {
      vis.current.visible = true;
    }
    if (piece.fixed) return;
    const mesh = meshRef.current;
    if (!mesh || !body) return;
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    mesh.updateWorldMatrix(true, false);
    _floorBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
    const p = body.position();
    const q = body.rotation();
    if (_floorBox.min.y < -0.01 && Number.isFinite(p[1])) {
      const lift = Math.min(1.5, -_floorBox.min.y + 0.012);
      body.setDynamic();
      body.setTransform([p[0], p[1] + lift, p[2]], q);
      frozen.current = false;
      restFrames.current = 0;
      return;
    }
    if (frozen.current) return;
    const v = body.linvel();
    const w = body.angvel();
    const speed = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
    const sitting = _floorBox.min.y > -0.03 && _floorBox.min.y < 0.12;
    if (mode === "volley" && piece.generation > 0 && sitting && speed < 2.8) {
      restFrames.current += 1;
      body.setLinvel([v[0] * 0.4, Math.min(0, v[1]) * 0.15, v[2] * 0.4]);
      body.setAngvel([w[0] * 0.35, w[1] * 0.35, w[2] * 0.35]);
      if (restFrames.current > 12 || speed < 0.4) {
        body.sleep();
        frozen.current = true;
      }
    } else if (!sitting) {
      restFrames.current = 0;
    }
  });

  return (
    <PhysicsBody
      type={piece.fixed ? "fixed" : "dynamic"}
      position={piece.position}
      quaternion={piece.quaternion}
      verts={size ? undefined : piece.hulls ? undefined : piece.verts}
      hulls={piece.hulls}
      size={size}
      linvel={spawnLin.current}
      angvel={spawnAng.current}
      friction={volleyFly ? 0.35 : 1}
      restitution={volleyFly ? 0.04 : 0}
      density={volleyFly ? 180 : 320}
      ccd={volleyFly}
      linearDamping={volleyFly ? 0.05 : 1.15}
      angularDamping={volleyFly ? 0.08 : 1.35}
      collide={mode === "volley" && piece.generation > 0 ? "floor" : "all"}
      bodyRef={bodyRef}
      pieceId={piece.id}
    >
      <group ref={vis} visible>
      <mesh
        ref={meshRef}
        geometry={geo}
        material={face}
        castShadow={look !== "wire"}
        userData={{ pieceId: piece.id }}
        pointerEventsType={{ deny: "grab" }}
        onPointerDown={(e) => {
          if (!cutEnabled) return;
          e.stopPropagation();
          onPointerDown(e, piece, bodyRef.current);
        }}
        onPointerMove={(e) => {
          if (!cutEnabled) return;
          onPointerMove(e, piece, bodyRef.current);
        }}
        onPointerUp={(e) => {
          if (!cutEnabled) return;
          e.stopPropagation();
          onPointerUp(e, piece, bodyRef.current);
        }}
      />
      {look !== "solid" ? <lineSegments geometry={wire} material={edgeMat} raycast={() => {}} /> : null}
      {lava ? <mesh geometry={lava} material={lavaMat} raycast={() => {}} /> : null}
      {debugHulls
        ? hulls.map((h, i) => (
            <group key={`hull-${i}`} raycast={() => {}}>
              <mesh geometry={h} material={hullFill} raycast={() => {}} />
              <lineSegments geometry={hullWires[i]} material={hullLine} raycast={() => {}} />
            </group>
          ))
        : null}
      </group>
    </PhysicsBody>
  );
}
