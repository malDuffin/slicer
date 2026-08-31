import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useSlicer } from "../store";
import { getPieceBody } from "../registry";
import { useFx } from "./store";
import { playImpact } from "../audio";
import { VOLLEY_WALL_Z } from "../volley";

type Prev = { x: number; y: number; z: number; vx: number; vy: number; vz: number };

export function ImpactWatch() {
  const pieces = useSlicer((s) => s.pieces);
  const shot = useSlicer((s) => s.volleyShot);
  const prev = useRef(new Map<string, Prev>());
  const cool = useRef(new Map<string, number>());

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const holding = Boolean(shot && !shot.fired);
    const live = new Set(pieces.map((p) => p.id));
    for (const id of [...prev.current.keys()]) if (!live.has(id)) prev.current.delete(id);

    for (const piece of pieces) {
      if (piece.fixed) continue;
      const body = getPieceBody(piece.id);
      if (!body) continue;
      const p = body.position();
      const v = body.linvel();
      const last = prev.current.get(piece.id);
      prev.current.set(piece.id, { x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2] });
      if (!last || holding) continue;

      const speed = Math.hypot(v[0], v[1], v[2]);
      const prevSpeed = Math.hypot(last.vx, last.vy, last.vz);
      if (p[1] < 0.42 && last.vy < -1.35 && v[1] > -0.55) {
        if (now - (cool.current.get(`${piece.id}-dust`) ?? 0) > 0.28) {
          cool.current.set(`${piece.id}-dust`, now);
          useFx.getState().dust([p[0], 0.04, p[2]], 18 + Math.round(Math.min(20, prevSpeed * 3)));
        }
      }
      const dv = prevSpeed - speed;
      if (prevSpeed < 1.35 || dv < 1.55) continue;
      if (now - (cool.current.get(piece.id) ?? 0) < 0.16) continue;
      cool.current.set(piece.id, now);

      const power = Math.min(2.2, 0.45 + dv * 0.28);
      let nx = -last.vx;
      let ny = -last.vy;
      let nz = -last.vz;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      if (p[1] < 0.28 && last.vy < -0.6) {
        nx = 0;
        ny = 1;
        nz = 0;
      } else if (Math.abs(p[2] - VOLLEY_WALL_Z) < 0.55 && last.vz > 0.8) {
        nx = 0;
        ny = 0.25;
        nz = -1;
      } else if (p[2] > -0.55 && p[1] > 0.85 && p[1] < 1.9) {
        nx = 0;
        ny = 0.2;
        nz = -1;
      }

      const hit: [number, number, number] = [
        (p[0] + last.x) * 0.5,
        Math.max(0.04, (p[1] + last.y) * 0.5),
        (p[2] + last.z) * 0.5,
      ];
      useFx.getState().impact(hit, [nx, ny, nz], power);
      playImpact(power);
    }
  });

  return null;
}
