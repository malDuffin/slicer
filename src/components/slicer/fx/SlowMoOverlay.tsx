import { useEffect, useRef } from "react";
import { slowAmount } from "../simTime";
import { playSlowMo } from "../audio";
import { useFx } from "./store";

export function SlowMoOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let display = 0;
    let snap = 0;
    let prevTarget = 0;
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const r = dpr();
      canvas.width = Math.floor(w * r);
      canvas.height = Math.floor(h * r);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(r, 0, 0, r, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const target = slowAmount();
      const snapAt = useFx.getState().realtimeSnapAt;
      const snapAge = snapAt ? (performance.now() - snapAt) / 420 : 99;
      if (prevTarget > 0.35 && target < 0.08) snap = 1;
      prevTarget = target;
      if (snapAge < 1) snap = Math.max(snap, 1 - snapAge);
      const leave = target < display;
      display += (target - display) * (leave ? 0.42 : 0.16);
      if (display < 0.004) display = 0;
      snap *= 0.9;
      wrap.style.opacity = String(Math.max(display, snap * 0.85));
      wrap.style.pointerEvents = "none";

      if (display > 0.35 && !shown.current) {
        shown.current = true;
        playSlowMo();
      }
      if (display < 0.12) shown.current = false;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.46;
      const t = performance.now() * 0.001;

      if (snap > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const flash = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.7);
        flash.addColorStop(0, `rgba(255,255,255,${0.22 * snap})`);
        flash.addColorStop(0.35, `rgba(125,255,240,${0.12 * snap})`);
        flash.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = `rgba(255,255,255,${0.55 * snap})`;
        const reach = Math.min(w, h) * (0.15 + (1 - snap) * 0.85);
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * Math.PI * 2 + t * 2;
          const r0 = reach * 0.12;
          const r1 = reach * (0.7 + (i % 3) * 0.18);
          ctx.lineWidth = i % 4 === 0 ? 2.4 : 1;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(125,255,240,${0.7 * snap})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, reach * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (display < 0.02) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const vig = ctx.createRadialGradient(cx, cy, h * 0.12, cx, cy, h * 0.78);
      vig.addColorStop(0, "rgba(8,18,22,0)");
      vig.addColorStop(0.55, `rgba(4,10,14,${0.12 * display})`);
      vig.addColorStop(1, `rgba(2,6,8,${0.55 * display})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(125,255,240,${0.07 * display})`;
      ctx.lineWidth = 1;
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.08;
        const wobble = 0.7 + 0.3 * Math.sin(t * 1.4 + i);
        const r0 = Math.min(w, h) * 0.08 * wobble;
        const r1 = Math.min(w, h) * (0.42 + 0.18 * Math.sin(t * 0.7 + i * 1.7));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();

      const ringR = Math.min(w, h) * 0.34;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35);
      ctx.strokeStyle = `rgba(125,255,240,${0.35 * display})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([18, 28]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const cams = 12;
      for (let i = 0; i < cams; i++) {
        const ang = (i / cams) * Math.PI * 2;
        const x = Math.cos(ang) * ringR;
        const y = Math.sin(ang) * ringR;
        ctx.fillStyle = `rgba(220,255,248,${0.55 * display})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(-t * 0.7);
      ctx.strokeStyle = `rgba(255,120,90,${0.22 * display})`;
      ctx.setLineDash([6, 22]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = `rgba(220,255,248,${0.035 * display})`;
      for (let i = 0; i < 90; i++) {
        const gx = ((i * 97 + t * 40) % w);
        const gy = ((i * 53 + t * 18) % h);
        ctx.fillRect(gx, gy, 1.2, 1.2);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
      style={{ opacity: 0 }}
      aria-hidden
    >
      <div className="absolute inset-0 bg-[rgba(0,40,48,0.12)] mix-blend-overlay" />
      <div
        className="absolute inset-0"
        style={{
          boxShadow:
            "inset 0 0 120px rgba(0,0,0,0.55), inset 18px 0 40px rgba(255,70,90,0.12), inset -18px 0 40px rgba(80,255,230,0.14)",
        }}
      />
      <div className="absolute top-0 right-0 left-0 h-[7vh] bg-black/80">
        <div className="absolute right-0 bottom-0 left-0 h-px bg-accent/50" />
      </div>
      <div className="absolute right-0 bottom-0 left-0 h-[7vh] bg-black/80">
        <div className="absolute top-0 right-0 left-0 h-px bg-accent/50" />
      </div>
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
