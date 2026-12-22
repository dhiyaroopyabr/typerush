"use client";

import type { PerformancePoint } from "@/types/progression";

interface PerformanceChartProps {
  points: PerformancePoint[];
}

export function PerformanceChart({ points }: PerformanceChartProps) {
  if (points.length < 2) {
    return (
      <div className="rounded-control border border-ink/5 bg-recessed p-4 text-center text-xs text-ink-muted">
        Complete at least 2 races to see your WPM &amp; accuracy trend.
      </div>
    );
  }

  const width = 620;
  const height = 180;
  const padX = 32;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxWpm = Math.max(40, ...points.map((p) => p.wpm));
  const stepX = innerW / (points.length - 1);

  const wpmPath = points
    .map((point, idx) => {
      const x = padX + idx * stepX;
      const y = padY + innerH - (point.wpm / maxWpm) * innerH;
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const accPath = points
    .map((point, idx) => {
      const x = padX + idx * stepX;
      const y = padY + innerH - (Math.max(0, Math.min(100, point.accuracy)) / 100) * innerH;
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="rounded-card border border-ink/10 bg-recessed p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-ink-muted">
          Recent performance trend
        </span>
        <div className="flex items-center gap-4 font-mono">
          <span className="inline-flex items-center gap-1.5 text-accent">
            <span className="h-2 w-2 rounded-full bg-accent" /> WPM (max {Math.round(maxWpm)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-success">
            <span className="h-2 w-2 rounded-full bg-success" /> Accuracy (%)
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full"
        role="img"
        aria-label="WPM and accuracy performance graph"
      >
        {[0, 0.5, 1].map((fraction) => {
          const y = padY + innerH * fraction;
          return (
            <line
              key={fraction}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(209,208,197,0.10)"
              strokeDasharray="4 4"
            />
          );
        })}

        <path d={accPath} fill="none" stroke="#4ade80" strokeWidth="2" strokeOpacity="0.85" />
        <path d={wpmPath} fill="none" stroke="#e2b714" strokeWidth="2.5" />

        {points.map((point, idx) => {
          const x = padX + idx * stepX;
          const y = padY + innerH - (point.wpm / maxWpm) * innerH;
          return (
            <circle key={point.index} cx={x} cy={y} r="3" fill="#e2b714">
              <title>{`Race ${point.index}: ${point.wpm} WPM · ${point.accuracy}%`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}
