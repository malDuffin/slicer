import { create } from "zustand";

export type TrailPt = { x: number; y: number; t: number; speed: number };

export type SlashFlash = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  born: number;
};

export type CutBurst = {
  id: string;
  origin: [number, number, number];
  normal: [number, number, number];
  born: number;
};

export type SparkSpawn = {
  origin: [number, number, number];
  normal: [number, number, number];
  count: number;
  born: number;
  kind?: "cut" | "impact" | "dust";
};

export type ImpactFlash = {
  id: string;
  origin: [number, number, number];
  normal: [number, number, number];
  born: number;
  power: number;
};

type FxState = {
  dragging: boolean;
  trail: TrailPt[];
  slash: SlashFlash | null;
  bursts: CutBurst[];
  sparks: SparkSpawn[];
  impacts: ImpactFlash[];
  facePunchAt: number;
  realtimeSnapAt: number;
  worldStroke: Array<[number, number, number]>;
  beginTrail: (x: number, y: number) => void;
  pushTrail: (x: number, y: number) => void;
  endTrail: () => void;
  cancelTrail: () => void;
  setWorldStroke: (pts: Array<[number, number, number]>) => void;
  burst: (origin: [number, number, number], normal: [number, number, number]) => void;
  impact: (origin: [number, number, number], normal: [number, number, number], power?: number) => void;
  dust: (origin: [number, number, number], count?: number) => void;
  punchFace: () => void;
  snapRealtime: () => void;
  prune: (now: number) => void;
};

const TAP_PX = 16;

export const useFx = create<FxState>((set, get) => ({
  dragging: false,
  trail: [],
  slash: null,
  bursts: [],
  sparks: [],
  impacts: [],
  facePunchAt: 0,
  realtimeSnapAt: 0,
  worldStroke: [],
  beginTrail: (x, y) =>
    set({
      dragging: true,
      trail: [{ x, y, t: performance.now(), speed: 0 }],
      slash: null,
      worldStroke: [],
    }),
  pushTrail: (x, y) => {
    const { dragging, trail } = get();
    if (!dragging) return;
    const last = trail[trail.length - 1];
    if (!last) return;
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const now = performance.now();
    const dt = Math.max(1, now - last.t);
    const next = [...trail, { x, y, t: now, speed: (dist / dt) * 16 }];
    set({ trail: next.length > 96 ? next.slice(next.length - 96) : next });
  },
  endTrail: () => {
    const { dragging, trail } = get();
    if (!dragging) return;
    const a = trail[0];
    const b = trail[trail.length - 1];
    const longEnough = a && b && Math.hypot(b.x - a.x, b.y - a.y) >= TAP_PX;
    set({
      dragging: false,
      slash: longEnough
        ? { x1: a.x, y1: a.y, x2: b.x, y2: b.y, born: performance.now() }
        : null,
      worldStroke: [],
    });
    window.setTimeout(() => {
      if (!get().dragging) set({ trail: [] });
    }, 160);
  },
  cancelTrail: () => set({ dragging: false, trail: [], worldStroke: [] }),
  setWorldStroke: (pts) => set({ worldStroke: pts }),
  burst: (origin, normal) => {
    const born = performance.now();
    const id = `${born.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      bursts: [...s.bursts.slice(-1), { id, origin, normal, born }],
      sparks: [...s.sparks.slice(-2), { origin, normal, count: 10, born, kind: "cut" }],
    }));
  },
  impact: (origin, normal, power = 1) => {
    const born = performance.now();
    const id = `i${born.toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const n = Math.round(36 + 28 * Math.min(2.2, power));
    set((s) => ({
      impacts: [...s.impacts.slice(-4), { id, origin, normal, born, power }],
      sparks: [...s.sparks.slice(-3), { origin, normal, count: n, born, kind: "impact" }],
    }));
  },
  punchFace: () => set({ facePunchAt: performance.now() }),
  snapRealtime: () => set({ realtimeSnapAt: performance.now() }),
  dust: (origin, count = 22) => {
    const born = performance.now();
    set((s) => ({
      sparks: [...s.sparks.slice(-4), { origin, normal: [0, 1, 0], count, born, kind: "dust" }],
    }));
  },
  prune: (now) => {
    const { bursts, sparks, slash, impacts } = get();
    const nextBursts = bursts.filter((b) => now - b.born < 240);
    const nextSparks = sparks.filter((s) => now - s.born < (s.kind === "impact" || s.kind === "dust" ? 220 : 80));
    const nextImpacts = impacts.filter((i) => now - i.born < 520);
    const nextSlash = slash && now - slash.born < 420 ? slash : null;
    if (
      nextBursts.length !== bursts.length ||
      nextSparks.length !== sparks.length ||
      nextImpacts.length !== impacts.length ||
      nextSlash !== slash
    ) {
      set({ bursts: nextBursts, sparks: nextSparks, impacts: nextImpacts, slash: nextSlash });
    }
  },
}));
