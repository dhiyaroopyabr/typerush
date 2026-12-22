"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { PerformanceChart } from "./PerformanceChart";
import type { PlayerProfileData } from "@/types/progression";
import type { GameMode, RaceType } from "@/types/race";
import { MODE_LABELS, RACE_TYPE_LABELS, SERVER_URL } from "@/utils/constants";
import { formatTimeMs } from "@/utils/ghost";
import { CheckIcon, FlameIcon, LockIcon, UserIcon } from "@/components/common/Icons";
import { TRANSITION_PANEL } from "@/utils/motion";

interface PlayerProfilePanelProps {
  initialName: string;
}

export function PlayerProfilePanel({ initialName }: PlayerProfilePanelProps) {
  const [query, setQuery] = useState(initialName);
  const [profile, setProfile] = useState<PlayerProfileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [message, setMessage] = useState("");

  const loadProfile = useCallback(async (targetName: string) => {
    const trimmed = targetName.trim();
    if (trimmed.length < 2) {
      setMessage("Enter a player name (2–20 characters) to view stats.");
      setProfile(null);
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${SERVER_URL}/api/players/${encodeURIComponent(trimmed)}`);
      const payload = await response.json();
      setDbConfigured(payload?.databaseConfigured !== false);
      if (payload?.databaseConfigured === false) {
        setProfile(null);
        setMessage("PostgreSQL is not configured on the server yet.");
        return;
      }
      if (!response.ok || !payload?.data) {
        setProfile(null);
        setMessage(payload?.message || "No recorded races found for this player yet.");
        return;
      }
      setProfile(payload.data as PlayerProfileData);
    } catch {
      setProfile(null);
      setMessage("Could not load player profile from server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialName.trim().length >= 2) {
      setQuery(initialName);
      void loadProfile(initialName);
    }
  }, [initialName, loadProfile]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITION_PANEL}
      className="panel mx-auto max-w-4xl space-y-6 rounded-card p-6 sm:p-8"
    >
      <div>
        <h2 className="inline-flex items-center gap-2 text-2xl font-bold text-ink-bright">
          <UserIcon width={20} height={20} className="text-accent" />
          Player profile
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Personal bests, typing streaks, performance trends, and achievements.
        </p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void loadProfile(query);
        }}
      >
        <input
          aria-label="Player display name"
          className="field"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search player display name…"
          maxLength={20}
        />
        <button className="btn-primary shrink-0" type="submit" disabled={loading}>
          {loading ? "Loading…" : "View"}
        </button>
      </form>

      {!dbConfigured && (
        <div className="rounded-control border border-accent/25 bg-accent/10 p-4 text-sm text-ink">
          Server-side profiles, streaks and achievements require{" "}
          <code className="font-mono text-accent">DATABASE_URL</code> (PostgreSQL + Prisma).
        </div>
      )}

      {message && dbConfigured && (
        <p className="rounded-control border border-ink/5 bg-recessed p-4 text-center text-sm text-ink-muted">
          {message}
        </p>
      )}

      {profile && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink/10 pb-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Racer</p>
              <h3 className="text-3xl font-bold text-ink-bright">{profile.displayName}</h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-4 py-1.5 font-mono text-xs font-semibold text-accent">
              <FlameIcon width={14} height={14} />
              {profile.currentStreak} day streak (best {profile.longestStreak})
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-control border border-ink/5 bg-recessed p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">Races</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink-bright">
                {profile.totalRaces}
              </p>
            </div>
            <div className="rounded-control border border-ink/5 bg-recessed p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">Wins</p>
              <p className="mt-1 font-mono text-2xl font-bold text-accent">{profile.wins}</p>
            </div>
            <div className="rounded-control border border-ink/5 bg-recessed p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Best WPM
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-accent">{profile.bestWpm}</p>
            </div>
            <div className="rounded-control border border-ink/5 bg-recessed p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Avg WPM
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink-bright">
                {profile.avgWpm}
              </p>
            </div>
            <div className="rounded-control border border-ink/5 bg-recessed p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Avg Acc
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-success">
                {profile.avgAccuracy}%
              </p>
            </div>
          </div>

          <PerformanceChart points={profile.performanceSeries} />

          {profile.personalBests.length > 0 && (
            <div>
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Personal bests
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {profile.personalBests.map((pb) => (
                  <div
                    key={`${pb.mode}:${pb.raceType}`}
                    className="flex items-center justify-between rounded-control border border-ink/5 bg-recessed px-4 py-3 text-sm"
                  >
                    <span className="text-ink">
                      {MODE_LABELS[pb.mode as GameMode] || pb.mode} ·{" "}
                      {RACE_TYPE_LABELS[pb.raceType as RaceType] || pb.raceType}
                    </span>
                    <span className="font-mono font-semibold text-accent">
                      {pb.wpm} wpm · {pb.accuracy}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Achievements ({profile.achievements.filter((a) => a.unlocked).length}/
              {profile.achievements.length})
            </h4>
            <div className="grid gap-2 sm:grid-cols-3">
              {profile.achievements.map((badge) => (
                <div
                  key={badge.code}
                  className={`rounded-control border p-3.5 text-xs ${
                    badge.unlocked
                      ? "border-accent/30 bg-accent/10 text-ink-bright"
                      : "border-ink/5 bg-recessed/60 text-ink-muted"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    {badge.unlocked ? (
                      <CheckIcon width={13} height={13} className="shrink-0 text-accent" />
                    ) : (
                      <LockIcon width={13} height={13} className="shrink-0 text-ink-dim" />
                    )}
                    {badge.title}
                  </p>
                  <p className="mt-1 text-ink-muted">{badge.description}</p>
                </div>
              ))}
            </div>
          </div>

          {profile.recentRaces.length > 0 && (
            <div>
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Recent races
              </h4>
              <div className="space-y-2">
                {profile.recentRaces.slice(0, 10).map((race) => (
                  <div
                    key={race.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-ink/5 bg-recessed px-4 py-2.5 font-mono text-xs"
                  >
                    <span className="text-ink">
                      <span className="mr-2 text-accent">
                        {race.finishPosition ? `#${race.finishPosition}` : race.outcome.toUpperCase()}
                      </span>
                      {MODE_LABELS[race.mode as GameMode] || race.mode} (
                      {RACE_TYPE_LABELS[race.raceType as RaceType] || race.raceType})
                    </span>
                    <span className="text-ink-muted">
                      <strong className="text-ink-bright">{race.wpm} wpm</strong> · {race.accuracy}%
                      {race.finishTimeMs ? ` · ${formatTimeMs(race.finishTimeMs)}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
