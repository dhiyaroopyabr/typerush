"use client";

import { motion } from "framer-motion";
import { ThemedSelect } from "@/components/common/ThemedSelect";
import type { PassageOption, RaceType, RoomConfigUpdate, TrackSelection } from "@/types/race";
import type { Player } from "@/types/player";
import type { Room } from "@/types/room";
import {
  MODE_LABELS,
  MODE_OPTIONS,
  RACE_TYPE_LABELS,
  RACE_TYPE_OPTIONS,
  TIME_TRIAL_DURATIONS
} from "@/utils/constants";
import { TRANSITION_FAST, TRANSITION_PANEL } from "@/utils/motion";

interface RoomWaitingViewProps {
  room: Room;
  myPlayer: Player | null;
  passageOptions: PassageOption[];
  onReadyChange: (ready: boolean) => void | Promise<void>;
  onConfigure: (updates: RoomConfigUpdate) => void;
  onStartRace: () => void;
}

export function RoomWaitingView({
  room,
  myPlayer,
  passageOptions,
  onReadyChange,
  onConfigure,
  onStartRace
}: RoomWaitingViewProps) {
  const isHost = Boolean(myPlayer?.isHost);
  const currentRaceType = room.raceType || "classic";
  const trackSelection = room.modeSelection || room.mode;
  const raceHint = RACE_TYPE_OPTIONS.find((opt) => opt.value === currentRaceType)?.hint;
  const connectedPlayerCount = room.players.filter((player) => player.connected).length;
  const readyCount = room.players.filter((player) => player.connected && player.ready).length;
  const allPlayersReady =
    room.players.length >= 2 && room.players.every((player) => player.connected && player.ready);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITION_PANEL}
      className="mt-6 space-y-5"
    >
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
            Players in room
          </h3>
          <span className="font-mono text-xs text-ink-muted">
            {readyCount}/{room.playerCount} ready · {room.playerCount}/{room.maxPlayers} joined
          </span>
        </div>

        <div className="space-y-2">
          {room.players.map((player) => (
            <motion.div
              key={player.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={TRANSITION_FAST}
              className="flex items-center justify-between rounded-control border border-ink/5 bg-recessed px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-mono text-xs font-bold text-accent">
                  {player.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-bright">{player.name}</p>
                  <p className="text-xs text-ink-muted">
                    {!player.connected ? "Reconnecting…" : player.ready ? "Ready" : "Not ready"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {player.id === myPlayer?.id && player.connected && (
                  <button
                    type="button"
                    aria-pressed={player.ready}
                    className="btn-secondary text-xs"
                    onClick={() => onReadyChange(!player.ready)}
                  >
                    {player.ready ? "Not ready" : "Ready up"}
                  </button>
                )}
                {player.isHost && (
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-accent">
                    host
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="rounded-card border border-ink/10 bg-recessed/70 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Race configuration
          </h3>
          <span className="font-mono text-xs text-ink-muted">
            {room.isPrivate ? "private" : "public"}
          </span>
        </div>

        {isHost ? (
          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-muted">
                Race mode
                <ThemedSelect
                  ariaLabel="Race mode"
                  className="mt-1.5"
                  value={currentRaceType}
                  onChange={(value) =>
                    onConfigure({ raceType: value as RaceType, passageIndex: null })
                  }
                  options={RACE_TYPE_OPTIONS}
                />
              </label>

              <label className="block text-xs text-ink-muted">
                Language / track
                <ThemedSelect
                  ariaLabel="Language or track"
                  className="mt-1.5"
                  value={trackSelection === "random" ? "" : trackSelection}
                  placeholder="Choose a track"
                  clearable
                  onClear={() => onConfigure({ mode: "random", passageIndex: null })}
                  onChange={(value) =>
                    onConfigure({ mode: value as TrackSelection, passageIndex: null })
                  }
                  options={MODE_OPTIONS}
                />
              </label>

              <label className="block text-xs text-ink-muted">
                Passage
                <ThemedSelect
                  ariaLabel="Passage"
                  className="mt-1.5"
                  value={room.passageIndex === null ? "" : String(room.passageIndex)}
                  placeholder="Choose a passage"
                  clearable
                  onClear={() => onConfigure({ passageIndex: null })}
                  disabled={trackSelection === "random"}
                  onChange={(value) =>
                    onConfigure({ passageIndex: Number(value) })
                  }
                  options={trackSelection === "random"
                    ? []
                    : passageOptions.map((option) => ({
                      value: String(option.index),
                      label: `#${option.index + 1} (${option.length} chars) — ${option.preview}`
                    }))}
                />
                {trackSelection === "random" && (
                  <span className="mt-1 block text-[11px] text-ink-dim">
                    A track and passage are picked automatically at race start.
                  </span>
                )}
                {trackSelection !== "random" && room.passageIndex === null && (
                  <span className="mt-1 block text-[11px] text-ink-dim">
                    A passage is picked automatically if you leave this blank.
                  </span>
                )}
              </label>

              <label className="block text-xs text-ink-muted">
                Player limit
                <ThemedSelect
                  ariaLabel="Player limit"
                  className="mt-1.5"
                  value={String(room.maxPlayers)}
                  onChange={(value) => onConfigure({ maxPlayers: Number(value) })}
                  options={[2, 3, 4, 5, 6, 7, 8].map((limit) => ({
                    value: String(limit),
                    label: `Up to ${limit} players`,
                    disabled: limit < room.playerCount
                  }))}
                />
              </label>
            </div>

            {currentRaceType === "time_trial" && (
              <div className="text-xs text-ink-muted">
                Time Trial duration
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {TIME_TRIAL_DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onConfigure({ durationSeconds: sec })}
                      className={`rounded-control border px-3 py-1.5 font-mono text-xs font-semibold ${
                        room.durationSeconds === sec
                          ? "border-accent bg-accent/15 text-accent"
                          : "border-ink/10 bg-surface text-ink-muted hover:text-ink"
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-control border border-ink/5 bg-surface px-3.5 py-2.5 text-xs text-ink">
              <span>Private room (invite code only)</span>
              <input
                type="checkbox"
                checked={room.isPrivate}
                onChange={(e) => onConfigure({ isPrivate: e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-[#e2b714]"
              />
            </label>

            {raceHint && <p className="text-xs text-accent/90">{raceHint}</p>}

            <button
              className="btn-primary w-full"
              disabled={!allPlayersReady}
              onClick={onStartRace}
            >
              {connectedPlayerCount < 2
                ? "Waiting for 2 connected players"
                : allPlayersReady
                  ? "Start race"
                  : "Waiting for all players"}
            </button>
          </div>
        ) : (
          <div className="grid gap-2 text-xs text-ink-muted sm:grid-cols-2">
            <div className="rounded-control bg-surface px-3 py-2.5">
              Mode: <span className="font-semibold text-ink-bright">{RACE_TYPE_LABELS[currentRaceType]}</span>
            </div>
            <div className="rounded-control bg-surface px-3 py-2.5">
              Track: <span className="font-semibold text-ink-bright">{MODE_LABELS[trackSelection]}</span>
            </div>
            {currentRaceType === "time_trial" && (
              <div className="rounded-control bg-surface px-3 py-2.5">
                Duration: <span className="font-semibold text-ink-bright">{room.durationSeconds}s</span>
              </div>
            )}
            <div className="rounded-control bg-surface px-3 py-2.5">
              Passage:{" "}
              <span className="font-semibold text-ink-bright">
                {room.passageIndex === null ? "Random" : `#${room.passageIndex + 1}`}
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-ink-muted">
        Every connected player, including the host, must ready up before the host can start.
      </p>
    </motion.div>
  );
}
