import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { stepSim } from "../../simTime";
import { loadAmmo, type AmmoLib, type AmmoWorld } from "./load";

export type AmmoCtx = { ammo: AmmoLib; world: AmmoWorld };

const Ctx = createContext<AmmoCtx | null>(null);

export function useAmmo(): AmmoCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAmmo must be used inside <AmmoWorld>");
  return ctx;
}

function Stepper() {
  const { world } = useAmmo();
  useFrame((_, dt) => {
    stepSim(dt, (h) => {
      world.stepSimulation(h, 1, h);
    });
  }, -1);
  return null;
}

export function AmmoWorldView({
  children,
  gravity = [0, -9.81, 0],
}: {
  children: ReactNode;
  gravity?: [number, number, number];
}) {
  const [ctx, setCtx] = useState<AmmoCtx | null>(null);

  useEffect(() => {
    let cancelled = false;
    let created: { ammo: AmmoLib; world: AmmoWorld; extras: unknown[] } | null = null;
    loadAmmo()
      .then((ammo) => {
        if (cancelled) return;
        const config = new ammo.btDefaultCollisionConfiguration();
        const dispatcher = new ammo.btCollisionDispatcher(config);
        const broadphase = new ammo.btDbvtBroadphase();
        const solver = new ammo.btSequentialImpulseConstraintSolver();
        const world = new ammo.btDiscreteDynamicsWorld(dispatcher, broadphase, solver, config);
        const g = new ammo.btVector3(gravity[0], gravity[1], gravity[2]);
        world.setGravity(g);
        created = { ammo, world, extras: [config, dispatcher, broadphase, solver, g] };
        setCtx({ ammo, world });
      })
      .catch((err) => console.error("[ammo] failed to load", err));
    return () => {
      cancelled = true;
      if (created) {
        for (const obj of created.extras) created.ammo.destroy(obj);
      }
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
