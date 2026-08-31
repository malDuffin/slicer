import type { HavokPhysicsWithBindings, HP_WorldId } from "@babylonjs/havok";
import HavokPhysics from "@babylonjs/havok";
import wasmUrl from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";

export type HavokLib = HavokPhysicsWithBindings;

let pending: Promise<HavokLib> | null = null;

export function loadHavok(): Promise<HavokLib> {
  if (!pending) {
    pending = HavokPhysics({ locateFile: () => wasmUrl }) as Promise<HavokLib>;
  }
  return pending;
}

export type { HP_WorldId };
