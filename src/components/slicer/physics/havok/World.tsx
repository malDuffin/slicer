import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { HP_WorldId } from "@babylonjs/havok";
import { stepSim, PHYS_STEP } from "../../simTime";
import { loadHavok, type HavokLib } from "./load";

export type HavokCtx = { hk: HavokLib; world: HP_WorldId };

const Ctx = createContext<HavokCtx | null>(null);

export function useHavok(): HavokCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useHavok must be used inside <HavokWorld>");
  return ctx;
}

function Stepper() {
  const { hk, world } = useHavok();
  useFrame((_, dt) => {
    stepSim(dt, (h) => {
      hk.HP_World_Step(world, h);
    });
  }, -1);
  return null;
}

export function HavokWorldView({
  children,
  gravity = [0, -9.81, 0],
}: {
  children: ReactNode;
  gravity?: [number, number, number];
}) {
  const [ctx, setCtx] = useState<HavokCtx | null>(null);

  useEffect(() => {
    let cancelled = false;
    let created: HavokCtx | null = null;
    loadHavok()
      .then((hk) => {
        if (cancelled) return;
        const [, world] = hk.HP_World_Create();
        hk.HP_World_SetGravity(world, [gravity[0], gravity[1], gravity[2]]);
        hk.HP_World_SetIdealStepTime(world, PHYS_STEP);
        created = { hk, world };
        setCtx({ hk, world });
      })
      .catch((err) => console.error("[havok] failed to load", err));
    return () => {
      cancelled = true;
      if (created) created.hk.HP_World_Release(created.world);
    };
  }, [gravity[0], gravity[1], gravity[2]]);

  if (!ctx) return null;
  return (
    <Ctx.Provider value={ctx}>
      <Stepper />
      {children}
    </Ctx.Provider>
  );
}
