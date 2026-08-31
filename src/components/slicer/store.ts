import { create } from "zustand";
import * as THREE from "three";
import { CATALOG, UPLOAD_ID, piecesForObject, type CustomModel } from "./objects";
import { dropUnsupported } from "./support";
import type { LookMode, Piece, ToolMode, XrWeapon, PhysicsEngine } from "./types";
import { parsePhysicsEngine } from "./types";
import { LEVELS, adaptedGoal, levelById, starsFor, type Level } from "./levels";
import { randomPolyforkModel } from "./polyfork";
import { getPaint, setPaint, getCutGlow, setCutGlow } from "./paint";
import { aabbVolume, geometryMass, splitMasses } from "./clip";
import { isBulky3D, randomSpinQuat, throwOverWall, VOLLEY_HOLD_MS, VOLLEY_RELOAD_MS, type VolleyShot } from "./volley";

const SAVE_KEY = "slice-campaign-v1";

type Save = { unlocked: number; stars: number[] };

function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { unlocked: 1, stars: Array(41).fill(0) };
    const parsed = JSON.parse(raw) as Save;
    const stars = Array(41).fill(0);
    parsed.stars?.forEach((s, i) => {
      stars[i] = s;
    });
    return { unlocked: Math.max(1, parsed.unlocked ?? 1), stars };
  } catch {
    return { unlocked: 1, stars: Array(41).fill(0) };
  }
}

function persist(unlocked: number, stars: number[]) {
  const payload = JSON.stringify({ unlocked, stars });
  const write = () => {
    try {
      localStorage.setItem(SAVE_KEY, payload);
    } catch {
      /* ignore */
    }
  };
  if (typeof window !== "undefined") window.setTimeout(write, 0);
  else write();
}

type Prefs = {
  throughCut: boolean;
  polyforkRandom: boolean;
  fillCuts: boolean;
  debugHulls: boolean;
  physicsEngine: PhysicsEngine;
  music: boolean;
};

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem("slice-prefs-v1");
    if (!raw) return { throughCut: true, polyforkRandom: true, fillCuts: true, debugHulls: true, physicsEngine: "box3d", music: true };
    const p = JSON.parse(raw) as Partial<Prefs>;
    return {
      throughCut: p.throughCut !== false,
      polyforkRandom: p.polyforkRandom !== false,
      fillCuts: p.fillCuts !== false,
      debugHulls: p.debugHulls !== false,
      physicsEngine: parsePhysicsEngine(p.physicsEngine),
      music: p.music !== false,
    };
  } catch {
    return { throughCut: true, polyforkRandom: true, fillCuts: true, debugHulls: true, physicsEngine: "box3d", music: true };
  }
}

function persistPrefs(partial: Partial<Prefs>) {
  try {
    const next = { ...loadPrefs(), ...partial };
    localStorage.setItem("slice-prefs-v1", JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export type GameMode = "static" | "volley";

export type SplitReport = {
  a: number;
  b: number;
  off: number;
  grade: string;
};

type Result = {
  win: boolean;
  stars: 0 | 1 | 2 | 3;
  pieces: number;
  cuts: number;
  goal: number;
  reason?: "cuts" | "time";
  elapsed: number;
} | null;

export type LoadNote = { text: string; tone: "ok" | "run" | "info" };

type SlicerState = {
  objectId: string;
  tool: ToolMode;
  look: LookMode;
  xrWeapon: XrWeapon;
  xrFloorLift: number;
  unified: boolean;
  custom: CustomModel | null;
  uploading: boolean;
  pendingShow: boolean;
  loadNotes: LoadNote[];
  loadDetail: string;
  uploadError: string | null;
  pieces: Piece[];
  cuts: number;
  started: boolean;
  cutting: boolean;
  levelId: number;
  unlocked: number;
  stars: number[];
  result: Result;
  combo: number;
  score: number;
  startedAt: number;
  lastCutAt: number;
  playGoal: number;
  throughCut: boolean;
  fillCuts: boolean;
  debugHulls: boolean;
  physicsEngine: PhysicsEngine;
  music: boolean;
  polyforkRandom: boolean;
  celebrate: boolean;
  mode: GameMode;
  splitReport: SplitReport | null;
  volleyThrows: number;
  volleyBest: number | null;
  volleyShot: VolleyShot | null;
  volleyCrestAt: number;
  volleyReloadAt: number;
  setMode: (mode: GameMode) => void;
  throwVolley: () => void | Promise<void>;
  missVolley: () => void;
  faceVolley: () => void;
  commitVolleySplit: () => void;
  fireVolley: () => void;
  crestVolley: () => void;
  setTool: (tool: ToolMode) => void;
  setLook: (look: LookMode) => void;
  setXrWeapon: (w: XrWeapon) => void;
  setThroughCut: (v: boolean) => void;
  setFillCuts: (v: boolean) => void;
  setDebugHulls: (v: boolean) => void;
  setPhysicsEngine: (engine: PhysicsEngine) => void;
  setMusic: (v: boolean) => void;
  setCelebrate: (v: boolean) => void;
  setPolyforkRandom: (v: boolean) => void;
  rollPolyfork: () => Promise<void>;
  pushLoad: (text: string, tone?: LoadNote["tone"]) => void;
  markMeshShown: () => void;
  nudgeFloor: (delta: number) => void;
  setObject: (id: string) => void;
  setUnified: (v: boolean) => void;
  setCutting: (v: boolean) => void;
  loadGlb: (file: File) => Promise<void>;
  replacePiece: (id: string, next: Piece[]) => void;
  smash: () => void;
  reset: () => void;
  markStarted: () => void;
  loadLevel: (id: number) => void | Promise<void>;
  tickCampaign: (now: number) => void;
};

const saved = typeof window !== "undefined" ? loadSave() : { unlocked: 1, stars: Array(41).fill(0) };
const prefs = typeof window !== "undefined" ? loadPrefs() : { throughCut: true, polyforkRandom: true, fillCuts: true, debugHulls: true, physicsEngine: "box3d" as PhysicsEngine, music: true };
const first = levelById(Math.min(saved.unlocked, 40));

function rebuild(objectId: string, unified: boolean, custom: CustomModel | null): Piece[] {
  return piecesForObject(objectId, unified, custom);
}

function pieceVolume(piece: Piece): number {
  const geo = getPaint(piece.id);
  if (geo) {
    const v = geometryMass(geo);
    if (v > 1e-10) return v;
  }
  return aabbVolume(piece.verts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
}

function splitFromPieces(pieces: Piece[]): SplitReport | null {
  if (pieces.length < 2) return null;
  const geos = pieces.map((p) => getPaint(p.id));
  const vols = splitMasses(geos).map((v, i) => (v > 1e-12 ? v : pieceVolume(pieces[i])));
  const ranked = [...vols].sort((a, b) => b - a);
  const total = ranked.reduce((s, v) => s + v, 0);
  if (total <= 1e-12) return null;
  const a = (ranked[0] / total) * 100;
  const b = 100 - a;
  const off = Math.abs(50 - a);
  const grade = off < 1.5 ? "Perfect split" : off < 5 ? "Close" : off < 10 ? "Decent" : "Off center";
  return { a, b, off, grade };
}

function nextCatalogId(current: string): string {
  const ids = CATALOG.filter((c) => {
    if (c.id === current) return false;
    try {
      return isBulky3D(piecesForObject(c.id, true, null));
    } catch {
      return false;
    }
  }).map((c) => c.id);
  if (!ids.length) {
    const fallback = CATALOG.map((c) => c.id).filter((id) => id !== current);
    return fallback[Math.floor(Math.random() * fallback.length)] ?? "chair";
  }
  return ids[Math.floor(Math.random() * ids.length)] ?? "chair";
}

function launchVolley(pieces: Piece[]): { pieces: Piece[]; shot: VolleyShot } {
  const src = pieces[0] ?? { verts: [], hulls: undefined };
  const launched = throwOverWall(src);
  const spin = randomSpinQuat();
  return {
    pieces: pieces.map((p) => ({
      ...p,
      fixed: false,
      glued: false,
      position: launched.from,
      quaternion: spin,
      linvel: [0, 0, 0],
      angvel: [0, 0, 0],
    })),
    shot: {
      from: launched.from,
      vel: launched.vel,
      ang: launched.ang,
      at: performance.now() + VOLLEY_HOLD_MS,
      fired: false,
    },
  };
}

function applyLevel(level: Level, custom: CustomModel | null): Partial<SlicerState> {
  const objectId = custom ? UPLOAD_ID : level.objectId;
  const pieces = rebuild(objectId, level.unified, custom);
  const catalogStart = rebuild(level.objectId, level.unified, null).length;
  return {
    levelId: level.id,
    objectId,
    unified: level.unified,
    custom: custom ?? null,
    pieces,
    playGoal: adaptedGoal(level, pieces.length, catalogStart),
    cuts: 0,
    started: false,
    cutting: false,
    result: null,
    combo: 0,
    startedAt: performance.now(),
    lastCutAt: 0,
    uploadError: null,
    celebrate: false,
  };
}

export const useSlicer = create<SlicerState>((set, get) => ({
  objectId: first.objectId,
  tool: "cut",
  look: "both",
  xrWeapon: "point",
  xrFloorLift: 0.35,
  unified: first.unified,
  custom: null,
  uploading: false,
  pendingShow: false,
  loadNotes: [],
  loadDetail: "",
  uploadError: null,
  pieces: piecesForObject(first.objectId, first.unified, null),
  cuts: 0,
  started: false,
  cutting: false,
  levelId: first.id,
  playGoal: first.goalPieces,
  unlocked: saved.unlocked,
  stars: saved.stars,
  result: null,
  combo: 0,
  score: 0,
  startedAt: 0,
  lastCutAt: 0,
  throughCut: prefs.throughCut,
  fillCuts: prefs.fillCuts,
  debugHulls: prefs.debugHulls,
  physicsEngine: prefs.physicsEngine,
  music: prefs.music,
  polyforkRandom: prefs.polyforkRandom,
  celebrate: false,
  mode: "static" as GameMode,
  splitReport: null,
  volleyThrows: 0,
  volleyBest: null,
  volleyShot: null,
  volleyCrestAt: 0,
  volleyReloadAt: 0,
  setMode: (mode) => set({ mode, splitReport: null, result: null, celebrate: false, volleyShot: mode === "volley" ? get().volleyShot : null, volleyCrestAt: 0, volleyReloadAt: 0 }),
  throwVolley: async () => {
    const s = get();
    set({
      mode: "volley",
      splitReport: null,
      result: null,
      celebrate: false,
      volleyCrestAt: 0,
      volleyReloadAt: 0,
      cutting: false,
      tool: "cut",
      unified: true,
      uploading: s.polyforkRandom,
      pendingShow: s.polyforkRandom,
      loadNotes: s.polyforkRandom ? [{ text: "load    next throw", tone: "run" }] : s.loadNotes,
      loadDetail: s.polyforkRandom ? "catalog  next object" : s.loadDetail,
    });
    let objectId = s.objectId;
    let custom = s.custom;
    if (s.polyforkRandom) {
      custom = null;
      objectId = UPLOAD_ID;
      for (let n = 0; n < 8 && !custom; n++) {
        try {
          const next = await randomPolyforkModel((text) => get().pushLoad(text));
          const probe = rebuild(UPLOAD_ID, true, next);
          if (isBulky3D(probe)) {
            custom = next;
            objectId = UPLOAD_ID;
            get().pushLoad("shape   bulky 3D");
          } else {
            get().pushLoad("skip    flat mesh");
          }
        } catch (err) {
          set({
            uploading: false,
            pendingShow: false,
            uploadError: err instanceof Error ? err.message : "Polyfork failed",
          });
          break;
        }
      }
      if (!custom) {
        objectId = nextCatalogId(s.objectId);
        custom = null;
      }
    } else {
      objectId = nextCatalogId(s.objectId === UPLOAD_ID ? "" : s.objectId);
      custom = null;
    }
    const src = rebuild(objectId, true, custom);
    const launched = launchVolley(src);
    set({
      mode: "volley",
      objectId,
      custom,
      unified: true,
      pieces: launched.pieces,
      volleyShot: launched.shot,
      volleyCrestAt: 0,
      volleyReloadAt: 0,
      cuts: 0,
      started: true,
      cutting: false,
      splitReport: null,
      result: null,
      celebrate: false,
      combo: 0,
      lastCutAt: 0,
      startedAt: performance.now(),
      volleyThrows: get().volleyThrows + 1,
      tool: "cut",
      uploading: Boolean(s.polyforkRandom && custom),
      pendingShow: Boolean(s.polyforkRandom && custom),
      uploadError: custom || !s.polyforkRandom ? null : get().uploadError,
    });
  },
  missVolley: () =>
    set((s) => {
      if (s.mode !== "volley" || s.splitReport) return s;
      return {
        splitReport: { a: 0, b: 0, off: 50, grade: "Missed" },
        volleyReloadAt: performance.now() + VOLLEY_RELOAD_MS,
      };
    }),
  faceVolley: () =>
    set((s) => {
      if (s.mode !== "volley" || s.splitReport) return s;
      return {
        splitReport: { a: 0, b: 0, off: 50, grade: "Right in the face" },
        volleyReloadAt: performance.now() + VOLLEY_RELOAD_MS,
      };
    }),
  fireVolley: () =>
    set((s) => {
      if (!s.volleyShot || s.volleyShot.fired) return s;
      return { volleyShot: { ...s.volleyShot, fired: true } };
    }),
  crestVolley: () =>
    set((s) => {
      if (s.mode !== "volley" || s.volleyCrestAt) return s;
      return { volleyCrestAt: performance.now() };
    }),
  setTool: (tool) => set({ tool, cutting: false }),
  setLook: (look) => set({ look }),
  setXrWeapon: (xrWeapon) => set({ xrWeapon }),
  setThroughCut: (throughCut) => {
    persistPrefs({ throughCut });
    set({ throughCut });
  },
  setFillCuts: (fillCuts) => {
    persistPrefs({ fillCuts });
    set({ fillCuts });
  },
  setDebugHulls: (debugHulls) => {
    persistPrefs({ debugHulls });
    set({ debugHulls });
  },
  setPhysicsEngine: (physicsEngine) => {
    persistPrefs({ physicsEngine });
    set({ physicsEngine });
    const s = get();
    if (s.mode === "volley") s.throwVolley();
    else s.reset();
  },
  setMusic: (music) => {
    persistPrefs({ music });
    set({ music });
    void import("./music").then((m) => m.setMusicWanted(music));
  },
  setCelebrate: (celebrate) => set({ celebrate }),
  pushLoad: (text, tone = "info") =>
    set((s) => ({ loadNotes: [...s.loadNotes.slice(-24), { text, tone }], loadDetail: text })),
  markMeshShown: () =>
    set({
      uploading: false,
      pendingShow: false,
      loadDetail: "",
    }),
  setPolyforkRandom: (polyforkRandom) => {
    persistPrefs({ polyforkRandom });
    set({ polyforkRandom });
    if (!polyforkRandom) {
      const s = get();
      const level = levelById(s.levelId);
      set({
        objectId: level.objectId,
        custom: null,
        pieces: rebuild(level.objectId, s.unified, null),
        cuts: 0,
        started: false,
        cutting: false,
        result: null,
        startedAt: performance.now(),
      });
    }
  },
  rollPolyfork: async () => {
    const note = (text: string, tone: LoadNote["tone"] = "info") => {
      get().pushLoad(text, tone);
    };
    set({
      uploading: true,
      pendingShow: true,
      uploadError: null,
      loadNotes: [],
      loadDetail: "catalog  Polyfork",
      result: null,
      celebrate: false,
      pieces: [],
    });
    note("load    Polyfork random", "run");
    try {
      const custom = await randomPolyforkModel((text) => note(text));
      const s = get();
      const level = levelById(s.levelId);
      note("build   pieces + paint", "run");
      const pieces = rebuild(UPLOAD_ID, s.unified, custom);
      const catalogStart = rebuild(level.objectId, level.unified, null).length;
      note(`ready   ${custom.name} · ${pieces.length} parts`, "ok");
      set({
        custom,
        objectId: UPLOAD_ID,
        pieces,
        playGoal: adaptedGoal(level, pieces.length, catalogStart),
        cuts: 0,
        started: false,
        cutting: false,
        result: null,
        combo: 0,
        startedAt: performance.now(),
        uploading: true,
        pendingShow: true,
        uploadError: null,
      });
    } catch (err) {
      set({
        uploading: false,
        pendingShow: false,
        uploadError: err instanceof Error ? err.message : "Polyfork failed",
      });
    }
  },
  nudgeFloor: (delta) =>
    set((s) => ({ xrFloorLift: Math.min(1.6, Math.max(-0.4, s.xrFloorLift + delta)) })),
  setObject: (id) =>
    set((s) => {
      if (id === s.objectId) return s;
      return {
        objectId: id,
        pieces: rebuild(id, s.unified, s.custom),
        cuts: 0,
        started: false,
        cutting: false,
        result: null,
        combo: 0,
        startedAt: performance.now(),
        uploadError: null,
      };
    }),
  setUnified: (unified) =>
    set((s) => ({
      unified,
      pieces: rebuild(s.objectId, unified, s.custom),
      cuts: 0,
      started: false,
      cutting: false,
      result: null,
      combo: 0,
      startedAt: performance.now(),
    })),
  setCutting: (v) => set({ cutting: v }),
  markStarted: () => set({ started: true }),
  loadGlb: async (file) => {
    set({
      uploading: true,
      pendingShow: true,
      uploadError: null,
      loadNotes: [{ text: `file   ${file.name}`, tone: "run" }],
      loadDetail: "file   reading GLB",
      pieces: [],
      result: null,
      celebrate: false,
    });
    try {
      const { customFromGlb } = await import("./glb");
      get().pushLoad("parse  gltf", "run");
      const custom = await customFromGlb(file);
      const s = get();
      const level = levelById(s.levelId);
      const pieces = rebuild("upload", s.unified, custom);
      const catalogStart = rebuild(level.objectId, level.unified, null).length;
      get().pushLoad(`ready   ${custom.name}`, "ok");
      set({
        custom,
        objectId: "upload",
        pieces,
        playGoal: adaptedGoal(level, pieces.length, catalogStart),
        cuts: 0,
        started: false,
        cutting: false,
        uploading: true,
        pendingShow: true,
        uploadError: null,
        result: null,
        combo: 0,
        startedAt: performance.now(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load that GLB";
      set({ uploading: false, pendingShow: false, uploadError: message });
    }
  },
  replacePiece: (id, next) => {
    set((s) => {
      const split = next.length > 1;
      const now = performance.now();
      const combo = split && now - s.lastCutAt < 1400 ? s.combo + 1 : split ? 1 : s.combo;
      let pieces = dropUnsupported([...s.pieces.filter((p) => p.id !== id), ...next]);
      if (s.mode === "volley" && pieces.length >= 2) {
        const geos = pieces.map((p) => getPaint(p.id));
        const vols = splitMasses(geos).map((v, i) => (v > 1e-12 ? v : pieceVolume(pieces[i])));
        const total = vols.reduce((a, b) => a + b, 0);
        if (total > 1e-12) {
          pieces = pieces.map((p, i) => ({ ...p, share: (vols[i] / total) * 100 }));
        }
      }
      return {
        pieces,
        cuts: split ? s.cuts + 1 : s.cuts,
        combo,
        lastCutAt: split ? now : s.lastCutAt,
        score: split ? s.score + 80 + combo * 25 : s.score,
        started: true,
      };
    });
    if (get().mode === "static") get().tickCampaign(performance.now());
  },
  commitVolleySplit: () =>
    set((s) => {
      if (s.mode !== "volley" || s.splitReport || s.pieces.length < 2) return s;
      const geos = s.pieces.map((p) => getPaint(p.id));
      const vols = splitMasses(geos).map((v, i) => (v > 1e-12 ? v : pieceVolume(s.pieces[i])));
      const total = vols.reduce((a, b) => a + b, 0);
      let pieces = s.pieces;
      if (total > 1e-12) {
        const shares = new Map(s.pieces.map((p, i) => [p.id, (vols[i] / total) * 100]));
        pieces = s.pieces.map((p) => ({ ...p, share: shares.get(p.id) ?? 0 }));
      }
      const splitReport = splitFromPieces(pieces);
      if (!splitReport) return s;
      const volleyBest = s.volleyBest == null ? splitReport.off : Math.min(s.volleyBest, splitReport.off);
      return {
        pieces,
        splitReport,
        volleyBest,
        volleyReloadAt: performance.now() + VOLLEY_RELOAD_MS,
      };
    }),
  smash: () =>
    set((s) => ({
      started: true,
      pieces: s.pieces.map((p) => {
        const id = `${p.id}-s${Math.random().toString(36).slice(2, 6)}`;
        const src = getPaint(p.id);
        if (src) setPaint(id, src.clone());
        const glow = getCutGlow(p.id);
        if (glow) setCutGlow(id, glow.clone());
        return {
          ...p,
          id,
          fixed: false,
          glued: false,
          linvel: [
            (Math.random() - 0.5) * 0.7,
            0.45 + Math.random() * 0.9,
            (Math.random() - 0.5) * 0.7,
          ],
          angvel: [
            (Math.random() - 0.5) * 2.4,
            (Math.random() - 0.5) * 2.4,
            (Math.random() - 0.5) * 2.4,
          ],
        };
      }),
    })),
  reset: () => {
    if (get().mode === "volley") {
      void get().throwVolley();
      return;
    }
    set((s) => {
      const level = levelById(s.levelId);
      if (s.custom && s.objectId === UPLOAD_ID) {
        return {
          ...applyLevel(level, s.custom),
          objectId: UPLOAD_ID,
          custom: s.custom,
          pieces: rebuild(UPLOAD_ID, level.unified, s.custom),
          score: s.score,
        };
      }
      return { ...applyLevel(level, null), score: s.score };
    });
  },
  loadLevel: (id) => {
    const level = levelById(id);
    if (level.id > get().unlocked) return;
    set({
      uploading: true,
      pendingShow: true,
      loadNotes: [{ text: `level  ${level.id} ${level.name}`, tone: "run" }],
      loadDetail: `level  ${level.name}`,
      result: null,
      celebrate: false,
      pieces: [],
      cuts: 0,
    });
    if (get().polyforkRandom) return get().rollPolyfork();
    set({
      ...applyLevel(level, null),
      uploading: true,
      pendingShow: true,
      loadNotes: [{ text: `mesh   ${level.objectId}`, tone: "ok" }],
      loadDetail: "mesh   placing catalog object",
    });
  },
  tickCampaign: (now) =>
    set((s) => {
      if (s.result || s.mode !== "static") return s;
      const level = levelById(s.levelId);
      const goal = s.playGoal || level.goalPieces;
      const startPieces = rebuild(s.objectId, level.unified, s.custom).length;
      const elapsed = s.startedAt ? (now - s.startedAt) / 1000 : 0;
      const overCuts = level.maxCuts > 0 && s.cuts >= level.maxCuts && s.pieces.length < goal;
      const overTime = level.seconds > 0 && elapsed > level.seconds;
      const won = s.started && s.pieces.length >= goal && !overTime && !(level.maxCuts > 0 && s.cuts > level.maxCuts);
      if (won) {
        const stars = starsFor({ ...level, goalPieces: goal }, s.cuts, s.pieces.length, elapsed, startPieces);
        const starArr = s.stars.slice();
        starArr[level.id] = Math.max(starArr[level.id] ?? 0, stars);
        const unlocked = Math.max(s.unlocked, Math.min(LEVELS.length, level.id + 1));
        persist(unlocked, starArr);
        return {
          result: { win: true, stars, pieces: s.pieces.length, cuts: s.cuts, goal, elapsed },
          stars: starArr,
          unlocked,
          score: s.score + stars * 400,
        };
      }
      if (s.started && (overCuts || overTime)) {
        return {
          result: {
            win: false,
            stars: 0,
            pieces: s.pieces.length,
            cuts: s.cuts,
            goal,
            reason: overCuts ? "cuts" : "time",
            elapsed,
          },
        };
      }
      return s;
    }),
}));

export function currentLevel(): Level {
  return levelById(useSlicer.getState().levelId);
}
