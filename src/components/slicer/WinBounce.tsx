import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useSlicer } from "./store";
import { getPieceBody } from "./registry";

function toss(body: NonNullable<ReturnType<typeof getPieceBody>>) {
  body.setDynamic();
  const up = 2.2 + Math.random() * 1.1;
  body.setLinvel([(Math.random() - 0.5) * 0.9, up, (Math.random() - 0.5) * 0.9]);
  body.setAngvel([
    (Math.random() - 0.5) * 3.2,
    (Math.random() - 0.5) * 3.2,
    (Math.random() - 0.5) * 3.2,
  ]);
}

export function WinBounce() {
  const celebrate = useSlicer((s) => s.celebrate);
  const pieces = useSlicer((s) => s.pieces);
  const air = useRef(false);
  const settledFor = useRef(0);
  const launched = useRef(false);

  useEffect(() => {
    if (!celebrate) {
      air.current = false;
      settledFor.current = 0;
      launched.current = false;
      return;
    }
    launched.current = false;
    settledFor.current = 0;
  }, [celebrate]);

  useFrame((_, dt) => {
    if (!celebrate) return;
    const bodies = pieces.map((p) => getPieceBody(p.id)).filter((b): b is NonNullable<typeof b> => !!b);
    if (!bodies.length) return;

    if (!launched.current) {
      for (const b of bodies) toss(b);
      launched.current = true;
      air.current = true;
      settledFor.current = 0;
      return;
    }

    let airborne = 0;
    let grounded = 0;
    for (const b of bodies) {
      const v = b.linvel();
      const p = b.position();
      const speed = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
      if (p[1] > 0.22 || v[1] > 0.35 || speed > 1.15) airborne += 1;
      else grounded += 1;
    }

    if (airborne > 0) {
      air.current = true;
      settledFor.current = 0;
      return;
    }

    settledFor.current += dt;
    if (air.current && grounded === bodies.length && settledFor.current > 0.45) {
      for (const b of bodies) toss(b);
      air.current = true;
      settledFor.current = 0;
    }
  });

  return null;
}
