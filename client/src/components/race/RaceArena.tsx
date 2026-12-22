"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Player, ProgressUpdate } from "@/types/player";
import type { Result } from "@/types/race";
import type { Room } from "@/types/room";
import FireworkBurst from "@/components/common/FireworkBurst";
import { GHOST_COLORS, MODE_LABELS, RACE_TYPE_LABELS } from "@/utils/constants";
import { formatTimeMs } from "@/utils/ghost";
import { getCommittedWordCount, getTypingWords } from "@/utils/typingWords";
import {
  ClockIcon,
  EyeIcon,
  GlobeIcon,
  RefreshIcon,
  TrophyIcon
} from "@/components/common/Icons";
import { SPRING_SNAPPY, TRANSITION_FAST, TRANSITION_PANEL } from "@/utils/motion";

interface RaceArenaProps {
  room: Room;
  myPlayer: Player | null;
  typedText: string;
  typingActive: boolean;
  isSpectator: boolean;
  countdown: number | null;
  finishCountdown: number | null;
  timeTrialLeft: number | null;
  elapsedMs: number;
  notice: string;
  results: Result[] | null;
  progressUpdates: Record<string, ProgressUpdate>;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onTyping: (value: string) => void;
  onTypingKeyDown: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => void;
}

export function RaceArena({
  room,
  myPlayer,
  typedText,
  typingActive,
  isSpectator,
  countdown,
  finishCountdown,
  timeTrialLeft,
  elapsedMs,
  notice,
  results,
  progressUpdates,
  inputRef,
  onTyping,
  onTypingKeyDown
}: RaceArenaProps) {
  const [inputFocused, setInputFocused] = useState(true);
  const [resultsOpen, setResultsOpen] = useState(false);
  const passage = room.passage || "";
  const raceType = room.raceType || "classic";
  const isCodeMode = room.mode !== "english";
  const passageWords = Array.from(passage.matchAll(/\S+/g), (match) => ({
    text: match[0],
    start: match.index ?? 0
  }));
  const enteredWords = getTypingWords(typedText);
  const committedWordCount = getCommittedWordCount(typedText);
  const trailingWhitespace = /\s$/.test(typedText);
  const currentWordIndex = trailingWhitespace
    ? enteredWords.length
    : Math.max(0, enteredWords.length - 1);
  const currentWord = trailingWhitespace ? "" : enteredWords.at(-1) || "";
  const currentTarget = passageWords[currentWordIndex];
  const typingCursorIndex = currentTarget
    ? currentTarget.start + Math.min(currentWord.length, currentTarget.text.length)
    : passage.length;
  const typedCharacters = new Map<number, string>();
  const extraTypedAt = new Map<number, string>();
  passageWords.forEach((word, wordIndex) => {
    const entered = enteredWords[wordIndex] || "";
    for (let charIndex = 0; charIndex < Math.min(entered.length, word.text.length); charIndex += 1) {
      typedCharacters.set(word.start + charIndex, entered[charIndex]);
    }
    if (entered.length > word.text.length) {
      extraTypedAt.set(word.start + word.text.length - 1, entered.slice(word.text.length));
    }
    const separatorIndex = word.start + word.text.length;
    if (
      wordIndex < committedWordCount &&
      wordIndex < passageWords.length - 1 &&
      /\s/.test(passage[separatorIndex] || "")
    ) {
      typedCharacters.set(separatorIndex, " ");
    }
  });
  const winner = results?.find((result) => result.position === 1) ?? null;
  const winnerPlayer = winner
    ? room.players.find((player) => player.id === winner.playerId) ?? null
    : null;
  const runnersUp = results?.filter((result) => result.playerId !== winner?.playerId) ?? [];
  const isWinner = results?.some(
    (result) => result.playerId === myPlayer?.id && result.position === 1
  ) ?? false;

  useEffect(() => {
    setResultsOpen(Boolean(results));
  }, [results]);

  useEffect(() => {
    if (!resultsOpen) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setResultsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [resultsOpen]);

  // Map opponent typed lengths to colored inline cursor markers inside the passage.
  // Use stable room.players index for color and fall back to server snapshot typedLength
  // so spectators/reconnecting players immediately see ghost positions.
  const opponentCursors = new Map<
    number,
    Array<{ name: string; color: string; connected: boolean }>
  >();
  const opponentLegend: Array<{ id: string; name: string; color: string }> = [];
  room.players.forEach((player, roomIndex) => {
    if (player.id === myPlayer?.id) return;
    const color = GHOST_COLORS[roomIndex % GHOST_COLORS.length];
    opponentLegend.push({ id: player.id, name: player.name, color });
    const live = progressUpdates[player.id];
    const isDone = Boolean(live?.finished ?? player.finished);
    const pos = live?.typedLength ?? player.typedLength ?? 0;
    if (pos <= 0 || passage.length === 0 || isDone) return;
    const clampedPos = Math.min(passage.length - 1, pos);
    const existing = opponentCursors.get(clampedPos) ?? [];
    existing.push({ name: player.name, color, connected: player.connected });
    opponentCursors.set(clampedPos, existing);
  });

  const focusTypingInput = () => {
    inputRef.current?.focus();
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITION_PANEL}
      className="mt-6 space-y-6"
    >
      {/* Minimal status & mode strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
            {room.status === "finished" ? "Final standings" : "Live race"}
          </h3>
          {room.status !== "finished" && (
            <span className="rounded-full border border-danger/35 bg-danger/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#f29aa3]">
              {raceType === "accuracy" ? "95%+ accuracy required" : "85%+ accuracy to qualify"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-ink/10 bg-recessed px-3 py-1 font-mono text-xs text-ink-muted">
            {RACE_TYPE_LABELS[raceType]}
          </span>
          {raceType === "time_trial" && timeTrialLeft !== null && room.status === "racing" && (
            <motion.span
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 font-mono text-xs font-bold text-accent"
            >
              <ClockIcon width={13} height={13} />
              {timeTrialLeft}s
            </motion.span>
          )}
          {results && !resultsOpen && (
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => setResultsOpen(true)}
            >
              View leaderboard
            </button>
          )}
        </div>
      </div>

      {/* Countdown overlay */}
      <AnimatePresence mode="wait">
        {countdown !== null && room.status === "countdown" && (
          <motion.div
            key="race-countdown"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={SPRING_SNAPPY}
            className="py-4 text-center"
          >
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">
              Race starts in
            </p>
            <motion.p
              key={countdown}
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={SPRING_SNAPPY}
              className="mt-1 font-mono text-6xl font-bold text-accent sm:text-7xl"
            >
              {countdown}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Finish window alert */}
      <AnimatePresence>
        {room.status === "finish_window" && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={TRANSITION_FAST}
            className="rounded-control border border-accent/35 bg-accent/10 px-4 py-3 text-center"
          >
            <p className="text-sm font-semibold text-accent">
              {notice || "The first player has finished!"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-ink">
              Ending in {finishCountdown ?? 60}s
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Borderless Monkeytype-style typing canvas matching reference screenshot */}
      {passage && (
        <div
          onClick={typingActive ? focusTypingInput : undefined}
          className={`relative rounded-card bg-canvas px-4 py-8 sm:px-8 sm:py-11 ${
            typingActive ? "cursor-text" : ""
          }`}
        >
          {/* Centered subtle globe + lowercase language indicator */}
          <div className="mb-6 flex items-center justify-center gap-2 font-mono text-[13px] tracking-wide text-ink-dim">
            <GlobeIcon width={14} height={14} className="opacity-80" />
            <span>{MODE_LABELS[room.mode].toLowerCase()}</span>
          </div>

          {/* Transparent accessible typing input overlaid seamlessly on the passage */}
          {typingActive && (
            <textarea
              ref={inputRef}
              aria-label="Race typing input"
              autoFocus
              value={typedText}
              onChange={(e) => onTyping(e.target.value)}
              onKeyDown={onTypingKeyDown}
              onPaste={(e) => e.preventDefault()}
              onFocus={(e) => {
                setInputFocused(true);
                e.currentTarget.setSelectionRange(typedText.length, typedText.length);
              }}
              onClick={(e) => e.currentTarget.setSelectionRange(typedText.length, typedText.length)}
              onBlur={() => setInputFocused(false)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="absolute inset-0 z-10 h-full w-full resize-none bg-transparent opacity-0 caret-transparent focus:outline-none"
            />
          )}

          {/* Passage text */}
          <div
            className={`relative mx-auto ${
              isCodeMode ? "max-w-full overflow-x-auto" : "max-w-[760px]"
            } ${typingActive && !inputFocused ? "opacity-60 transition-opacity duration-200" : "transition-opacity duration-200"}`}
          >
            <pre
              className={`pt-3 font-mono font-normal select-none whitespace-pre-wrap break-words ${
                isCodeMode
                  ? "text-base leading-[1.72] tracking-[0.005em] sm:text-[1.1rem]"
                  : "text-[1.3rem] leading-[1.75] tracking-[0.012em] sm:text-[1.68rem]"
              }`}
            >
              <code>
                {Array.from(passage).map((char, index) => {
                  const typed = typedCharacters.get(index);
                  const isCurrent = index === typingCursorIndex && typingActive;
                  const cls =
                    typed === undefined
                      ? isCurrent
                        ? inputFocused
                          ? "char-untyped char-current"
                          : "char-untyped char-current-solid"
                        : "char-untyped"
                      : typed === char || (/\s/.test(typed) && /\s/.test(char))
                        ? "char-correct"
                        : "char-wrong";
                  const markers = opponentCursors.get(index);
                  return (
                    <span key={index} className={`relative ${cls}`}>
                      {markers &&
                        markers.map((marker, mIdx) => (
                          <span
                            key={`${marker.name}-${mIdx}`}
                            aria-hidden="true"
                            className={`pointer-events-none absolute -top-[0.04em] -bottom-[0.04em] w-[2px] rounded-full transition-opacity duration-150 ${
                              marker.connected ? "opacity-95" : "opacity-40"
                            }`}
                            style={{ background: marker.color, left: `${mIdx * 3 - 1}px` }}
                          >
                            <span
                              className="absolute left-0 whitespace-nowrap rounded px-1 py-[1px] font-mono text-[9px] font-semibold leading-none text-[#1f2022]"
                              style={{
                                background: marker.color,
                                top: `calc(-1.1em - ${mIdx * 13}px)`
                              }}
                            >
                              {marker.name}
                            </span>
                          </span>
                        ))}
                      {char}
                      {extraTypedAt.has(index) && (
                        <span className="char-wrong">{extraTypedAt.get(index)}</span>
                      )}
                    </span>
                  );
                })}
              </code>
            </pre>

            {/* Unfocused click-to-resume hint */}
            {typingActive && !inputFocused && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-recessed/95 px-4 py-2 font-mono text-xs text-ink shadow-md">
                  Click here or focus to continue typing
                </span>
              </div>
            )}
          </div>

          {/* Centered subtle refresh/refocus icon below passage matching screenshot */}
          <div className="relative z-20 mt-8 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (typingActive) focusTypingInput();
              }}
              aria-label={typingActive ? "Focus typing input" : "Race passage"}
              title={typingActive ? "Focus typing input" : "Synchronized race passage"}
              className="grid h-9 w-9 place-items-center rounded-full text-ink-dim hover:bg-ink/5 hover:text-ink"
            >
              <RefreshIcon width={16} height={16} />
            </button>

            {opponentLegend.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] text-ink-muted">
                {opponentLegend.map((item) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: item.color }}
                    />
                    {item.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          {typingActive && (
            <p className="mt-4 text-center font-mono text-[11px] text-ink-dim">
              Press Space to lock each word. Previous words can&apos;t be edited.
            </p>
          )}
        </div>
      )}

      {isSpectator && (
        <p className="flex items-center justify-center gap-2 rounded-control border border-ink/10 bg-recessed px-4 py-3 text-center text-sm text-ink-muted">
          <EyeIcon width={15} height={15} className="text-accent" />
          Spectator mode — watching this race live.
        </p>
      )}

      {/* GPU-accelerated racer progress bars (transform: scaleX) */}
      <div className="space-y-2.5">
        {room.players.map((player) => {
          const live = progressUpdates[player.id];
          const pct = Math.max(0, Math.min(100, live?.progress ?? player.progress));
          const acc = live?.accuracy ?? player.accuracy;
          const wpm = live?.wpm ?? player.wpm;
          const rawWpm = live?.rawWpm ?? player.rawWpm;
          const belowAccGoal = acc < (raceType === "accuracy" ? 95 : 85);
          const isMe = player.id === myPlayer?.id;
          return (
            <div
              key={player.id}
              className={`rounded-control border px-4 py-3 ${
                isMe
                  ? "border-accent/25 bg-recessed"
                  : "border-ink/5 bg-recessed/70"
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-ink-bright">
                  {player.name}
                  {player.isHost ? (
                    <span className="ml-1.5 font-mono text-[10px] uppercase tracking-wider text-accent">
                      host
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-xs text-ink-muted">
                  <strong className="text-ink-bright">{wpm}</strong> net wpm
                  {rawWpm !== undefined && rawWpm !== wpm ? ` (gross ${rawWpm})` : ""} ·{" "}
                  <span className={belowAccGoal ? "text-danger" : "text-ink"}>{acc}%</span>
                </span>
              </div>

              <div className="relative h-1.5 rounded-full bg-ink/10">
                <motion.div
                  initial={false}
                  animate={{ scaleX: pct / 100 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className={`h-full w-full origin-left rounded-full ${
                    isMe ? "bg-accent" : "bg-ink-muted"
                  }`}
                />
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{
                    left: `clamp(0px, calc(${pct}% - 0.75rem), calc(100% - 1.5rem))`
                  }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  style={{ top: "calc(50% - 5px)" }}
                  className="absolute z-10 -translate-y-1/2"
                >
                  <span
                    className="grid h-6 w-6 place-items-center text-2xl leading-none"
                    style={{ transform: "scaleX(-1)" }}
                  >
                    🚗
                  </span>
                </motion.span>
              </div>

              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-muted">
                <span>
                  {player.connected
                    ? player.finished || live?.finished
                      ? player.outcome === "failed_accuracy"
                        ? "below 95% accuracy"
                        : "finished"
                      : "racing"
                    : "reconnecting…"}
                </span>
                <span>{pct}%</span>
              </div>
            </div>
          );
        })}

      </div>

    </motion.div>
    <AnimatePresence>
      {resultsOpen && results && (
        <motion.div
          key="race-results-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setResultsOpen(false)}
        >
          {(isWinner || isSpectator) && (
            <FireworkBurst
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 0,
                minHeight: "100vh",
                background: "transparent",
                pointerEvents: "none"
              }}
            />
          )}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="race-results-title"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={TRANSITION_PANEL}
            className="relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-card border-2 border-ink/10 bg-surface shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-ink/10 bg-canvas px-4 py-4 sm:px-8 sm:py-6">
              <div>
                <h3
                  id="race-results-title"
                  className="font-sans text-3xl font-bold uppercase leading-none tracking-tight text-ink-bright sm:text-5xl"
                >
                  Leader<span className="text-accent">board</span>
                </h3>
                <p className="mt-2 text-sm text-ink-muted">
                  Final standings for this race, including speed, accuracy, time, and score.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close leaderboard"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-ink/10 bg-surface text-lg text-ink-muted transition-colors hover:bg-canvas hover:text-ink-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => setResultsOpen(false)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>

            <div className="space-y-6 bg-surface p-4 sm:p-6">
              {winner && (
                <section aria-label="Race winner">
                  <article className="flex flex-col justify-between gap-5 rounded-control border-2 border-accent bg-accent/10 p-4 sm:flex-row sm:items-center sm:p-6">
                    <div className="flex items-center gap-4">
                      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-control bg-accent text-accent-ink">
                        <TrophyIcon width={26} height={26} />
                      </div>
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider text-accent">
                            #{String(winner.position).padStart(2, "0")} Winner
                          </span>
                          {winnerPlayer?.isHost && (
                            <span className="rounded border border-accent/40 bg-canvas px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                              Host
                            </span>
                          )}
                        </div>
                        <h4 className="text-xl font-bold text-ink-bright">{winner.name}</h4>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                          Net WPM
                        </p>
                        <p className="mt-1 whitespace-nowrap font-mono text-lg font-bold text-accent">
                          {winner.wpm}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                          Accuracy
                        </p>
                        <p className="mt-1 font-mono text-base font-semibold text-success">
                          {winner.accuracy}%
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                          Time
                        </p>
                        <p className="mt-1 whitespace-nowrap font-mono text-base font-semibold text-ink-bright">
                          {formatTimeMs(winner.finishTimeMs)}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                          Score
                        </p>
                        <p className="mt-1 font-mono text-base font-semibold text-ink-bright">
                          {winner.rankScore ?? "—"}
                        </p>
                      </div>
                    </div>
                  </article>
                </section>
              )}

              {runnersUp.length > 0 && (
                <div className="w-full overflow-x-auto rounded-control border border-ink/10 bg-recessed">
                  <table className="w-full min-w-[640px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-ink/10 bg-canvas">
                        {["Rank", "Racer", "Net WPM", "Accuracy", "Time", "Score"].map(
                          (heading, index) => (
                            <th
                              key={heading}
                              scope="col"
                              className={`px-3 py-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted sm:px-4 ${
                                index > 1 ? "text-right" : ""
                              }`}
                            >
                              {heading}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink/10">
                      {runnersUp.map((result) => (
                        <tr
                          key={result.playerId}
                          className="transition-colors hover:bg-surface"
                        >
                          <td className="px-3 py-3 sm:px-4">
                            <span className="inline-flex rounded border border-ink/10 bg-surface px-2 py-1 font-mono text-xs font-semibold tabular-nums text-ink-bright">
                              {result.position
                                ? `#${String(result.position).padStart(2, "0")}`
                                : result.outcome === "failed_accuracy"
                                  ? "ACC"
                                  : "DNF"}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-medium text-ink-bright sm:px-4">
                            {result.name}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-sm tabular-nums text-ink-bright sm:px-4">
                            {result.wpm}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono text-sm tabular-nums sm:px-4 ${
                              result.accuracy >= (raceType === "accuracy" ? 95 : 85)
                                ? "text-success"
                                : "text-ink-muted"
                            }`}
                          >
                            {result.accuracy}%
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-sm tabular-nums text-ink-muted sm:px-4">
                            {formatTimeMs(result.finishTimeMs)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-sm tabular-nums text-ink-bright sm:px-4">
                            {result.rankScore ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
