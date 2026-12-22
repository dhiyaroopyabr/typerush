"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { PublicRoomSummary } from "@/types/race";
import { MODE_LABELS, RACE_TYPE_LABELS } from "@/utils/constants";
import { EyeIcon, GlobeIcon, KeyboardIcon } from "@/components/common/Icons";
import { TRANSITION_FAST, TRANSITION_PANEL } from "@/utils/motion";

interface LobbyPanelProps {
  connected: boolean;
  busy: boolean;
  name: string;
  code: string;
  error: string;
  notice: string;
  publicRooms: PublicRoomSummary[];
  onNameChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onCreate: () => void;
  onJoin: (targetCode?: string) => void;
  onSpectate: () => void;
}

export function LobbyPanel({
  connected,
  busy,
  name,
  code,
  error,
  notice,
  publicRooms,
  onNameChange,
  onCodeChange,
  onCreate,
  onJoin,
  onSpectate
}: LobbyPanelProps) {
  return (
    <div className="play-page">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={TRANSITION_PANEL}
        className="landing-entry panel rounded-card p-6 sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] text-accent">
              <KeyboardIcon width={14} height={14} />
              arena lobby
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-bright">
              Enter the race
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Create a room, join with a 6-character code, or pick a public lobby.
            </p>
          </div>
          <Link className="btn-secondary shrink-0 text-sm" href="/">
            Back
          </Link>
        </div>

        <label
          htmlFor="display-name-input"
          className="block text-xs font-semibold uppercase tracking-wider text-ink-muted"
        >
          Display name
        </label>
        <input
          id="display-name-input"
          className="field mt-2"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={20}
          placeholder="e.g. Dhiya"
        />

        <button
          className="btn-primary mt-4 w-full"
          disabled={!connected || busy}
          onClick={onCreate}
        >
          {busy ? "Please wait…" : "Create a room"}
        </button>

        <div className="my-6 flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-ink-dim">
          <span className="h-px flex-1 bg-ink/10" />
          or join existing
          <span className="h-px flex-1 bg-ink/10" />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            aria-label="Room code"
            className="field font-mono uppercase tracking-[0.22em]"
            value={code}
            onChange={(event) => onCodeChange(event.target.value.toUpperCase().slice(0, 6))}
            placeholder="6-CHAR CODE"
            maxLength={6}
          />
          <button
            className="btn-green shrink-0 sm:min-w-[110px]"
            disabled={!connected || busy}
            onClick={() => onJoin()}
          >
            Join
          </button>
        </div>

        <button
          className="btn-secondary mt-3 flex w-full items-center justify-center gap-2 text-sm"
          disabled={!connected || busy}
          onClick={onSpectate}
        >
          <EyeIcon width={15} height={15} />
          Watch a race as spectator
        </button>

        <AnimatePresence mode="wait">
          {error && (
            <motion.p
              key="lobby-error"
              role="alert"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={TRANSITION_FAST}
              className="mt-4 rounded-control border border-danger/35 bg-danger/10 p-3 text-sm text-[#f29aa3]"
            >
              {error}
            </motion.p>
          )}
          {notice && !error && (
            <motion.p
              key="lobby-notice"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={TRANSITION_FAST}
              className="mt-3 text-sm text-accent"
            >
              {notice}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.section>

      <AnimatePresence>
        {publicRooms.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={TRANSITION_PANEL}
            className="panel mt-6 rounded-card p-5 sm:p-6"
          >
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <GlobeIcon width={14} height={14} className="text-accent" />
              Public waiting rooms
            </div>
            <div className="space-y-2">
              {publicRooms.map((item) => (
                <div
                  key={item.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-ink/5 bg-recessed px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-mono font-bold tracking-wider text-accent">
                      {item.code}
                    </span>
                    <span className="ml-2 text-ink">by {item.hostName}</span>
                    <p className="mt-0.5 font-mono text-xs text-ink-muted">
                      {RACE_TYPE_LABELS[item.raceType] || item.raceType} ·{" "}
                      {MODE_LABELS[item.mode] || item.mode}
                      {item.raceType === "time_trial" ? ` · ${item.durationSeconds}s` : ""} ·{" "}
                      {item.playerCount}/{item.maxPlayers}
                    </p>
                  </div>
                  <button
                    className="btn-secondary text-xs"
                    disabled={!connected || busy}
                    onClick={() => {
                      onCodeChange(item.code);
                      onJoin(item.code);
                    }}
                  >
                    Join room
                  </button>
                </div>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
