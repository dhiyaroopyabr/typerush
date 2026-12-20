// DAYS 2, 3, 4, 7, 9, 10, 11, 13: Socket event orchestration.
import { z } from "zod";
import {
  createRoom, addPlayerToRoom, addSpectator, getRoom, getRoomSnapshot,
  getPlayerBySocket, detachSocket, resumePlayer,
  removePlayer, removeSpectator
} from "../rooms/roomManager.js";
import { choosePassage } from "../game/passages.js";
import { saveRaceResult } from "../lib/persistence.js";

const nameSchema = z.string().trim().min(2).max(20);
const codeSchema = z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{6}$/);
const ack = (fn, payload) => { if (typeof fn === "function") fn(payload); };
const ok = (data) => ({ ok: true, data });
const fail = (code, message) => ({ ok: false, error: { code, message } });
const messages = {
  ROOM_NOT_FOUND: "Room does not exist.", ROOM_FULL: "Room has reached its player limit.",
  ROOM_NOT_JOINABLE: "This race has already started.", PLAYER_ALREADY_IN_ROOM: "This connection is already in a room.",
  PLAYER_NAME_TAKEN: "That name is already being used in this room.", INVALID_RECONNECT_TOKEN: "Reconnect credentials are invalid.",
  RECONNECT_EXPIRED: "The reconnect window has expired.", PLAYER_ALREADY_CONNECTED: "This player is already connected.",
  SPECTATING_NOT_STARTED: "Spectator mode becomes available after the race starts.",
  ROOM_CODE_GENERATION_FAILED: "Could not generate a room code. Please try again."
};
const errorPayload = (error) => fail(error.message, messages[error.message] || "Request could not be completed.");
const graceMs = Number(process.env.RECONNECT_GRACE_MS || 20000);
const countdownMs = Number(process.env.RACE_COUNTDOWN_MS || 3000);
const maxRaceMs = Number(process.env.RACE_MAX_DURATION_MS || 180000);
const disconnectTimers = new Map();

function publishRoom(io, room) {
  if (room) io.to(room.code).emit("room:updated", getRoomSnapshot(room));
}

function calculateMetrics(typedText, passage, elapsedMs) {
  let correct = 0;
  for (let i = 0; i < Math.min(typedText.length, passage.length); i += 1) {
    if (typedText[i] === passage[i]) correct += 1;
  }
  const attempted = typedText.length;
  const accuracy = attempted === 0 ? 100 : (correct / attempted) * 100;
  const elapsedMinutes = Math.max(elapsedMs, 1000) / 60000;
  const wpm = (correct / 5) / elapsedMinutes;
  return {
    correctCharacters: correct,
    accuracy: Number(accuracy.toFixed(1)),
    wpm: Number(wpm.toFixed(1)),
    progress: Math.min(100, Number(((attempted / passage.length) * 100).toFixed(1)))
  };
}

async function finalizeRace(io, room) {
  if (!room || room.status === "finished") return;
  const active = [...room.players.values()];
  if (active.some((player) => !["finished", "abandoned"].includes(player.outcome))) return;
  room.status = "finished";
  room.finishedAt = Date.now();
  clearTimeout(room.maxDurationTimer);
  let finishPosition = 0;
  const results = active
    .sort((a, b) => {
      if (a.finishAt && b.finishAt) return a.finishAt - b.finishAt;
      if (a.finishAt) return -1;
      if (b.finishAt) return 1;
      return b.wpm - a.wpm;
    })
    .map((player) => ({
      playerId: player.id,
      name: player.name,
      position: player.outcome === "finished" ? ++finishPosition : null,
      wpm: player.wpm,
      accuracy: player.accuracy,
      progress: player.progress,
      finishTimeMs: player.finishAt ? player.finishAt - room.startedAt : null,
      outcome: player.outcome
    }));
  room.results = results;
  io.to(room.code).emit("race:finished", { room: getRoomSnapshot(room), results });
  try {
    await saveRaceResult({
      roomCode: room.code, mode: room.mode, passage: room.passage,
      startedAt: room.startedAt, finishedAt: room.finishedAt, results
    });
  } catch (error) {
    console.error("Race persistence failed:", error.message);
  }
}

export function registerRoomHandlers(io, socket) {
  socket.on("room:create", async (data = {}, callback) => {
    let created = null;
    try {
      const name = nameSchema.parse(data.playerName);
      created = createRoom(socket.id, name);
      socket.data.roomCode = created.room.code;
      await socket.join(created.room.code);
      ack(callback, ok({
        room: getRoomSnapshot(created.room),
        credentials: { playerId: created.player.id, reconnectToken: created.reconnectToken }
      }));
    } catch (error) {
      if (created) removePlayer(created.player.id, created.room.code);
      socket.data.roomCode = null;
      ack(callback, errorPayload(error));
    }
  });

  socket.on("room:join", async (data = {}, callback) => {
    let joined = null;
    try {
      const name = nameSchema.parse(data.playerName);
      const code = codeSchema.parse(data.roomCode);
      joined = addPlayerToRoom(code, socket.id, name);
      socket.data.roomCode = joined.room.code;
      await socket.join(joined.room.code);
      publishRoom(io, joined.room);
      ack(callback, ok({
        room: getRoomSnapshot(joined.room),
        credentials: { playerId: joined.player.id, reconnectToken: joined.reconnectToken }
      }));
    } catch (error) {
      if (joined) removePlayer(joined.player.id, joined.room.code);
      socket.data.roomCode = null;
      ack(callback, errorPayload(error));
    }
  });

  socket.on("room:spectate", async (data = {}, callback) => {
    let joined = null;
    try {
      const name = nameSchema.parse(data.playerName);
      const code = codeSchema.parse(data.roomCode);
      joined = addSpectator(code, socket.id, name);
      socket.data.roomCode = joined.room.code;
      socket.data.isSpectator = true;
      await socket.join(joined.room.code);
      publishRoom(io, joined.room);
      ack(callback, ok({ room: getRoomSnapshot(joined.room), spectator: true }));
    } catch (error) {
      if (joined) removeSpectator(socket.id);
      socket.data.roomCode = null;
      ack(callback, errorPayload(error));
    }
  });

  socket.on("room:resume", async (data = {}, callback) => {
    let resumed = null;
    try {
      resumed = resumePlayer(socket.id, data.playerId, data.reconnectToken);
      socket.data.roomCode = resumed.room.code;
      const timer = disconnectTimers.get(resumed.player.id);
      if (timer) clearTimeout(timer);
      disconnectTimers.delete(resumed.player.id);
      await socket.join(resumed.room.code);
      publishRoom(io, resumed.room);
      ack(callback, ok({
        room: getRoomSnapshot(resumed.room),
        playerId: resumed.player.id,
        typedText: resumed.player.typedText,
        results: resumed.room.results
      }));
    } catch (error) {
      if (resumed) detachSocket(socket.id);
      socket.data.roomCode = null;
      ack(callback, errorPayload(error));
    }
  });

  socket.on("room:ready", (data = {}, callback) => {
    if (!data || typeof data !== "object") return ack(callback, fail("INVALID_PAYLOAD", "Invalid ready request."));
    const room = getRoom(socket.data.roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (!room || !player || room.status !== "waiting") return ack(callback, fail("NOT_ALLOWED", "Ready status cannot be changed now."));
    player.ready = Boolean(data.ready);
    publishRoom(io, room);
    ack(callback, ok({ ready: player.ready }));
  });

  // DAY 4 + DAY 7: Host-authorized, server-timed race lifecycle.
  socket.on("race:start", (data = {}, callback) => {
    if (!data || typeof data !== "object") return ack(callback, fail("INVALID_PAYLOAD", "Invalid start request."));
    const room = getRoom(socket.data.roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (!room || !player || player.id !== room.hostId) return ack(callback, fail("NOT_HOST", "Only the host can start the race."));
    if (room.status !== "waiting") return ack(callback, fail("INVALID_STATE", "The room is not waiting."));
    const participants = [...room.players.values()];
    if (participants.length < 2) return ack(callback, fail("NOT_ENOUGH_PLAYERS", "At least two players are required."));
    if (participants.some((p) => !p.connected || !p.ready)) return ack(callback, fail("PLAYERS_NOT_READY", "All connected players must be ready."));
    const mode = ["english", "javascript", "python", "cpp"].includes(data.mode) ? data.mode : "english";
    room.mode = mode;
    room.passage = choosePassage(mode);
    room.status = "countdown";
    room.startAt = Date.now() + countdownMs;
    io.to(room.code).emit("race:countdown", {
      startAt: room.startAt, countdownMs, passage: room.passage, mode
    });
    room.countdownTimer = setTimeout(() => {
      if (room.status !== "countdown") return;
      room.status = "racing";
      room.startedAt = room.startAt;
      for (const p of room.players.values()) {
        p.typedText = ""; p.progress = 0; p.wpm = 0; p.accuracy = 100;
        if (p.connected) p.outcome = "racing";
      }
      io.to(room.code).emit("race:started", {
        startedAt: room.startedAt, passage: room.passage, mode: room.mode
      });
      room.maxDurationTimer = setTimeout(() => {
        for (const p of room.players.values()) {
          if (p.outcome === "racing") p.outcome = "abandoned";
        }
        finalizeRace(io, room);
      }, maxRaceMs);
      publishRoom(io, room);
    }, countdownMs);
    publishRoom(io, room);
    ack(callback, ok({ startAt: room.startAt }));
  });

  // DAY 6 + DAY 8 + DAY 9 + DAY 13: Accept throttled typing snapshots,
  // compute metrics on the server, then broadcast validated progress/ghost cursors.
  socket.on("race:typing", (data = {}, callback) => {
    if (!data || typeof data !== "object") return;
    const room = getRoom(socket.data.roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (!room || !player || room.status !== "racing" || player.outcome !== "racing") return;
    if (typeof data.typedText !== "string" || data.typedText.length > room.passage.length) return;
    const now = Date.now();
    if (player.lastTypingAt && now - player.lastTypingAt < 40 && data.typedText.length < room.passage.length) return;
    player.lastTypingAt = now;
    const elapsed = Date.now() - room.startedAt;
    player.typedText = data.typedText;
    const metrics = calculateMetrics(data.typedText, room.passage, elapsed);
    player.progress = metrics.progress;
    player.wpm = metrics.wpm;
    player.accuracy = metrics.accuracy;
    if (data.typedText.length >= room.passage.length) {
      player.finishAt = Date.now();
      player.outcome = "finished";
      player.progress = 100;
      player.wpm = metrics.wpm;
      player.accuracy = metrics.accuracy;
    }
    io.to(room.code).emit("race:progress", {
      playerId: player.id,
      name: player.name,
      typedLength: data.typedText.length,
      progress: player.progress,
      wpm: player.wpm,
      accuracy: player.accuracy,
      finished: player.outcome === "finished"
    });
    if (player.outcome === "finished") finalizeRace(io, room);
    if (typeof callback === "function") ack(callback, ok({ progress: player.progress }));
  });

  socket.on("room:leave", async (_data, callback) => {
    const roomCode = socket.data.roomCode;
    if (!roomCode) return ack(callback, ok({ left: true }));
    const room = getRoom(roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (player) {
      if (room.status === "racing") {
        detachSocket(socket.id);
        player.outcome = "abandoned";
        player.connected = false;
        player.socketId = null;
        if (room.hostId === player.id) {
          const nextHost = [...room.players.values()].find((p) => p.connected && p.id !== player.id);
          if (nextHost) { player.isHost = false; room.hostId = nextHost.id; nextHost.isHost = true; }
        }
        await socket.leave(roomCode);
        socket.data.roomCode = null;
        publishRoom(io, room);
        finalizeRace(io, room);
      } else {
        const updated = removePlayer(player.id, roomCode);
        await socket.leave(roomCode);
        socket.data.roomCode = null;
        publishRoom(io, updated);
      }
    } else {
      const updated = removeSpectator(socket.id);
      await socket.leave(roomCode);
      socket.data.roomCode = null;
      publishRoom(io, updated);
    }
    ack(callback, ok({ left: true }));
  });

  socket.on("disconnect", () => {
    const detached = detachSocket(socket.id);
    socket.data.roomCode = null;
    if (!detached?.room) return;
    if (detached.spectator || !detached.player) {
      publishRoom(io, detached.room);
      return;
    }
    const { room, player } = detached;
    publishRoom(io, room);
    const timer = setTimeout(() => {
      const currentRoom = getRoom(room.code);
      const currentPlayer = currentRoom?.players.get(player.id);
      if (!currentPlayer || currentPlayer.connected) return;
      if (currentRoom.status === "racing") {
        // Keep the disconnected racer in the result set as DNF.
        currentPlayer.outcome = "abandoned";
        if (currentRoom.hostId === currentPlayer.id) {
          const nextHost = [...currentRoom.players.values()].find((p) => p.connected && p.id !== currentPlayer.id);
          if (nextHost) { currentPlayer.isHost = false; currentRoom.hostId = nextHost.id; nextHost.isHost = true; }
        }
        publishRoom(io, currentRoom);
        finalizeRace(io, currentRoom);
      } else {
        const updated = removePlayer(player.id, room.code);
        publishRoom(io, updated);
      }
    }, graceMs);
    disconnectTimers.set(player.id, timer);
  });
}
