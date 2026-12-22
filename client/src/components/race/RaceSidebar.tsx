"use client";

import { motion } from "framer-motion";
import type { Room } from "@/types/room";
import { CheckIcon, EyeIcon } from "@/components/common/Icons";
import { TRANSITION_PANEL } from "@/utils/motion";

interface RaceSidebarProps {
  room: Room;
  isSpectator: boolean;
  onSpectate: () => void;
}

const FEATURES = [
  "Live progress, WPM and accuracy",
  "Server-controlled countdown and finish",
  "Throttled typing snapshots",
  "Code tracks in 3 languages",
  "Opponent ghost cursors",
  "Reconnection grace period"
];

export function RaceSidebar({ room, isSpectator, onSpectate }: RaceSidebarProps) {
  return (
    <motion.aside
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITION_PANEL}
      className="space-y-4"
    >
      <section className="panel rounded-card p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Arena features
        </h3>
        <ul className="mt-4 space-y-2.5 text-sm text-ink">
          {FEATURES.map((label) => (
            <li key={label} className="flex items-start gap-2.5">
              <CheckIcon width={15} height={15} className="mt-0.5 shrink-0 text-accent" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </section>

      {room.status !== "waiting" && !isSpectator && (
        <section className="panel rounded-card p-5">
          <h3 className="text-sm font-semibold text-ink-bright">Want to watch?</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Switch to spectator mode without affecting the race standings.
          </p>
          <button
            className="btn-secondary mt-4 flex w-full items-center justify-center gap-2 text-xs"
            onClick={onSpectate}
          >
            <EyeIcon width={14} height={14} />
            Join spectator mode
          </button>
        </section>
      )}

      <section className="panel rounded-card p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          How scoring works
        </h3>
        <p className="mt-2.5 text-xs leading-6 text-ink-muted">
          WPM equals correctly typed characters divided by five and elapsed minutes.
          Accuracy equals correct characters divided by attempted characters. The server
          computes and broadcasts official metrics.
        </p>
      </section>
    </motion.aside>
  );
}
