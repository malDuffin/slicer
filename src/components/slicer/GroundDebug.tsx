import { useMemo } from "react";
import { useXR } from "@react-three/xr";
import * as THREE from "three";

function makeGridTex() {
  const s = 512;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(10, 40, 48, 0.55)";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "rgba(126, 232, 200, 0.95)";
  ctx.lineWidth = 3;
  const step = s / 10;
  for (let i = 0; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(s, i * step);
    ctx.stroke();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(s / 2, 0);
  ctx.lineTo(s / 2, s);
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s, s / 2);
  ctx.stroke();
  ctx.fillStyle = "#7ee8c8";
  ctx.font = "bold 42px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Y = 0  TRACKING FLOOR", s / 2, 56);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

function makeFlagTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#06110d";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#7ee8c8";
  ctx.font = "bold 52px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TRACKING FLOOR  Y=0", 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Bright plane at world y=0 so you can see where the app thinks the floor is. */
export function GroundDebug() {
  const session = useXR((s) => s.session);
  const grid = useMemo(() => makeGridTex(), []);
  const flag = useMemo(() => makeFlagTex(), []);
  if (!session) return null;

  return (
    <group userData={{ laserIgnore: true }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} userData={{ laserIgnore: true }}>
        <planeGeometry args={[8, 8]} />
        <meshBasicMaterial map={grid} transparent opacity={0.85} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1, 0]} userData={{ laserIgnore: true }}>
        <cylinderGeometry args={[0.012, 0.012, 2, 8]} />
        <meshBasicMaterial color="#7ee8c8" toneMapped={false} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const y = (i + 1) * 0.25;
        return (
          <mesh key={y} position={[0.08, y, 0]} userData={{ laserIgnore: true }}>
            <boxGeometry args={[0.12, 0.012, 0.012]} />
            <meshBasicMaterial color={i === 3 ? "#ffffff" : "#7ee8c8"} toneMapped={false} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.12, 0]} userData={{ laserIgnore: true }}>
        <planeGeometry args={[0.9, 0.22]} />
        <meshBasicMaterial map={flag} toneMapped={false} />
      </mesh>
    </group>
  );
}
