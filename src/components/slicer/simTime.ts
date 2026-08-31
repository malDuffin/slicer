import { useSlicer } from "./store";
import { VOLLEY_SLOW, VOLLEY_SLOW_FADE } from "./volley";

export const PHYS_STEP = 1 / 60;

/** Swipe hold is 5× immediately. After a cut, realtime. Else volley: full speed up, then 1s into 5× after apex. */
export function simTimeScale(_mode?: string, _startedAt?: number, now = performance.now()): number {
  const s = useSlicer.getState();
  if (s.mode === "volley" && s.lastCutAt > 0 && s.pieces.length > 1) return 1;
  if (s.cutting) return VOLLEY_SLOW;
  if (s.mode !== "volley") return 1;
  if (!s.volleyCrestAt) return 1;
  const t = Math.min(1, Math.max(0, (now - s.volleyCrestAt) / VOLLEY_SLOW_FADE));
  const ease = t * t * (3 - 2 * t);
  return 1 - (1 - VOLLEY_SLOW) * ease;
}

/** 0 = realtime, 1 = full slow-mo. */
export function slowAmount(now = performance.now()): number {
  const scale = simTimeScale(undefined, undefined, now);
  return Math.min(1, Math.max(0, (1 - scale) / (1 - VOLLEY_SLOW)));
}

/** Apply this frame's scaled time in small steps so slow-mo advances every render frame. */
export function stepSim(dt: number, step: (h: number) => void, maxSteps = 8) {
  let left = Math.min(Math.max(dt, 0), 0.08) * simTimeScale();
  let n = 0;
  while (left > 1e-6 && n < maxSteps) {
    const h = Math.min(left, PHYS_STEP);
    step(h);
    left -= h;
    n += 1;
  }
}
