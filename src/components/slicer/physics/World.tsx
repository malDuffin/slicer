import type { ReactNode } from "react";
import { Physics, useRapier } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { Box3DWorld } from "../box3d/World";
import { AmmoWorldView } from "./ammo/World";
import { HavokWorldView } from "./havok/World";
import { useSlicer } from "../store";
import { stepSim } from "../simTime";

function RapierClock() {
  const rapier = useRapier();
  useFrame((_, dt) => {
    if (!rapier?.world || typeof rapier.step !== "function") return;
    stepSim(dt, (h) => rapier.step(h));
  }, -1);
  return null;
}

export function PhysicsWorld({
  children,
  gravity = [0, -9.81, 0],
}: {
  children: ReactNode;
  gravity?: [number, number, number];
}) {
  const engine = useSlicer((s) => s.physicsEngine);
  if (engine === "rapier") {
    return (
      <Physics gravity={gravity} interpolate paused>
        <RapierClock />
        {children}
      </Physics>
    );
  }
  if (engine === "ammo") {
    return <AmmoWorldView gravity={gravity}>{children}</AmmoWorldView>;
  }
  if (engine === "havok") {
    return <HavokWorldView gravity={gravity}>{children}</HavokWorldView>;
  }
  return <Box3DWorld gravity={gravity}>{children}</Box3DWorld>;
}
