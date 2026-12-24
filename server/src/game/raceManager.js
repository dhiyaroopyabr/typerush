// Server-authoritative race lifecycle, modes, deadlines, typing validation and finalization.
import { config } from "../config/env.js";
import { getRoomSnapshot } from "../rooms/roomManager.js";
import { ACCURACY_MIN_THRESHOLD, choosePassage, chooseRandomMode } from "./passages.js";
import {
  calculateMetrics,
  hasCompletedPassage,
  isCorrectKeystroke,
  RANKED_ACCURACY_THRESHOLD
} from "./metrics.js";

const raceGenerations = new WeakMap();
const MAX_TYPING_EVENTS_PER_SNAPSHOT = 128;
const PROGRESS_BROADCAST_INTERVAL_MS = 40;

function emitProgressUpdate(io, room, player) {
  io.to(room.code).emit("race:progress", {
    playerId: player.id,
    name: player.name,
    typedLength: Math.round((player.progress / 100) * room.passage.length),
    progress: player.progress,
    wpm: player.wpm,
    rawWpm: player.rawWpm,
    accuracy: player.accuracy,
    finished: player.outcome === "finished" || player.outcome === "failed_accuracy"
  });
}

function publishProgressUpdate(io, room, player, immediate = false) {
  const elapsed = Date.now() - (player.lastTypingAt || 0);
  if (immediate || elapsed >= PROGRESS_BROADCAST_INTERVAL_MS) {
    clearTimeout(player.progressBroadcastTimer);
    player.progressBroadcastTimer = null;
    player.lastTypingAt = Date.now();
    emitProgressUpdate(io, room, player);
    return;
  }
  if (player.progressBroadcastTimer) return;

  player.progressBroadcastTimer = setTimeout(() => {
    player.progressBroadcastTimer = null;
    if (room.status === "finished") return;
    player.lastTypingAt = Date.now();
    emitProgressUpdate(io, room, player);
  }, PROGRESS_BROADCAST_INTERVAL_MS - elapsed);
}

export function publishRoom(io, room) {
  if (room) io.to(room.code).emit("room:updated", getRoomSnapshot(room));
}

export function rankResults(players, startedAt, raceType = "classic") {
  let finishPosition = 0;
  const isFinishedOutcome = (outcome) => outcome === "finished";
  const isTimeTrial = raceType === "time_trial";
  const isAccuracy = raceType === "accuracy";
  const accuracyOf = (player) => player.accuracyExact ?? player.accuracy;
  const qualifies = (player) => {
    if (accuracyOf(player) < RANKED_ACCURACY_THRESHOLD || player.outcome === "abandoned") {
      return false;
    }
    if (isTimeTrial) return isFinishedOutcome(player.outcome) && player.progress > 0;
    if (!isFinishedOutcome(player.outcome)) return false;
    return !isAccuracy || accuracyOf(player) >= ACCURACY_MIN_THRESHOLD;
  };
  const compareNetWpm = (a, b) =>
    (b.wpm - a.wpm) ||
    ((b.netWpmExact ?? b.wpm) - (a.netWpmExact ?? a.wpm)) ||
    (accuracyOf(b) - accuracyOf(a));

  return [...players]
    .sort((a, b) => {
      const aQualifies = qualifies(a);
      const bQualifies = qualifies(b);
      if (aQualifies !== bQualifies) return aQualifies ? -1 : 1;
      if (isTimeTrial) {
        return compareNetWpm(a, b) || (b.progress - a.progress);
      }
      if (isAccuracy) {
        if (a.wpm === b.wpm) {
          return ((b.netWpmExact ?? b.wpm) - (a.netWpmExact ?? a.wpm)) ||
            (accuracyOf(b) - accuracyOf(a)) ||
            ((a.finishAt || Infinity) - (b.finishAt || Infinity));
        }
        return (accuracyOf(b) - accuracyOf(a)) ||
          compareNetWpm(a, b) ||
          ((a.finishAt || Infinity) - (b.finishAt || Infinity));
      }
      if (a.finishAt && b.finishAt) {
        return compareNetWpm(a, b) || (a.finishAt - b.finishAt);
      }
      if (a.finishAt) return -1;
      if (b.finishAt) return 1;
      return compareNetWpm(a, b) || (a.joinedAt - b.joinedAt);
    })
    .map((player) => {
      const isQualified = qualifies(player);
      const failedAccuracyGate =
        player.outcome === "finished" && accuracyOf(player) < (
          isAccuracy ? Math.max(RANKED_ACCURACY_THRESHOLD, ACCURACY_MIN_THRESHOLD) : RANKED_ACCURACY_THRESHOLD
        );
      const outcome = player.outcome === "abandoned" ? "dnf" : player.outcome;
      return {
        playerId: player.id,
        name: player.name,
        position: isQualified ? ++finishPosition : null,
        rankScore: Number((player.wpm + player.accuracy * 0.1).toFixed(1)),
        wpm: player.wpm,
        rawWpm: player.rawWpm ?? player.wpm,
        accuracy: player.accuracy,
        progress: player.progress,
        finishTimeMs: player.finishAt && startedAt ? player.finishAt - startedAt : null,
        outcome: failedAccuracyGate ? "failed_accuracy" : outcome
      };
    });
}

export async function finalizeRace(io, room) {
  if (!room || room.status === "finished") return;
  const active = [...room.players.values()];
  for (const player of active) {
    clearTimeout(player.progressBroadcastTimer);
    player.progressBroadcastTimer = null;
    if (player.outcome === "racing") {
      player.outcome = room.raceType === "time_trial" && player.progress > 0 ? "finished" : "dnf";
    }
  }
  room.status = "finished";
  room.finishedAt = Date.now();
  clearTimeout(room.countdownTimer);
  clearTimeout(room.maxDurationTimer);
  clearTimeout(room.finishWindowTimer);

  const results = rankResults(active, room.startedAt, room.raceType);
  room.results = results;
  io.to(room.code).emit("race:finished", { room: getRoomSnapshot(room), results });

}

export function maybeFinalizeAllFinished(io, room) {
  if ([...room.players.values()].every((p) => ["finished", "abandoned", "dnf", "failed_accuracy"].includes(p.outcome))) {
    void finalizeRace(io, room);
  }
}

export function enforceDeadline(io, room) {
  if (room.status === "finished") return true;
  const now = Date.now();
  if (room.raceDeadlineAt && now >= room.raceDeadlineAt) {
    void finalizeRace(io, room);
    return true;
  }
  if (room.status === "finish_window" && room.finishWindowEndsAt && now >= room.finishWindowEndsAt) {
    void finalizeRace(io, room);
    return true;
  }
  return false;
}

export function startRaceCountdown(io, room, options = {}) {
  const modeSelection = options.mode || room.modeSelection || room.mode || "english";
  const mode = modeSelection === "random" ? chooseRandomMode() : modeSelection;
  const raceType = options.raceType || room.raceType || "classic";
  const durationSeconds = options.durationSeconds || room.durationSeconds || 60;
  const passageIndex = options.passageIndex !== undefined ? options.passageIndex : room.passageIndex;

  room.mode = mode;
  room.modeSelection = modeSelection;
  room.raceType = raceType;
  room.durationSeconds = durationSeconds;
  room.passageIndex = passageIndex ?? null;
  room.passage = choosePassage(mode, raceType, room.passageIndex);
  room.status = "countdown";
  room.startAt = Date.now() + config.raceCountdownMs;
  room.firstFinishAt = null;
  room.finishWindowEndsAt = null;
  room.raceDeadlineAt = null;
  room.results = null;

  io.to(room.code).emit("race:countdown", {
    startAt: room.startAt,
    countdownMs: config.raceCountdownMs,
    passage: room.passage,
    mode,
    raceType,
    durationSeconds
  });

  room.countdownTimer = setTimeout(() => {
    if (room.status !== "countdown") return;
    room.status = "racing";
    room.startedAt = room.startAt;
    const generation = (raceGenerations.get(room) || 0) + 1;
    raceGenerations.set(room, generation);

    if (room.raceType === "time_trial") {
      room.raceDeadlineAt = room.startedAt + room.durationSeconds * 1000;
      room.maxDurationTimer = setTimeout(() => {
        if (raceGenerations.get(room) === generation) enforceDeadline(io, room);
      }, Math.max(0, room.raceDeadlineAt - Date.now()));
    } else {
      room.raceDeadlineAt = null;
    }

    for (const p of room.players.values()) {
      clearTimeout(p.progressBroadcastTimer);
      p.progressBroadcastTimer = null;
      p.typedText = "";
      p.progress = 0;
      p.wpm = 0;
      p.netWpmExact = 0;
      p.rawWpm = 0;
      p.accuracy = 100;
      p.accuracyExact = 100;
      p.totalKeystrokes = 0;
      p.correctKeystrokes = 0;
      p.finishAt = null;
      p.lastTypingAt = 0;
      if (p.connected) p.outcome = "racing";
    }

    io.to(room.code).emit("race:started", {
      startedAt: room.startedAt,
      raceDeadlineAt: room.raceDeadlineAt,
      passage: room.passage,
      mode: room.mode,
      raceType: room.raceType,
      durationSeconds: room.durationSeconds
    });
    publishRoom(io, room);
  }, config.raceCountdownMs);

  publishRoom(io, room);
  return room.startAt;
}

export function processTypingSnapshot(io, room, player, typedText, keystrokeEvents = []) {
  if (!room || !player || !["racing", "finish_window"].includes(room.status) || player.outcome !== "racing") {
    return null;
  }
  if (enforceDeadline(io, room)) return null;
  const maxTypedTextLength = Math.max(room.passage.length * 2, room.passage.length + 32);
  if (
    typeof typedText !== "string" ||
    typedText.length > maxTypedTextLength ||
    !Array.isArray(keystrokeEvents) ||
    keystrokeEvents.length > MAX_TYPING_EVENTS_PER_SNAPSHOT
  ) {
    return null;
  }

  let nextText = player.typedText;
  let totalKeystrokes = player.totalKeystrokes || 0;
  let correctKeystrokes = player.correctKeystrokes || 0;
  for (const event of keystrokeEvents) {
    if (event?.type === "backspace") {
      if (/\s$/.test(nextText)) return null;
      if (nextText.length > 0) nextText = nextText.slice(0, -1);
      continue;
    }
    if (
      event?.type !== "insert" ||
      typeof event.value !== "string" ||
      event.value.length !== 1 ||
      (hasCompletedPassage(nextText, room.passage) && !/\s/.test(event.value)) ||
      nextText.length >= maxTypedTextLength
    ) {
      return null;
    }
    totalKeystrokes += 1;
    if (isCorrectKeystroke(nextText, event.value, room.passage)) correctKeystrokes += 1;
    nextText += event.value;
  }
  if (nextText !== typedText) {
    return null;
  }

  const completed = hasCompletedPassage(nextText, room.passage);
  const now = Date.now();
  const elapsed = now - room.startedAt;
  const previousOutcome = player.outcome;
  player.typedText = nextText;
  player.totalKeystrokes = totalKeystrokes;
  player.correctKeystrokes = correctKeystrokes;

  const metrics = calculateMetrics(
    nextText,
    room.passage,
    elapsed,
    totalKeystrokes,
    correctKeystrokes
  );
  player.progress = metrics.progress;
  player.wpm = metrics.wpm;
  player.netWpmExact = metrics.netWpmExact;
  player.rawWpm = metrics.rawWpm;
  player.accuracy = metrics.accuracy;
  player.accuracyExact = metrics.accuracyExact;

  const reachedEnd = completed;
  if (reachedEnd) {
    player.finishAt = now;
    player.progress = 100;
    const minimumAccuracy = room.raceType === "accuracy"
      ? Math.max(RANKED_ACCURACY_THRESHOLD, ACCURACY_MIN_THRESHOLD)
      : RANKED_ACCURACY_THRESHOLD;
    if (player.accuracyExact < minimumAccuracy) {
      player.outcome = "failed_accuracy";
    } else {
      player.outcome = "finished";
    }
  }

  const playerDone = player.outcome === "finished" || player.outcome === "failed_accuracy";
  publishProgressUpdate(io, room, player, playerDone);

  if (playerDone) {
    if (room.raceType !== "time_trial" && room.status === "racing") {
      room.firstFinishAt = now;
      room.status = "finish_window";
      room.finishWindowEndsAt = now + config.raceFinishWindowMs;
      const generation = raceGenerations.get(room);
      room.finishWindowTimer = setTimeout(() => {
        if (raceGenerations.get(room) === generation) enforceDeadline(io, room);
      }, Math.max(0, room.finishWindowEndsAt - Date.now()));
      io.to(room.code).emit("race:finish-window", {
        playerId: player.id,
        name: player.name,
        finishAt: now,
        endsAt: room.finishWindowEndsAt
      });
    } else if (room.status === "finish_window" && previousOutcome === "racing") {
      io.to(room.code).emit("race:player-finished", {
        playerId: player.id,
        name: player.name,
        finishAt: now
      });
    }
    publishRoom(io, room);
    maybeFinalizeAllFinished(io, room);
  }

  return { progress: player.progress };
}
