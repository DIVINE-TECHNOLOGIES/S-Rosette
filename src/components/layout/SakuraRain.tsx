"use client";

import { useEffect, useRef } from "react";

type Petal = { x: number; y: number; s: number; vy: number; sway: number; phase: number; rot: number; vr: number; tumble: number; vt: number; colour: string; alpha: number };

const COLOURS = ["#f4a9bd", "#f08fa9", "#f7bccb", "#ee9db3", "#f9c9d6"];

/** Soft cherry-blossom petals drifting down the whole page. Decoration only: it never blocks clicks. */
export function SakuraRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // respect the visitor's setting
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0, petals: Petal[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const make = (fromTop: boolean): Petal => ({
      x: rand(0, w), y: fromTop ? rand(-h * 0.2, -10) : rand(-10, h),
      s: rand(9, 17), vy: rand(0.5, 1.2), sway: rand(0.4, 1.1), phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2), vr: rand(-0.02, 0.02), tumble: rand(0, Math.PI * 2), vt: rand(0.02, 0.05),
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)], alpha: rand(0.7, 0.95),
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(38, Math.max(14, w / 36)));
      petals = Array.from({ length: count }, () => make(false));
    };

    const draw = (p: Petal) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(Math.cos(p.tumble) * 0.55 + 0.45, 1); // spinning in 3D
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.colour;
      const s = p.s;
      ctx.beginPath();
      ctx.moveTo(0, s);
      ctx.bezierCurveTo(s * 0.9, s * 0.4, s * 0.8, -s * 0.8, s * 0.18, -s * 0.9);
      ctx.lineTo(0, -s * 0.6);
      ctx.lineTo(-s * 0.18, -s * 0.9);
      ctx.bezierCurveTo(-s * 0.8, -s * 0.8, -s * 0.9, s * 0.4, 0, s);
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.y += p.vy;
        p.phase += 0.015;
        p.x += Math.sin(p.phase) * p.sway + 0.25;
        p.rot += p.vr;
        p.tumble += p.vt;
        if (p.y > h + 20 || p.x > w + 30) petals[i] = make(true);
        draw(p);
      }
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick); // pause while the tab is in the background
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}