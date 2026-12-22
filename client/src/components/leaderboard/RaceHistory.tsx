"use client";

import { motion } from "framer-motion";
import type { RaceHistoryItem } from "@/types/race";
import { ClockIcon } from "@/components/common/Icons";
import { TRANSITION_PANEL, VIEWPORT_ONCE } from "@/utils/motion";

interface RaceHistoryProps {
  history: RaceHistoryItem[];
}

export function RaceHistory({ history }: RaceHistoryProps) {
  if (history.length === 0) return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={TRANSITION_PANEL}
      className="panel mx-auto mt-8 max-w-5xl rounded-card p-5 sm:p-6"
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
        <ClockIcon width={14} height={14} className="text-accent" />
        Recent race history
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {history.slice(0, 6).map((race) => (
          <div
            key={race.id}
            className="rounded-control border border-ink/5 bg-recessed px-3.5 py-3"
          >
            <div className="flex justify-between font-mono text-[11px] text-ink-muted">
              <span className="text-accent">#{race.roomCode}</span>
              <span>{race.mode}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink">
              {race.participants
                .map((p) => `${p.playerName} · ${p.wpm} wpm`)
                .join("  |  ")}
            </p>
          </div>
        ))}
      </div>
    </motion.section>
  );
}
