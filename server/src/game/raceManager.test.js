import test from "node:test";
import assert from "node:assert/strict";
import { rankResults, startRaceCountdown } from "./raceManager.js";
import { createRoom, resetRoomsForTests } from "../rooms/roomManager.js";
import { GAME_MODES, PASSAGES } from "./passages.js";

function racer(id, wpm, netWpmExact, accuracy, accuracyExact = accuracy) {
  return {
    id,
    name: id,
    wpm,
    netWpmExact,
    rawWpm: wpm,
    accuracy,
    accuracyExact,
    progress: 100,
    outcome: "finished",
    finishAt: 10_000,
    joinedAt: 0
  };
}

test("same rounded net WPM ranks by unrounded net WPM before accuracy", () => {
  const results = rankResults([
    racer("higher-accuracy", 40, 40.04, 99),
    racer("higher-exact-speed", 40, 40.049, 90)
  ], 0);

  assert.equal(results[0].playerId, "higher-exact-speed");
  assert.equal(results[0].position, 1);
});

test("sub-85% finishers are unranked but retain their score", () => {
  const results = rankResults([
    racer("below-gate", 90, 90.01, 84.9),
    racer("qualified", 40, 40.01, 85)
  ], 0);
  const unranked = results.find((result) => result.playerId === "below-gate");

  assert.equal(results[0].playerId, "qualified");
  assert.equal(unranked.position, null);
  assert.equal(unranked.outcome, "failed_accuracy");
  assert.notEqual(unranked.rankScore, null);
});

test("random track selection resolves a concrete track and random passage per race", (t) => {
  resetRoomsForTests();
  const { room } = createRoom("random-track-host", "Host");
  const events = [];
  const io = { to: () => ({ emit: (event, payload) => events.push({ event, payload }) }) };
  t.after(() => {
    clearTimeout(room.countdownTimer);
    resetRoomsForTests();
  });

  startRaceCountdown(io, room, { mode: "random", passageIndex: null });

  assert.ok(GAME_MODES.includes(room.mode));
  assert.equal(room.modeSelection, "random");
  assert.ok(PASSAGES[room.mode].includes(room.passage));
  assert.equal(events.find((event) => event.event === "race:countdown").payload.mode, room.mode);
});
