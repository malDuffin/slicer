import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Box3DModule, b3WorldId } from "box3d.js";
import { loadBox3D } from "./load";
import { stepSim } from "../simTime";

export type Box3DCtx = {
  b3: Box3DModule;
  world: b3WorldId;
};

const Ctx = createContext<Box3DCtx | null>(null);

export function useBox3D(): Box3DCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBox3D must be used inside <Box3DWorld>");
  return ctx;
}

type DebugHook = {
  ready: boolean;
  steps: number;
  valid: boolean;
  welds?: number;
};

declare global {
  interface Window {
    __box3d?: DebugHook;
  }
}

function Stepper() {
  const { b3, world } = useBox3D();
  const steps = useRef(0);
  useFrame((_, dt) => {
    if (!b3.b3World_IsValid(world)) return;
    stepSim(dt, (h) => {
      b3.b3World_Step(world, h, 4);
      steps.current += 1;
    });
    if (typeof window !== "undefined") {
      window.__box3d = {
        ready: true,
        steps: steps.current,
        valid: true,
        welds: window.__box3d?.welds ?? 0,
      };
    }
  }, -1);
  return null;
}

export function Box3DWorld({
  children,
  gravity = [0, -10, 0],
}: {
  children: ReactNode;
  gravity?: [number, number, number];
}) {
  const [ctx, setCtx] = useState<Box3DCtx | null>(null);
  const gx = gravity[0];
  const gy = gravity[1];
  const gz = gravity[2];

  useEffect(() => {
    let cancelled = false;
    let created: { b3: Box3DModule; world: b3WorldId } | null = null;
    loadBox3D()
      .then((b3) => {
        if (cancelled) return;
        const def = b3.b3DefaultWorldDef();
        def.gravity = [gx, gy, gz];
        def.enableContinuous = true;
        const world = b3.b3CreateWorld(def);
        b3.b3World_SetGravity(world, [gx, gy, gz]);
        created = { b3, world };
        if (typeof window !== "undefined") {
          window.__box3d = { ready: true, steps: 0, valid: b3.b3World_IsValid(world) };
        }
        setCtx({ b3, world });
      })
      .catch((err) => {
        console.error("[box3d] failed to load wasm", err);
      });
    return () => {
      cancelled = true;
      if (created && created.b3.b3World_IsValid(created.world)) {
        created.b3.b3DestroyWorld(created.world);
      }
      if (typeof window !== "undefined") {
        window.__box3d = { ready: false, steps: 0, valid: false };
      }
    };
  }, [gx, gy, gz]);

  if (!ctx) return null;
  return (
    <Ctx.Provider value={ctx}>
      <Stepper />
      {children}
    </Ctx.Provider>
  );
}
