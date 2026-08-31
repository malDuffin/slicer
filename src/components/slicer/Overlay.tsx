import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Orbit,
  Scissors,
  Box,
  Spline,
  Layers,
  Group,
  Upload,
  Sword,
  Pointer,
  Star,
  Settings,
  ChevronLeft,
  Map as MapIcon,
  Flame,
  Bug,
  Crosshair,
  Volume2,
  VolumeX,
} from "lucide-react";
import { UserButton, SignedIn, SignedOut } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useSlicer, type LoadNote, type SplitReport } from "./store";
import { nextLook } from "./types";
import { CATALOG, UPLOAD_ID, catalogItem } from "./objects";
import { LEVELS, TIERS, levelById, type Level } from "./levels";
import { PHYSICS_ENGINES, type PhysicsEngine } from "./types";
import { xrStore } from "./xrStore";
import { playFail, playWin, unlockAudio } from "./audio";
import { simTimeScale } from "./simTime";
import { VOLLEY_RELOAD_MS } from "./volley";
import { useFx } from "./fx/store";

type Sheet = "none" | "settings" | "map";

export function Overlay() {
  const cuts = useSlicer((s) => s.cuts);
  const reset = useSlicer((s) => s.reset);
  const smash = useSlicer((s) => s.smash);
  const pieces = useSlicer((s) => s.pieces);
  const tool = useSlicer((s) => s.tool);
  const look = useSlicer((s) => s.look);
  const objectId = useSlicer((s) => s.objectId);
  const setTool = useSlicer((s) => s.setTool);
  const setLook = useSlicer((s) => s.setLook);
  const levelId = useSlicer((s) => s.levelId);
  const loadLevel = useSlicer((s) => s.loadLevel);
  const result = useSlicer((s) => s.result);
  const unlocked = useSlicer((s) => s.unlocked);
  const stars = useSlicer((s) => s.stars);
  const custom = useSlicer((s) => s.custom);
  const uploading = useSlicer((s) => s.uploading);
  const pendingShow = useSlicer((s) => s.pendingShow);
  const loadNotes = useSlicer((s) => s.loadNotes);
  const loadDetail = useSlicer((s) => s.loadDetail);
  const playGoal = useSlicer((s) => s.playGoal);
  const setCelebrate = useSlicer((s) => s.setCelebrate);
  const mode = useSlicer((s) => s.mode);
  const setMode = useSlicer((s) => s.setMode);
  const throwVolley = useSlicer((s) => s.throwVolley);
  const reloadAt = useSlicer((s) => s.volleyReloadAt);

  useEffect(() => {
    if (!reloadAt) return;
    const wait = Math.max(16, reloadAt - performance.now());
    const id = window.setTimeout(() => {
      void useSlicer.getState().throwVolley();
    }, wait);
    return () => window.clearTimeout(id);
  }, [reloadAt]);
  const splitReport = useSlicer((s) => s.splitReport);
  const volleyBest = useSlicer((s) => s.volleyBest);
  const level = levelById(levelId);
  const [view, setView] = useState<"menu" | "play">("menu");
  const [sheet, setSheet] = useState<Sheet>("none");
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    if (useSlicer.getState().startedAt === 0) useSlicer.getState().loadLevel(useSlicer.getState().levelId);
  }, []);

  useEffect(() => {
    if (!result) {
      setShowResult(false);
      return;
    }
    if (!result.win) {
      setShowResult(true);
      playFail();
    } else {
      playWin();
    }
  }, [result]);

  useEffect(() => {
    if (!result?.win || showResult) return;
    const last = useSlicer.getState().lastCutAt;
    const wait = Math.max(0, 3000 - (performance.now() - last));
    const id = window.setTimeout(() => setShowResult(true), wait);
    return () => window.clearTimeout(id);
  }, [result, showResult, cuts]);

  useEffect(() => {
    setCelebrate(Boolean(showResult && result?.win && view === "play"));
    return () => setCelebrate(false);
  }, [showResult, result, view, setCelebrate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sheet !== "none") setSheet("none");
        else if (view === "play") setView("menu");
        return;
      }
      if (view !== "play" || sheet !== "none") return;
      if (e.key === "r" || e.key === "R") reset();
      if (e.key === "c" || e.key === "C") setTool("cut");
      if (e.key === "v" || e.key === "V") setTool("orbit");
      if (e.key === "w" || e.key === "W") setLook(nextLook(look));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [look, reset, setLook, setTool, sheet, view]);

  const cutsLeft = Math.max(0, level.maxCuts - cuts);
  const totalStars = stars.reduce((a, b) => a + b, 0);
  const tier = TIERS.find((t) => t.id === level.tier);
  const playStatic = async () => {
    unlockAudio();
    setSheet("none");
    setMode("static");
    await Promise.resolve(useSlicer.getState().loadLevel(useSlicer.getState().levelId));
    setView("play");
  };

  const playVolley = async () => {
    unlockAudio();
    setSheet("none");
    setMode("volley");
    await Promise.resolve(useSlicer.getState().throwVolley());
    setView("play");
  };

  return (
    <div className={`absolute inset-0 z-10 select-none text-fg ${view === "menu" || sheet !== "none" ? "pointer-events-auto" : "pointer-events-none"}`}>
      {mode === "static" && level.seconds > 0 ? <CampaignClock seconds={level.seconds} /> : null}
      {view === "menu" ? (
        <MainMenu
          level={level}
          unlocked={unlocked}
          totalStars={totalStars}
          onStatic={playStatic}
          onVolley={playVolley}
          onLevels={() => setSheet("map")}
          onSettings={() => setSheet("settings")}
        />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <IconBtn
                  label="Menu"
                  onClick={() => {
                    setSheet("none");
                    setView("menu");
                  }}
                >
                  <ChevronLeft className="size-5" />
                </IconBtn>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-widest text-accent uppercase">
                    {mode === "volley" ? "Fifty-fifty" : `${tier?.label} ${level.id}/40`}
                  </p>
                  <h1 className="truncate text-base font-medium tracking-tight">
                    {mode === "volley"
                      ? "Cut it down the middle"
                      : custom && objectId === UPLOAD_ID
                        ? custom.name
                        : level.name}
                  </h1>
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
              <div className="flex gap-1">
                <IconBtn
                  label={tool === "cut" ? "Orbit" : "Cut"}
                  pressed={tool === "orbit"}
                  onClick={() => setTool(tool === "cut" ? "orbit" : "cut")}
                >
                  {tool === "cut" ? <Orbit className="size-5" /> : <Scissors className="size-5" />}
                </IconBtn>
                <IconBtn label="Settings" pressed={sheet === "settings"} onClick={() => setSheet((s) => (s === "settings" ? "none" : "settings"))}>
                  <Settings className="size-5" />
                </IconBtn>
                <MusicBtn />
              </div>
              {mode === "static" && result?.win && !showResult ? (
                <div className="rounded-md border border-accent/40 bg-surface/95 px-3 py-2 text-right shadow-lg backdrop-blur-sm">
                  <div className="flex justify-end gap-0.5 text-accent">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className="size-3.5"
                        fill={result.stars >= n ? "currentColor" : "none"}
                        strokeWidth={1.6}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-sm font-medium">Sliced</p>
                  <p className="text-[11px] leading-snug text-muted">Keep cutting</p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="pointer-events-auto absolute right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 flex items-end justify-between gap-2">
            {mode === "volley" ? (
              <>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <StatPill>
                    {splitReport ? `${splitReport.a.toFixed(0)}/${splitReport.b.toFixed(0)}` : "50/50"}
                  </StatPill>
                  {volleyBest != null ? <StatPill>{volleyBest.toFixed(0)}% best</StatPill> : null}
                  <SlowMoPill />
                </div>
                <ThrowAgainBtn />
              </>
            ) : (
              <>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <StatPill>
                {pieces.length}
                <span className="text-subtle">/{playGoal || level.goalPieces}</span>
              </StatPill>
              <StatPill warn={cutsLeft <= 2}>{cutsLeft} left</StatPill>
              {level.seconds > 0 ? <TimePill seconds={level.seconds} /> : null}
              <ComboPill />
            </div>
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-11 shrink-0 rounded-sm border border-line bg-surface/90 px-4 text-sm font-medium backdrop-blur-sm"
            >
              Retry
            </button>
              </>
            )}
          </div>
          {mode === "volley" && splitReport ? <SplitCallout report={splitReport} /> : null}
          <FaceFlash />
        </>
      )}

      {sheet === "settings" ? (
        <Sheet title="Settings" onClose={() => setSheet("none")}>
          <SettingsBody smash={smash} />
        </Sheet>
      ) : null}

      {sheet === "map" ? (
        <Sheet title="Levels" onClose={() => setSheet("none")}>
          <LevelMap
            levelId={levelId}
            unlocked={unlocked}
            stars={stars}
            onPick={(id) => {
              unlockAudio();
              setMode("static");
              void Promise.resolve(loadLevel(id)).finally(() => {
                setSheet("none");
                setView("play");
              });
            }}
          />
        </Sheet>
      ) : null}

      {showResult && result && view === "play" && mode === "static" && !uploading && !pendingShow ? (
        <div className="pointer-events-auto absolute inset-x-0 top-0 z-40 flex justify-center px-3 pt-[max(4.75rem,calc(env(safe-area-inset-top)+3.6rem))]">
          <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-5 text-center shadow-lg">
            <div className="flex justify-center gap-1 text-accent">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className="size-5"
                  fill={result.win && result.stars >= n ? "currentColor" : "none"}
                  strokeWidth={1.6}
                />
              ))}
            </div>
            <h2 className="mt-2 text-2xl font-medium tracking-tight">{result.win ? "Sliced" : "Failed"}</h2>
            {result.win ? (
              <p className="mt-2 text-sm text-muted">
                {result.pieces} pieces in {result.cuts} cuts.
              </p>
            ) : (
              <FailWhy result={result} level={level} />
            )}
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => reset()}
                className="min-h-11 rounded-sm border border-line bg-surface-2 px-4 text-sm font-medium"
              >
                Retry
              </button>
              {result.win && levelId < 40 ? (
                <button
                  type="button"
                  onClick={() => void Promise.resolve(loadLevel(levelId + 1))}
                  className="min-h-11 rounded-sm bg-accent px-4 text-sm font-medium text-accent-fg"
                >
                  Next level
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowResult(false);
                    setView("menu");
                  }}
                  className="min-h-11 rounded-sm bg-accent px-4 text-sm font-medium text-accent-fg"
                >
                  Menu
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
      {uploading || pendingShow ? <ModelLoadPanel detail={loadDetail} notes={loadNotes} /> : null}
    </div>
  );
}

function ModelLoadPanel({ detail, notes }: { detail: string; notes: LoadNote[] }) {
  const n = notes.length;
  const pct = Math.min(96, 12 + n * 10);
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 grid place-items-center bg-bg/80 p-4">
      <section className="w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-lg">
        <p className="font-mono text-[11px] tracking-[0.22em] text-accent uppercase">Loading model</p>
        <h2 className="mt-1 text-xl font-medium tracking-tight">Bringing it in</h2>
        <p className="mt-1 text-sm text-muted">{detail || "Fetching the next object…"}</p>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface-2">
          <div className="load-shimmer h-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 font-mono text-[11px] tabular-nums text-subtle">{pct}%</p>
        <div className="mt-4 max-h-40 overflow-y-auto rounded-md border border-line bg-bg px-3 py-2 font-mono text-[11px] leading-relaxed text-subtle">
          {notes.length ? (
            notes.map((ln, i) => (
              <p key={`${ln.text}-${i}`} className={ln.tone === "ok" ? "text-muted" : ln.tone === "run" ? "text-accent" : ""}>
                {ln.text}
              </p>
            ))
          ) : (
            <p>waiting…</p>
          )}
        </div>
      </section>
    </div>
  );
}

function MainMenu({
  level,
  unlocked,
  totalStars,
  onStatic,
  onVolley,
  onLevels,
  onSettings,
}: {
  level: Level;
  unlocked: number;
  totalStars: number;
  onStatic: () => void | Promise<void>;
  onVolley: () => void | Promise<void>;
  onLevels: () => void;
  onSettings: () => void;
}) {
  const uploading = useSlicer((s) => s.uploading);
  const polyforkRandom = useSlicer((s) => s.polyforkRandom);
  const custom = useSlicer((s) => s.custom);
  const uploadError = useSlicer((s) => s.uploadError);
  return (
    <div className="flex h-full flex-col justify-end bg-bg/70 p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] backdrop-blur-[2px] sm:justify-center">
      <div className="mx-auto w-full max-w-sm">
        <p className="font-mono text-[11px] tracking-[0.22em] text-accent uppercase">Slice</p>
        <h1 className="mt-2 text-4xl font-medium tracking-tight">Pick a mode</h1>
        <p className="mt-2 text-sm text-muted">Static Slice is the classic table cut. Fifty-fifty throws an object at you.</p>
        {polyforkRandom && custom ? (
          <p className="mt-2 text-sm text-accent">{custom.name}</p>
        ) : null}
        {uploadError ? <p className="mt-2 text-sm text-danger">{uploadError}</p> : null}

        <div className="mt-8 grid gap-2">
          <button
            type="button"
            onClick={() => void onStatic()}
            disabled={uploading}
            className="min-h-[4.25rem] rounded-md bg-accent px-4 py-3 text-left text-accent-fg transition-transform duration-150 ease-out active:scale-[0.97] disabled:opacity-60"
          >
            <span className="flex items-center gap-2 text-base font-medium">
              <Scissors className="size-4" />
              Static Slice
            </span>
            <span className="mt-1 block text-sm text-accent-fg/80">
              {uploading
                ? "Loading object…"
                : polyforkRandom
                  ? "Default · still object, campaign cuts"
                  : `Default · ${level.id}. ${level.name}`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onVolley()}
            disabled={uploading}
            className="min-h-[4.25rem] rounded-md border border-line bg-surface px-4 py-3 text-left transition-transform duration-150 ease-out active:scale-[0.97] disabled:opacity-60"
          >
            <span className="flex items-center gap-2 text-base font-medium">
              <Crosshair className="size-4 text-accent" />
              Fifty-fifty
            </span>
            <span className="mt-1 block text-sm text-muted">Object flies at you. Split it as close to half as you can.</span>
          </button>
          <button
            type="button"
            onClick={onLevels}
            className="flex min-h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium"
          >
            <MapIcon className="size-4" />
            Levels
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="flex min-h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium"
          >
            <Settings className="size-4" />
            Settings
          </button>
        </div>

        <p className="mt-5 font-mono text-xs text-subtle tabular-nums">
          {totalStars}/120 stars · unlocked {unlocked}/40
        </p>
        <div className="mt-4">
          <AuthRow />
        </div>
      </div>
    </div>
  );
}

function MusicBtn() {
  const music = useSlicer((s) => s.music);
  const setMusic = useSlicer((s) => s.setMusic);
  return (
    <IconBtn
      label={music ? "Mute music" : "Play music"}
      pressed={!music}
      onClick={() => {
        unlockAudio();
        setMusic(!music);
      }}
    >
      {music ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
    </IconBtn>
  );
}

function ThrowAgainBtn({ accent = false }: { accent?: boolean }) {
  const throwVolley = useSlicer((s) => s.throwVolley);
  const reloadAt = useSlicer((s) => s.volleyReloadAt);
  const [fill, setFill] = useState(0);

  useEffect(() => {
    if (!reloadAt) {
      setFill(0);
      return;
    }
    let id = 0;
    const tick = () => {
      const t = 1 - (reloadAt - performance.now()) / VOLLEY_RELOAD_MS;
      setFill(Math.min(1, Math.max(0, t)));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [reloadAt]);

  return (
    <button
      type="button"
      onClick={() => void throwVolley()}
      className={
        accent
          ? "relative mt-3 min-h-10 w-full overflow-hidden rounded-sm bg-accent px-3 text-sm font-medium text-accent-fg"
          : "relative min-h-11 shrink-0 overflow-hidden rounded-sm border border-line bg-surface/90 px-4 text-sm font-medium backdrop-blur-sm"
      }
    >
      <span
        className={accent ? "absolute inset-0 origin-left bg-white/25" : "absolute inset-0 origin-left bg-accent/35"}
        style={{ transform: `scaleX(${fill})`, transformOrigin: "left center" }}
      />
      <span className="relative">{fill > 0 && fill < 1 ? `Throw again · ${Math.ceil((1 - fill) * (VOLLEY_RELOAD_MS / 1000))}` : "Throw again"}</span>
    </button>
  );
}

function SlowMoPill() {
  const mode = useSlicer((s) => s.mode);
  const crested = useSlicer((s) => s.volleyCrestAt);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (mode !== "volley") return;
    let id = 0;
    const tick = () => {
      setScale(simTimeScale());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [mode, crested]);
  if (mode !== "volley" || scale > 0.94) return null;
  return <StatPill>{(1 / Math.max(0.15, scale)).toFixed(1)}× slow</StatPill>;
}

function FaceFlash() {
  const at = useFx((s) => s.facePunchAt);
  const [on, setOn] = useState(0);
  useEffect(() => {
    if (!at) return;
    let id = 0;
    const tick = () => {
      const k = 1 - (performance.now() - at) / 380;
      setOn(Math.max(0, k));
      if (k > 0) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [at]);
  if (on <= 0) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[9]"
      style={{
        opacity: on * 0.55,
        background:
          "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.55), rgba(255,80,70,0.28) 42%, rgba(0,0,0,0) 70%)",
      }}
    />
  );
}

function SplitCallout({ report }: { report: SplitReport }) {
  const miss = report.grade === "Missed";
  const face = report.grade === "Right in the face";
  return (
    <div className="pointer-events-auto absolute top-[max(5.5rem,calc(env(safe-area-inset-top)+4.4rem))] right-3 left-3 z-20 flex justify-center">
      <div className="w-full max-w-xs rounded-md border border-accent/35 bg-surface/95 px-4 py-3 text-center shadow-lg backdrop-blur-sm">
        {face ? (
          <>
            <p className="font-mono text-[11px] tracking-[0.18em] text-accent uppercase">Right in the face</p>
            <p className="mt-1 text-3xl font-medium tracking-tight">Oof</p>
            <p className="mt-1 text-sm text-muted">It came straight at you</p>
          </>
        ) : miss ? (
          <p className="text-lg font-medium tracking-tight">Missed</p>
        ) : (
          <>
            <p className="font-mono text-[11px] tracking-[0.18em] text-accent uppercase">{report.grade}</p>
            <p className="mt-1 text-3xl font-medium tracking-tight tabular-nums">
              {report.a.toFixed(0)}
              <span className="text-muted"> / </span>
              {report.b.toFixed(0)}
              <span className="text-base text-muted">%</span>
            </p>
            <p className="mt-1 text-sm text-muted">{report.off.toFixed(1)}% from even</p>
            <p className="mt-1 text-[11px] text-subtle">Next throw in {(VOLLEY_RELOAD_MS / 1000).toFixed(1)}s</p>
          </>
        )}
        <ThrowAgainBtn accent />
      </div>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-bg/55 sm:items-center sm:justify-center" onClick={onClose}>
      <div
        className="max-h-[82dvh] w-full overflow-y-auto rounded-t-lg border border-line bg-surface p-5 shadow-lg sm:max-w-md sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm text-muted hover:text-fg">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SettingsBody({ smash }: { smash: () => void }) {
  const tool = useSlicer((s) => s.tool);
  const look = useSlicer((s) => s.look);
  const setTool = useSlicer((s) => s.setTool);
  const setLook = useSlicer((s) => s.setLook);
  const unified = useSlicer((s) => s.unified);
  const setUnified = useSlicer((s) => s.setUnified);
  const xrWeapon = useSlicer((s) => s.xrWeapon);
  const setXrWeapon = useSlicer((s) => s.setXrWeapon);
  const throughCut = useSlicer((s) => s.throughCut);
  const setThroughCut = useSlicer((s) => s.setThroughCut);
  const fillCuts = useSlicer((s) => s.fillCuts);
  const setFillCuts = useSlicer((s) => s.setFillCuts);
  const debugHulls = useSlicer((s) => s.debugHulls);
  const setDebugHulls = useSlicer((s) => s.setDebugHulls);
  const physicsEngine = useSlicer((s) => s.physicsEngine);
  const setPhysicsEngine = useSlicer((s) => s.setPhysicsEngine);
  const music = useSlicer((s) => s.music);
  const setMusic = useSlicer((s) => s.setMusic);
  const polyforkRandom = useSlicer((s) => s.polyforkRandom);
  const setPolyforkRandom = useSlicer((s) => s.setPolyforkRandom);
  const rollPolyfork = useSlicer((s) => s.rollPolyfork);
  const uploading = useSlicer((s) => s.uploading);
  const custom = useSlicer((s) => s.custom);
  const objectId = useSlicer((s) => s.objectId);
  const setObject = useSlicer((s) => s.setObject);
  const uploadError = useSlicer((s) => s.uploadError);
  const loadGlb = useSlicer((s) => s.loadGlb);
  const item = catalogItem(objectId, custom);

  return (
    <div className="grid gap-5">
      <Section label="Physics">
        <p className="text-sm text-muted">Simulation engine. Box3D is the default. Rapier, Ammo.js (Bullet), and Havok (Babylon) are also available.</p>
        <select
          value={physicsEngine}
          onChange={(e) => setPhysicsEngine(e.target.value as PhysicsEngine)}
          className="min-h-11 w-full rounded-sm border border-line bg-surface-2 px-3 text-sm"
        >
          {PHYSICS_ENGINES.map((eng) => (
            <option key={eng.id} value={eng.id}>
              {eng.label}
            </option>
          ))}
        </select>
      </Section>
      <Section label="Music">
        <p className="text-sm text-muted">Ancient swords, modern laser edge — a training hall loop for battle practice.</p>
        <Seg>
          <SegBtn
            active={music}
            onClick={() => {
              unlockAudio();
              setMusic(true);
            }}
            icon={<Volume2 className="size-4" />}
            label="On"
          />
          <SegBtn
            active={!music}
            onClick={() => setMusic(false)}
            icon={<VolumeX className="size-4" />}
            label="Off"
          />
        </Seg>
      </Section>
      <Section label="Polyfork">
        <p className="text-sm text-muted">
          Pull a random object from the Polyfork catalog and randomize every knob.
        </p>
        <Seg>
          <SegBtn
            active={polyforkRandom}
            onClick={() => setPolyforkRandom(true)}
            icon={<Box className="size-4" />}
            label="On"
          />
          <SegBtn
            active={!polyforkRandom}
            onClick={() => setPolyforkRandom(false)}
            icon={<Spline className="size-4" />}
            label="Off"
          />
        </Seg>
        {polyforkRandom ? (
          <button
            type="button"
            disabled={uploading}
            onClick={() => void rollPolyfork()}
            className="min-h-11 rounded-sm border border-line bg-surface-2 text-sm font-medium disabled:opacity-50"
          >
            {uploading ? "Loading…" : custom ? `Shuffle · ${custom.name}` : "Shuffle object"}
          </button>
        ) : null}
      </Section>
      <Section label="Slice">
        <p className="text-sm text-muted">
          Through-cut waits until the swipe leaves the far side of a part (empty / part / empty, or part / empty).
        </p>
        <Seg>
          <SegBtn
            active={throughCut}
            onClick={() => setThroughCut(true)}
            icon={<Scissors className="size-4" />}
            label="Through"
          />
          <SegBtn
            active={!throughCut}
            onClick={() => setThroughCut(false)}
            icon={<Pointer className="size-4" />}
            label="On contact"
          />
        </Seg>
      </Section>
      <Section label="Cut face">
        <p className="text-sm text-muted">Fill the slice with a cap, or leave an open hole. Cut edges always burn.</p>
        <Seg>
          <SegBtn
            active={fillCuts}
            onClick={() => setFillCuts(true)}
            icon={<Box className="size-4" />}
            label="Filled"
          />
          <SegBtn
            active={!fillCuts}
            onClick={() => setFillCuts(false)}
            icon={<Flame className="size-4" />}
            label="Open hole"
          />
        </Seg>
      </Section>
      <Section label="Debug">
        <p className="text-sm text-muted">Pink overlay is the physics hull Box3D uses for collisions.</p>
        <Seg>
          <SegBtn
            active={debugHulls}
            onClick={() => setDebugHulls(true)}
            icon={<Bug className="size-4" />}
            label="Hulls on"
          />
          <SegBtn
            active={!debugHulls}
            onClick={() => setDebugHulls(false)}
            icon={<Box className="size-4" />}
            label="Off"
          />
        </Seg>
      </Section>
      <Section label="Control">
        <Seg>
          <SegBtn active={tool === "cut"} onClick={() => setTool("cut")} icon={<Scissors className="size-4" />} label="Cut" />
          <SegBtn active={tool === "orbit"} onClick={() => setTool("orbit")} icon={<Orbit className="size-4" />} label="Orbit" />
        </Seg>
      </Section>
      <Section label="Look">
        <Seg>
          <SegBtn active={look === "wire"} onClick={() => setLook("wire")} icon={<Spline className="size-4" />} label="Wire" />
          <SegBtn active={look === "solid"} onClick={() => setLook("solid")} icon={<Box className="size-4" />} label="Solid" />
          <SegBtn active={look === "both"} onClick={() => setLook("both")} icon={<Layers className="size-4" />} label="Both" />
        </Seg>
        <Seg>
          <SegBtn
            active={!unified}
            onClick={() => setUnified(false)}
            icon={<Box className="size-4" />}
            label="Parts"
          />
          <SegBtn
            active={unified}
            onClick={() => setUnified(true)}
            icon={<Group className="size-4" />}
            label="One mesh"
          />
        </Seg>
      </Section>
      <Section label="Hands">
        <Seg>
          <SegBtn active={xrWeapon === "point"} onClick={() => setXrWeapon("point")} icon={<Pointer className="size-4" />} label="Point" />
          <SegBtn active={xrWeapon === "sword"} onClick={() => setXrWeapon("sword")} icon={<Sword className="size-4" />} label="Sword" />
        </Seg>
        <div className="flex gap-2">
          <XrLaunchButtons />
        </div>
      </Section>
      <Section label={`Object · ${item.name}`}>
        <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto">
          {CATALOG.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setObject(c.id)}
              className={`min-h-11 rounded-sm px-3 text-left text-sm ${
                objectId === c.id ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg"
              }`}
            >
              {c.name}
            </button>
          ))}
          {custom ? (
            <button
              type="button"
              onClick={() => setObject(UPLOAD_ID)}
              className={`min-h-11 rounded-sm px-3 text-left text-sm ${
                objectId === UPLOAD_ID ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg"
              }`}
            >
              {custom.name}
            </button>
          ) : null}
        </div>
        <label className="relative flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-line text-sm text-accent">
          <Upload className="size-4" />
          {uploading ? "Loading…" : "Upload GLB"}
          <input
            type="file"
            accept=".glb,.gltf,application/octet-stream"
            aria-label="Upload GLB"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void loadGlb(file);
            }}
          />
        </label>
        {uploadError ? <p className="text-xs text-danger">{uploadError}</p> : null}
      </Section>
      <button
        type="button"
        onClick={() => {
          unlockAudio();
          smash();
        }}
        className="min-h-11 rounded-sm border border-line bg-surface-2 text-sm font-medium"
      >
        Smash
      </button>
      <AuthRow />
    </div>
  );
}

function LevelMap({
  levelId,
  unlocked,
  stars,
  onPick,
}: {
  levelId: number;
  unlocked: number;
  stars: number[];
  onPick: (id: number) => void;
}) {
  return (
    <div className="grid gap-4">
      {TIERS.map((t) => (
        <div key={t.id}>
          <p className={`mb-2 font-mono text-[11px] tracking-wider uppercase ${t.colorClass}`}>{t.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {LEVELS.filter((l) => l.tier === t.id).map((l) => (
              <LevelDot
                key={l.id}
                level={l}
                on={l.id === levelId}
                locked={l.id > unlocked}
                earned={(stars[l.id] ?? 0) > 0}
                onPick={() => onPick(l.id)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function AuthRow() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="h-11 w-24 animate-pulse rounded-sm bg-surface-2" />;
  if (user) {
    return (
      <SignedIn>
        <UserButton />
      </SignedIn>
    );
  }
  return (
    <SignedOut>
      <Link to="/login" className="text-sm text-muted hover:text-fg">
        Sign in
      </Link>
    </SignedOut>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <p className="font-mono text-[11px] tracking-wider text-subtle uppercase">{label}</p>
      {children}
    </div>
  );
}

function Seg({ children }: { children: ReactNode }) {
  return <div className="flex rounded-md border border-line bg-bg p-1">{children}</div>;
}

function SegBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-sm px-2 text-sm font-medium ${
        active ? "bg-accent text-accent-fg" : "text-muted"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function IconBtn({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`pointer-events-auto grid size-11 place-items-center rounded-md border backdrop-blur-sm ${
        pressed ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface/90 text-fg"
      }`}
    >
      {children}
    </button>
  );
}

function CampaignClock({ seconds }: { seconds: number }) {
  const result = useSlicer((s) => s.result);
  const startedAt = useSlicer((s) => s.startedAt);

  useEffect(() => {
    if (result) return;
    const tick = () => useSlicer.getState().tickCampaign(performance.now());
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [seconds, result, startedAt]);

  return null;
}

function TimePill({ seconds }: { seconds: number }) {
  const result = useSlicer((s) => s.result);
  const startedAt = useSlicer((s) => s.startedAt);
  const [remain, setRemain] = useState(seconds);

  useEffect(() => {
    if (result) return;
    const tick = () => {
      const t = performance.now();
      const start = useSlicer.getState().startedAt;
      setRemain(Math.max(0, seconds - (start ? (t - start) / 1000 : 0)));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [seconds, result, startedAt]);

  return (
    <StatPill warn={remain <= 8}>
      {remain.toFixed(0)}s
    </StatPill>
  );
}

function ComboPill() {
  const combo = useSlicer((s) => s.combo);
  const lastCutAt = useSlicer((s) => s.lastCutAt);
  const [live, setLive] = useState(0);

  useEffect(() => {
    if (combo < 2) {
      setLive(0);
      return;
    }
    setLive(combo);
    const left = Math.max(0, 1400 - (performance.now() - lastCutAt));
    const id = window.setTimeout(() => setLive(0), left);
    return () => window.clearTimeout(id);
  }, [combo, lastCutAt]);

  if (live < 2) return null;
  return (
    <StatPill>
      x{live}
    </StatPill>
  );
}

function LevelDot({
  level,
  on,
  locked,
  earned,
  onPick,
}: {
  level: Level;
  on: boolean;
  locked: boolean;
  earned: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={locked}
      aria-label={`Level ${level.id}${locked ? " locked" : ""}`}
      onClick={onPick}
      className={`min-h-10 min-w-10 rounded-sm border px-1.5 font-mono text-[11px] tabular-nums ${
        on
          ? "border-accent bg-accent text-accent-fg"
          : locked
            ? "cursor-not-allowed border-line bg-surface/40 text-subtle"
            : earned
              ? "border-accent/50 bg-surface-2 text-accent"
              : "border-line bg-surface-2 text-muted"
      }`}
    >
      {level.id}
    </button>
  );
}

function FailWhy({
  result,
  level,
}: {
  result: { pieces: number; cuts: number; goal: number; reason?: "cuts" | "time"; elapsed: number };
  level: Level;
}) {
  const goal = result.goal || level.goalPieces;
  const short = Math.max(0, goal - result.pieces);
  const cutsGone = result.reason === "cuts" || (level.maxCuts > 0 && result.cuts >= level.maxCuts);
  const timeLeft = level.seconds > 0 ? Math.max(0, Math.ceil(level.seconds - result.elapsed)) : 0;
  const headline = cutsGone
    ? short > 0
      ? `Needed ${short} more piece${short === 1 ? "" : "s"}.`
      : "No cuts left."
    : short > 0
      ? "The clock ran out."
      : "Time's up.";
  return (
    <div className="mt-2">
      <p className="text-sm text-muted">{headline}</p>
      <div className="mt-3 grid grid-cols-3 gap-1.5 text-left">
        <FailStat label="Pieces" value={`${result.pieces}/${goal}`} warn={short > 0} />
        {level.maxCuts > 0 ? (
          <FailStat label="Cuts" value={`${result.cuts}/${level.maxCuts}`} warn={cutsGone} />
        ) : (
          <FailStat label="Cuts" value={`${result.cuts}`} />
        )}
        {level.seconds > 0 ? (
          <FailStat
            label="Time"
            value={cutsGone && timeLeft > 0 ? `${timeLeft}s left` : "0s"}
            warn={!cutsGone}
          />
        ) : (
          <FailStat label="Time" value="—" />
        )}
      </div>
      {cutsGone && timeLeft > 0 ? (
        <p className="mt-2 text-[11px] text-subtle">Time wasn't the problem — you still had {timeLeft}s.</p>
      ) : null}
    </div>
  );
}

function FailStat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`rounded-sm border px-2 py-1.5 ${warn ? "border-danger/40 bg-surface-2" : "border-line bg-surface-2"}`}>
      <p className="font-mono text-[9px] tracking-wider text-subtle uppercase">{label}</p>
      <p className={`font-mono text-xs tabular-nums ${warn ? "text-danger" : "text-fg"}`}>{value}</p>
    </div>
  );
}

function StatPill({ children, warn }: { children: ReactNode; warn?: boolean }) {
  return (
    <div
      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] tabular-nums backdrop-blur-sm ${
        warn ? "border-danger/40 bg-surface/90" : "border-line bg-surface/90"
      }`}
    >
      {children}
    </div>
  );
}

function XrLaunchButtons() {
  const [vrOk, setVrOk] = useState<boolean | null>(null);
  const [arOk, setArOk] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const xr = navigator.xr;
    if (!xr) {
      setVrOk(false);
      setArOk(false);
      return;
    }
    void xr.isSessionSupported("immersive-vr").then(setVrOk).catch(() => setVrOk(false));
    void xr.isSessionSupported("immersive-ar").then(setArOk).catch(() => setArOk(false));
  }, []);

  const enter = async (mode: "vr" | "ar") => {
    setErr(null);
    setBusy(true);
    unlockAudio();
    try {
      const session = mode === "vr" ? await xrStore.enterVR() : await xrStore.enterAR();
      if (!session) {
        setErr(mode === "vr" ? "VR isn’t available on this device." : "AR isn’t available on this device.");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start XR";
      setErr(msg.replace(/^Error:\s*/i, ""));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy || vrOk === false}
        onClick={() => void enter("vr")}
        className="min-h-11 flex-1 rounded-sm border border-line bg-surface-2 text-sm font-medium disabled:opacity-40"
      >
        Enter VR
      </button>
      <button
        type="button"
        disabled={busy || arOk === false}
        onClick={() => void enter("ar")}
        className="min-h-11 flex-1 rounded-sm border border-line bg-surface-2 text-sm font-medium disabled:opacity-40"
      >
        Enter AR
      </button>
      {err ? <p className="basis-full text-xs text-danger">{err}</p> : null}
    </>
  );
}
