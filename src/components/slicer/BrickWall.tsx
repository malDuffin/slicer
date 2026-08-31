import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useSlicer } from "./store";
import { VOLLEY_WALL_H, VOLLEY_WALL_T, VOLLEY_WALL_W, VOLLEY_WALL_Z } from "./volley";

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(a: number[], b: number[], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const PALETTES = [
  { brick: [[148, 72, 54], [168, 86, 62], [120, 58, 46], [176, 98, 78]], mortar: [196, 186, 172] },
  { brick: [[92, 94, 90], [78, 80, 78], [110, 108, 104], [70, 72, 74]], mortar: [168, 164, 158] },
  { brick: [[186, 142, 98], [168, 124, 82], [200, 158, 112], [150, 108, 74]], mortar: [214, 204, 188] },
  { brick: [[210, 204, 194], [198, 192, 182], [222, 216, 206], [186, 180, 170]], mortar: [150, 146, 140] },
  { brick: [[64, 88, 86], [80, 108, 102], [52, 72, 70], [96, 120, 112]], mortar: [176, 180, 174] },
  { brick: [[128, 48, 48], [148, 56, 52], [108, 40, 40], [164, 70, 62]], mortar: [188, 176, 164] },
];

function makeBrickMaps(seed: number) {
  const rand = rng(seed * 9973 + 13);
  const pal = PALETTES[Math.floor(rand() * PALETTES.length)] ?? PALETTES[0];
  const w = 2048;
  const h = 512;
  const color = document.createElement("canvas");
  color.width = w;
  color.height = h;
  const bump = document.createElement("canvas");
  bump.width = w;
  bump.height = h;
  const c = color.getContext("2d")!;
  const b = bump.getContext("2d")!;

  const mortar = pal.mortar;
  c.fillStyle = `rgb(${mortar[0]},${mortar[1]},${mortar[2]})`;
  c.fillRect(0, 0, w, h);
  b.fillStyle = "#8a8a8a";
  b.fillRect(0, 0, w, h);

  const style = Math.floor(rand() * 3);
  const rows = 10 + Math.floor(rand() * 5);
  const cols = 22 + Math.floor(rand() * 10);
  const mortarPx = 3 + Math.floor(rand() * 4);
  const rowH = h / rows;
  const colW = w / cols;

  for (let y = 0; y < rows; y++) {
    const stagger = style === 1 ? 0 : style === 2 ? (y % 2 === 0 ? 0 : colW * 0.5) : (y % 2) * (colW * 0.5);
    for (let x = -1; x <= cols; x++) {
      const px = x * colW + stagger;
      const py = y * rowH;
      const bw = colW - mortarPx;
      const bh = rowH - mortarPx;
      if (bw < 4 || bh < 4) continue;
      const tone = pal.brick[Math.floor(rand() * pal.brick.length)] ?? pal.brick[0];
      const jitter = mix(tone, [tone[0] * 0.7, tone[1] * 0.7, tone[2] * 0.7], rand() * 0.35);
      const chip = rand() > 0.92;
      c.fillStyle = `rgb(${jitter[0] | 0},${jitter[1] | 0},${jitter[2] | 0})`;
      c.fillRect(px, py, bw, bh);
      if (chip) {
        c.fillStyle = `rgba(0,0,0,${0.18 + rand() * 0.2})`;
        c.fillRect(px + rand() * bw * 0.6, py + rand() * bh * 0.6, 4 + rand() * 10, 3 + rand() * 6);
      }
      c.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.06})`;
      c.fillRect(px, py, bw, 2);
      c.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.08})`;
      c.fillRect(px, py + bh - 2, bw, 2);
      const shade = 140 + Math.floor(rand() * 70);
      b.fillStyle = `rgb(${shade},${shade},${shade})`;
      b.fillRect(px, py, bw, bh);
      b.fillStyle = "#d0d0d0";
      b.fillRect(px, py, bw, 2);
      b.fillStyle = "#505050";
      b.fillRect(px, py + bh - 2, bw, 2);
    }
  }

  const colorMap = new THREE.CanvasTexture(color);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  colorMap.needsUpdate = true;
  bumpMap.needsUpdate = true;
  return { colorMap, bumpMap };
}

export function VolleyBrickWall() {
  const throws = useSlicer((s) => s.volleyThrows);
  const maps = useMemo(() => makeBrickMaps(throws + 17), [throws]);
  useEffect(() => () => {
    maps.colorMap.dispose();
    maps.bumpMap.dispose();
  }, [maps]);

  const y = VOLLEY_WALL_H / 2;
  return (
    <group>
      <mesh position={[0, y, VOLLEY_WALL_Z]} userData={{ laserIgnore: true }} castShadow receiveShadow>
        <boxGeometry args={[VOLLEY_WALL_W, VOLLEY_WALL_H, VOLLEY_WALL_T]} />
        <meshStandardMaterial
          map={maps.colorMap}
          bumpMap={maps.bumpMap}
          bumpScale={0.045}
          roughness={0.9}
          metalness={0.04}
        />
      </mesh>
      <mesh position={[0, VOLLEY_WALL_H + 0.03, VOLLEY_WALL_Z]} userData={{ laserIgnore: true }}>
        <boxGeometry args={[VOLLEY_WALL_W + 0.08, 0.06, VOLLEY_WALL_T + 0.06]} />
        <meshStandardMaterial color="#cfd8dc" roughness={0.55} metalness={0.12} />
      </mesh>
      <mesh position={[0, VOLLEY_WALL_H + 0.062, VOLLEY_WALL_Z]} userData={{ laserIgnore: true }}>
        <boxGeometry args={[VOLLEY_WALL_W + 0.08, 0.008, VOLLEY_WALL_T + 0.06]} />
        <meshBasicMaterial color="#7dfff0" />
      </mesh>
    </group>
  );
}
