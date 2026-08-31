import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATALOG } from "./objects";
import { LEVELS } from "./levels";
import { loadBox3D } from "./box3d/load";

type Line = { t: string; text: string; tone: "ok" | "run" | "info" };

type Step = {
  id: string;
  title: string;
  detail: string;
};

const STEPS: Step[] = [
  { id: "host", title: "Host", detail: "Attach browser session" },
  { id: "save", title: "Save", detail: "Read campaign progress" },
  { id: "catalog", title: "Catalog", detail: "Hydrate fixture library" },
  { id: "levels", title: "Campaign", detail: "Map 40 stages across four tiers" },
  { id: "input", title: "Input", detail: "Pointer, touch, XR hands" },
  { id: "audio", title: "Audio", detail: "Web Audio graph (gesture-gated)" },
  { id: "gl", title: "Renderer", detail: "WebGL2 · dpr 1 · local-floor" },
  { id: "phys", title: "Physics", detail: "Box3D WASM world, gravity −9.81" },
  { id: "mesh", title: "Mesh", detail: "Level 1 · First Spark · unified hull" },
  { id: "hud", title: "HUD", detail: "Overlay, trail, weapons, XR launch" },
];

function stamp(ms: number) {
  const s = Math.floor(ms / 1000);
  const frac = Math.floor(ms % 1000)
    .toString()
    .padStart(3, "0");
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}.${frac}`;
}

function uaShort() {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return "iOS Safari";
  if (/Android/.test(ua)) return "Android";
  if (/Edg\//.test(ua)) return "Edge";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Safari/.test(ua)) return "Safari";
  return "browser";
}

export function BootScreen({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [wasm, setWasm] = useState(false);
  const [wasmErr, setWasmErr] = useState<string | null>(null);
  const [hide, setHide] = useState(false);
  const [gone, setGone] = useState(false);
  const t0 = useRef(typeof performance === "undefined" ? 0 : performance.now());
  const logRef = useRef<HTMLDivElement>(null);

  const push = (text: string, tone: Line["tone"] = "info") => {
    const t = stamp(performance.now() - t0.current);
    setLines((prev) => {
      if (prev[prev.length - 1]?.text === text) return prev;
      return [...prev, { t, text, tone }];
    });
  };

  useEffect(() => {
    push(`boot  slice campaign · ${uaShort()}`);
    push(`view  ${window.innerWidth}×${window.innerHeight}  dpr ${window.devicePixelRatio || 1}`);
    void loadBox3D()
      .then(() => {
        setWasm(true);
        push("phys  box3d module compiled", "ok");
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "wasm failed";
        setWasmErr(msg);
        push(`phys  ${msg}`, "info");
      });
    void Promise.all([
      navigator.xr?.isSessionSupported("immersive-vr").catch(() => false) ?? Promise.resolve(false),
      navigator.xr?.isSessionSupported("immersive-ar").catch(() => false) ?? Promise.resolve(false),
    ]).then(([vr, ar]) => {
      push(`xr    vr ${vr ? "yes" : "no"} · ar ${ar ? "yes" : "no"}`);
    });
  }, []);

  useEffect(() => {
    if (gone) return;
    const id = window.setInterval(() => {
      setStep((s) => {
        if (s >= STEPS.length) return s;
        const next = STEPS[s];
        if (next.id === "phys" && !wasm && !wasmErr) return s;
        return s + 1;
      });
    }, 280);
    return () => window.clearInterval(id);
  }, [wasm, wasmErr, gone]);

  useEffect(() => {
    if (step === 0) return;
    const prev = STEPS[step - 1];
    if (!prev) return;
    const extras: Record<string, string[]> = {
      host: [`host  ${location.protocol}//${location.host}`],
      save: [
        `save  ${localStorage.getItem("slice-campaign-v1") ? "restore local" : "empty · unlocked 1"}`,
      ],
      catalog: [`cat   ${CATALOG.length} fixtures`],
      levels: [`lvl   ${LEVELS.length} · easy 10 · medium 10 · hard 10 · expert 10`],
      input: ["in    cut drag · orbit · no hold-select"],
      audio: ["aud   context locked until first pointer"],
      gl: ["gl    three r3f · shadows · fog 6–18"],
      phys: [wasmErr ? `phys  error ${wasmErr}` : "phys  world create · continuous collision"],
      mesh: ["mesh  convex hull · weld islands"],
      hud: ["hud   campaign overlay · trail · lasers"],
    };
    for (const text of extras[prev.id] ?? [`ok    ${prev.title.toLowerCase()}`]) {
      push(text, "ok");
    }
  }, [step, wasmErr]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  useEffect(() => {
    if (step < STEPS.length) return;
    if (!wasm && !wasmErr) return;
    push("ready enter", "run");
    const a = window.setTimeout(() => setHide(true), 420);
    const b = window.setTimeout(() => setGone(true), 720);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [step, wasm, wasmErr]);

  const pct = Math.round((Math.min(step, STEPS.length) / STEPS.length) * 100);
  const current = STEPS[Math.min(step, STEPS.length - 1)];

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-bg">
      {children}
      {gone ? null : (
        <div
          className={`pointer-events-auto absolute inset-0 z-50 grid place-items-center bg-bg/95 p-4 transition-opacity duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hide ? "opacity-0" : "opacity-100"
          }`}
        >
          <section className="w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-lg">
            <p className="font-mono text-[11px] tracking-[0.22em] text-accent uppercase">Slice campaign</p>
            <h1 className="mt-1 text-xl font-medium tracking-tight">Booting studio</h1>
            <p className="mt-1 text-sm text-muted">
              {step < STEPS.length ? current.detail : wasmErr ? "Physics failed — retrying on canvas." : "Handing off to the scene."}
            </p>

            <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface-2">
              <div
                className="load-shimmer h-full bg-accent transition-[width] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 font-mono text-[11px] tabular-nums text-subtle">{pct}%</p>

            <ol className="mt-4 grid gap-1">
              {STEPS.map((s, i) => {
                const state = i < step ? "ok" : i === step ? "run" : "wait";
                return (
                  <li
                    key={s.id}
                    className={`flex items-baseline gap-2 font-mono text-[11px] leading-snug ${
                      state === "ok" ? "text-muted" : state === "run" ? "text-accent" : "text-subtle"
                    }`}
                  >
                    <span className="w-4 shrink-0 tabular-nums">{state === "ok" ? "ok" : state === "run" ? ">" : "·"}</span>
                    <span className="w-20 shrink-0 tracking-wide uppercase">{s.title}</span>
                    <span className="min-w-0 truncate">{s.detail}</span>
                  </li>
                );
              })}
            </ol>

            <div
              ref={logRef}
              className="mt-4 max-h-36 overflow-y-auto rounded-md border border-line bg-bg px-3 py-2 font-mono text-[11px] leading-relaxed text-subtle"
            >
              {lines.map((ln, i) => (
                <p key={`${ln.t}-${i}`} className={ln.tone === "ok" ? "text-muted" : ln.tone === "run" ? "text-accent" : ""}>
                  <span className="mr-2 text-subtle">{ln.t}</span>
                  {ln.text}
                </p>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
