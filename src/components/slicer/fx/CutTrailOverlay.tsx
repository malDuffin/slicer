import { useEffect, useRef } from "react";
import { useFx } from "./store";
import { useSlicer } from "../store";

export function CutTrailOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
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
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const fx = useFx.getState();
      const tool = useSlicer.getState().tool;
      const { trail, slash, dragging } = fx;

      if (tool === "cut" && dragging) {
        ctx.fillStyle = "rgba(126, 232, 200, 0.01)";
        ctx.fillRect(0, 0, w, h);
      }

      if (trail.length >= 2) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowBlur = 0;
        const passes: Array<[number, string]> = [
          [8, "rgba(126, 232, 200, 0.10)"],
          [3.2, "rgba(168, 255, 240, 0.28)"],
          [1.15, "rgba(236, 255, 250, 0.7)"],
        ];
        for (const [width, color] of passes) {
          ctx.beginPath();
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          for (let i = 0; i < trail.length; i++) {
            if (i === 0) ctx.moveTo(trail[i].x, trail[i].y);
            else ctx.lineTo(trail[i].x, trail[i].y);
          }
          ctx.stroke();
        }
        const tip = trail[trail.length - 1];
        const r = 3.5 + Math.min(3.5, (tip.speed || 0) * 1.2);
        const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, r * 2);
        g.addColorStop(0, "rgba(236,255,250,0.55)");
        g.addColorStop(0.55, "rgba(126,232,200,0.16)");
        g.addColorStop(1, "rgba(126,232,200,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, r * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (slash) {
        const age = (performance.now() - slash.born) / 280;
        const t = Math.max(0, 1 - age);
        if (t > 0) {
          const { x1, y1, x2, y2 } = slash;
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(200, 255, 236, ${0.35 * t})`;
          ctx.lineWidth = 2.2 * t;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 * t})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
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
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-[5]"
      aria-hidden
    />
  );
}
