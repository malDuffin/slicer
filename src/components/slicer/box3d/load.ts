import type { Box3DModule } from "box3d.js";

let pending: Promise<Box3DModule> | null = null;

export function loadBox3D(): Promise<Box3DModule> {
  if (!pending) {
    pending = import("box3d.js/inline").then((m) => m.default());
  }
  return pending;
}
