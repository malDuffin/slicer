import { useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import { CATALOG, UPLOAD_ID, catalogItem } from "./objects";
import { useSlicer } from "./store";
import { unlockAudio } from "./audio";
import { levelById } from "./levels";

const W = 0.42;
const ROW_H = 0.052;
const PAD = 0.018;

function labelTexture(text: string, opts?: { accent?: boolean; muted?: boolean; size?: number }) {
  const w = 512;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = opts?.accent ? "#7ee8c8" : opts?.muted ? "#8b8b86" : "#ecece8";
  ctx.font = `600 ${opts?.size ?? 44}px "IBM Plex Sans", system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 28, h / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function HudRow({
  y,
  label,
  active,
  accent,
  onClick,
}: {
  y: number;
  label: string;
  active?: boolean;
  accent?: boolean;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  const tex = useMemo(
    () => labelTexture(label, { accent: accent || active, muted: !active && !accent }),
    [label, active, accent],
  );
  return (
    <group position={[0, y, 0.006]}>
      <mesh
        userData={{ laserIgnore: true }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
        }}
        onPointerOut={() => setHover(false)}
      >
        <planeGeometry args={[W - PAD * 2, ROW_H]} />
        <meshBasicMaterial
          color={active ? "#1a3a32" : hover ? "#1f1f24" : "#161618"}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.012, 0, 0.001]} userData={{ laserIgnore: true }}>
        <planeGeometry args={[W - 0.06, ROW_H * 0.72]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

export function XrHud() {
  const session = useXR((s) => s.session);
  const objectId = useSlicer((s) => s.objectId);
  const custom = useSlicer((s) => s.custom);
  const setObject = useSlicer((s) => s.setObject);
  const smash = useSlicer((s) => s.smash);
  const reset = useSlicer((s) => s.reset);
  const loadLevel = useSlicer((s) => s.loadLevel);
  const levelId = useSlicer((s) => s.levelId);
  const unlocked = useSlicer((s) => s.unlocked);
  const xrWeapon = useSlicer((s) => s.xrWeapon);
  const setXrWeapon = useSlicer((s) => s.setXrWeapon);
  const nudgeFloor = useSlicer((s) => s.nudgeFloor);
  const xrFloorLift = useSlicer((s) => s.xrFloorLift);
  const group = useRef<THREE.Group>(null);
  const { camera } = useThree();

  const items = useMemo(() => {
    const list = CATALOG.map((c) => ({ id: c.id, name: c.name }));
    if (custom) list.push({ id: UPLOAD_ID, name: custom.name });
    return list;
  }, [custom]);

  const titleTex = useMemo(() => labelTexture("OBJECTS", { muted: true, size: 32 }), []);
  const gripTex = useMemo(() => labelTexture("HANDS", { muted: true, size: 32 }), []);
  const height = PAD * 2 + 0.04 + items.length * ROW_H + 0.02 + ROW_H * 2 + 0.04 + ROW_H * 2 + 0.02 + ROW_H * 3 + PAD;
  const item = catalogItem(objectId, custom);

  useFrame(() => {
    const g = group.current;
    if (!g || !session) return;
    g.position.set(-0.58, Math.max(1.0, item.target[1] + 0.28), 0.22);
    const look = camera.position.clone();
    look.y = g.position.y;
    g.lookAt(look);
    g.rotateY(Math.PI);
  });

  if (!session) return null;

  let y = height / 2 - PAD - 0.02;
  const titleY = y;
  y -= 0.04;
  const rowYs = items.map(() => {
    y -= ROW_H;
    return y + ROW_H / 2;
  });
  y -= 0.02;
  const gripTitleY = y;
  y -= 0.036;
  const pointY = y - ROW_H / 2;
  y -= ROW_H;
  const swordY = y - ROW_H / 2;
  y -= ROW_H;
  y -= 0.016;
  const floorUpY = y - ROW_H / 2;
  y -= ROW_H;
  const floorDownY = y - ROW_H / 2;
  y -= ROW_H;
  y -= 0.02;
  const smashY = y - ROW_H / 2;
  y -= ROW_H;
  const resetY = y - ROW_H / 2;
  y -= ROW_H;
  const nextY = y - ROW_H / 2;

  return (
    <group ref={group}>
      <mesh userData={{ laserIgnore: true }} position={[0, 0, 0]}>
        <planeGeometry args={[W, height]} />
        <meshBasicMaterial color="#121214" transparent opacity={0.92} toneMapped={false} />
      </mesh>
      <mesh userData={{ laserIgnore: true }} position={[0, 0, -0.004]}>
        <planeGeometry args={[W + 0.008, height + 0.008]} />
        <meshBasicMaterial color="#2a2a2c" toneMapped={false} />
      </mesh>
      <mesh position={[-0.02, titleY, 0.006]} userData={{ laserIgnore: true }}>
        <planeGeometry args={[W - 0.08, 0.034]} />
        <meshBasicMaterial map={titleTex} transparent toneMapped={false} />
      </mesh>
      {items.map((it, i) => (
        <HudRow
          key={it.id}
          y={rowYs[i]}
          label={it.name}
          active={objectId === it.id}
          onClick={() => {
            unlockAudio();
            setObject(it.id);
          }}
        />
      ))}
      <mesh position={[-0.02, gripTitleY, 0.006]} userData={{ laserIgnore: true }}>
        <planeGeometry args={[W - 0.08, 0.034]} />
        <meshBasicMaterial map={gripTex} transparent toneMapped={false} />
      </mesh>
      <HudRow
        y={pointY}
        label="Point laser"
        active={xrWeapon === "point"}
        onClick={() => {
          unlockAudio();
          setXrWeapon("point");
        }}
      />
      <HudRow
        y={swordY}
        label="Sword"
        active={xrWeapon === "sword"}
        onClick={() => {
          unlockAudio();
          setXrWeapon("sword");
        }}
      />
      <HudRow
        y={floorUpY}
        label={`Floor up  (${Math.round(xrFloorLift * 100)}cm)`}
        accent
        onClick={() => {
          unlockAudio();
          nudgeFloor(0.05);
        }}
      />
      <HudRow
        y={floorDownY}
        label="Floor down"
        onClick={() => {
          unlockAudio();
          nudgeFloor(-0.05);
        }}
      />
      <HudRow
        y={smashY}
        label="Smash"
        accent
        onClick={() => {
          unlockAudio();
          smash();
        }}
      />
      <HudRow
        y={resetY}
        label="Retry"
        onClick={() => {
          unlockAudio();
          reset();
        }}
      />
      <HudRow
        y={nextY}
        label={levelById(levelId).id < 40 ? "Next level" : "Campaign done"}
        accent
        onClick={() => {
          unlockAudio();
          if (levelId < 40 && levelId + 1 <= unlocked) loadLevel(levelId + 1);
        }}
      />
    </group>
  );
}
