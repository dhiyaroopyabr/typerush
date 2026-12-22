"use client";

import { motion } from "framer-motion";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/types/progression";
import { MODE_LABELS, MODE_OPTIONS, RACE_TYPE_LABELS, SERVER_URL } from "@/utils/constants";
import type { GameMode, RaceType } from "@/types/race";
import { TrophyIcon } from "@/components/common/Icons";
import { ThemedSelect } from "@/components/common/ThemedSelect";
import { SPRING_SNAPPY, TRANSITION_PANEL } from "@/utils/motion";
import { useEffect, useState } from "react";

interface LeaderboardPanelProps {
  onSelectPlayer: (name: string) => void;
}

const PERIOD_TABS: Array<{ value: LeaderboardPeriod; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "global", label: "Global" }
];

export function LeaderboardPanel({ onSelectPlayer }: LeaderboardPanelProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("global");
  const [mode, setMode] = useState<string>("all");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetch(
      `${SERVER_URL}/api/leaderboards?period=${encodeURIComponent(period)}&mode=${encodeURIComponent(mode)}&limit=25`
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Request failed"))))
      .then((payload) => {
        if (!active) return;
        setDbConfigured(payload?.databaseConfigured !== false);
        setEntries(Array.isArray(payload?.data) ? payload.data : []);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not reach the server to load leaderboards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, mode]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITION_PANEL}
      className="panel mx-auto max-w-4xl rounded-card p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 text-2xl font-bold text-ink-bright">
            <TrophyIcon width={20} height={20} className="text-accent" />
            Leaderboards
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Top verified finishes ranked by WPM and accuracy.
          </p>
        </div>

        <ThemedSelect
          ariaLabel="Filter leaderboard by language"
          className="w-auto min-w-[170px]"
          value={mode}
          onChange={setMode}
          options={[
            { value: "all", label: "All tracks" },
            ...MODE_OPTIONS
          ]}
        />
      </div>

      {/* Period tabs with shared Framer Motion layoutId indicator */}
      <div className="mt-5 inline-flex gap-1 rounded-control border border-ink/10 bg-recessed p-1">
        {PERIOD_TABS.map((tab) => {
          const isActive = period === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setPeriod(tab.value)}
              className={`relative rounded-[8px] px-4 py-1.5 text-sm font-semibold transition-colors ${
                isActive ? "text-accent-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="leaderboard-period-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-[8px] bg-accent"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-control border border-danger/35 bg-danger/10 p-3 text-sm text-[#f29aa3]"
        >
          {error}
        </p>
      )}

      {!loading && !error && !dbConfigured && (
        <div className="mt-5 rounded-control border border-accent/25 bg-accent/10 p-4 text-sm text-ink">
          PostgreSQL is not configured on the server yet. Set{" "}
          <code className="font-mono text-accent">DATABASE_URL</code> and run Prisma migrations to
          persist leaderboards.
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-center font-mono text-sm text-ink-muted">Loading rankings…</p>
      ) : entries.length === 0 ? (
        <p className="mt-6 text-center text-sm text-ink-muted">
          No finished races recorded for this window yet.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="py-3 pr-3">Rank</th>
                <th className="py-3 pr-3">Player</th>
                <th className="py-3 pr-3">Best WPM</th>
                <th className="py-3 pr-3">Accuracy</th>
                <th className="py-3 pr-3">Track</th>
                <th className="py-3 text-right">Wins / Races</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={`${entry.rank}-${entry.playerName}`}
                  className="border-b border-ink/5 last:border-0 hover:bg-ink/[0.03]"
                >
                  <td className="py-3 pr-3 font-mono font-bold text-ink-muted">
                    #{entry.rank}
                  </td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(entry.playerName)}
                      className="font-semibold text-ink-bright hover:text-accent hover:underline"
                    >
                      {entry.playerName}
                    </button>
                  </td>
                  <td className="py-3 pr-3 font-mono font-bold text-accent">{entry.bestWpm}</td>
                  <td className="py-3 pr-3 font-mono text-ink">{entry.accuracy}%</td>
                  <td className="py-3 pr-3 font-mono text-xs text-ink-muted">
                    {MODE_LABELS[entry.mode as GameMode] || entry.mode} ·{" "}
                    {RACE_TYPE_LABELS[entry.raceType as RaceType] || entry.raceType}
                  </td>
                  <td className="py-3 text-right font-mono text-ink-muted">
                    {entry.wins} / {entry.racesCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </motion.section>
  );
}
