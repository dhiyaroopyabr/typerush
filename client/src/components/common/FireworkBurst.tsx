"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const COLORS = ["#f5d93b", "#a44cf0", "#3fd0e0", "#48e3a4"];

type Rocket = { x0: number; x1: number; y0: number; y1: number; t: number; dur: number; color: string };
type Spark = { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number; color: string };

export interface FireworkBurstProps {
  children?: ReactNode;
  /** Burst colors, used in order. */
  colors?: string[];
  /** Seconds between launches. */
  interval?: number;
  /** Sparks per burst. */
  particles?: number;
  className?: string;
  style?: CSSProperties;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export default function FireworkBurst({
  children,
  colors = COLORS,
  interval = 0.7,
  particles = 70,
  className,
  style,
}: FireworkBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorKey = colors.join();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const palette = colorKey.split(",");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, scale = 1;
    let stars: { x: number; y: number; r: number; a: number }[] = [];
    let rockets: Rocket[] = [];
    let sparks: Spark[] = [];
    let wait = 0.2, next = 0, launchSide = 0, last = 0, frame = 0;

    const drawStars = () => {
      ctx.fillStyle = "#cfcbe8";
      for (const s of stars) {
        ctx.globalAlpha = s.a;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.max(0.5, Math.min(1.4, Math.min(w, h) / 760));
      stars = Array.from({ length: Math.round((w * h) / 9000) }, () => ({
        x: rand(0, w), y: rand(0, h), r: rand(0.5, 1.6), a: rand(0.1, 0.35),
      }));
      if (still) drawStars();
    };

    const launch = () => {
      const onLeft = launchSide++ % 2 === 0;
      const x = onLeft
        ? rand(w * 0.06, w * 0.28)
        : rand(w * 0.72, w * 0.94);
      rockets.push({
        x0: x, x1: x + rand(-20, 20) * scale,
        y0: h + 30, y1: rand(h * 0.14, h * 0.45),
        t: 0, dur: rand(0.6, 0.9), color: palette[next++ % palette.length],
      });
    };

    const burst = (r: Rocket) => {
      for (let i = 0; i < particles; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = Math.cbrt(Math.random()) * 520 * scale;
        sparks.push({
          x: r.x1, y: r.y1,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          r: rand(1.2, 4.2) * scale, t: 0, life: rand(0.8, 1.4), color: r.color,
        });
      }
    };

    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;

      ctx.clearRect(0, 0, w, h);
      drawStars();

      wait -= dt;
      if (wait <= 0) {
        launch();
        wait = interval * rand(0.85, 1.15);
      }

      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      rockets = rockets.filter((r) => {
        r.t += dt;
        const p = Math.min(r.t / r.dur, 1);
        const ease = 1 - (1 - p) ** 2;
        const x = r.x0 + (r.x1 - r.x0) * ease;
        const y = r.y0 + (r.y1 - r.y0) * ease;
        const tail = (12 + 26 * (1 - p)) * scale;
        const lean = ((r.x1 - r.x0) / (r.y0 - r.y1)) * tail;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - lean, y + tail);
        ctx.stroke();
        if (p === 1) burst(r);
        return p < 1;
      });

      const drag = Math.exp(-3 * dt);
      sparks = sparks.filter((s) => {
        s.t += dt;
        if (s.t >= s.life) return false;
        s.vx *= drag;
        s.vy = s.vy * drag + 110 * scale * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = (1 - s.t / s.life) ** 1.3;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - (s.t / s.life) * 0.4), 0, Math.PI * 2);
        ctx.fill();
        return true;
      });

      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!still) frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [colorKey, interval, particles]);

  return (
    <div
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "radial-gradient(ellipse at 50% 85%, #141027 0%, #0c0918 45%, #06040d 100%)",
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      />
      <div style={{ position: "relative", color: "#fff", textAlign: "center" }}>{children}</div>
    </div>
  );
}
