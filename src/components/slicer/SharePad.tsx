import { Component, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Piece } from "./types";
import { getHandle, getPieceBody } from "./registry";
import { roundUp1, shareColor } from "./volley";

function finite3(v: number[] | undefined | null): v is [number, number, number] {
  return Boolean(v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]));
}

function labelTexture(text: string, color: string) {
  const w = 512;
  const h = 192;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  g.clearRect(0, 0, w, h);
  let size = 86;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.miterLimit = 2;
  while (size > 36) {
    g.font = `800 ${size}px ui-sans-serif, system-ui, sans-serif`;
    if (g.measureText(text).width < w - 72) break;
    size -= 4;
  }
  g.lineWidth = Math.max(10, size * 0.22);
  g.strokeStyle = "#07090a";
  g.strokeText(text, w / 2, h / 2);
  g.fillStyle = color;
  g.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.premultiplyAlpha = false;
  return tex;
}

export class SharePadGate extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[share-pad]", err);
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}

const _box = new THREE.Box3();
const _center = new THREE.Vector3();

export function SharePad({ piece }: { piece: Piece }) {
  const share = piece.share;
  const group = useRef<THREE.Group>(null);
  const label = useRef<THREE.Sprite>(null);
  const shown = share != null && Number.isFinite(share);
  const pct = shown ? roundUp1(share) : 0;
  const color = shareColor(pct);
  const radius = 0.28 + Math.min(0.1, (pct / 100) * 0.08);
  const theta = (Math.min(100, Math.max(0, pct)) / 100) * Math.PI * 2;
  const rest = Math.max(0, Math.PI * 2 - theta);
  const text = `${pct.toFixed(1)}%`;
  const tex = useMemo(() => labelTexture(text, color), [text, color]);
  const fillGeo = useMemo(
    () => new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.11, 40, 1, false, Math.PI / 2, Math.max(0.14, theta)),
    [radius, theta],
  );
  const restGeo = useMemo(
    () =>
      rest > 0.08
        ? new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.07, 40, 1, false, Math.PI / 2 + theta, rest)
        : null,
    [radius, theta, rest],
  );

  useFrame(({ camera }) => {
    if (!shown || !group.current) return;
    const body = getPieceBody(piece.id);
    const mesh = getHandle(piece.id)?.mesh as THREE.Mesh | undefined;
    const raw = body?.position();
    const p = finite3(raw) ? raw : piece.position;
    if (!finite3(p)) return;
    let x = p[0];
    let y = Math.max(0.06, p[1] - 0.42);
    let z = p[2];
    if (mesh?.geometry) {
      mesh.updateWorldMatrix(true, false);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        _box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        _box.getCenter(_center);
        x = _center.x;
        z = _center.z;
        y = Math.max(0.055, _box.min.y - 0.09);
      }
    }
    group.current.position.set(x, y, z);
    if (label.current) {
      const top = mesh?.geometry?.boundingBox ? Math.max(y + 0.4, _box.max.y + 0.22) : y + 0.55;
      label.current.position.set(x, top, z);
      label.current.quaternion.copy(camera.quaternion);
    }
  });

  if (!shown || !tex) return null;

  return (
    <>
    <group ref={group} userData={{ laserIgnore: true }}>
      <mesh>
        <cylinderGeometry args={[radius, radius, 0.055, 40]} />
        <meshStandardMaterial color="#101418" roughness={0.45} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.04, 0]} geometry={fillGeo}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.35}
          metalness={0.18}
          toneMapped={false}
        />
      </mesh>
      {restGeo ? (
        <mesh position={[0, 0.02, 0]} geometry={restGeo}>
          <meshStandardMaterial color="#2c343a" roughness={0.7} metalness={0.08} />
        </mesh>
      ) : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.096, 0]}>
        <ringGeometry args={[radius * 0.9, radius * 0.98, 48]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
    <sprite ref={label} scale={[1.25, 0.47, 1]} renderOrder={40} userData={{ laserIgnore: true }}>
      <spriteMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
    </>
  );
}
