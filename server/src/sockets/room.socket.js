// Socket.IO event registration and room/race coordination.
import { config } from "../config/env.js";
import {
  createRoom, addPlayerToRoom, addSpectator, getRoom, getRoomSnapshot,
  getPlayerBySocket, detachSocket, resumePlayer,
  removePlayer, removeSpectator, updateRoomConfig
} from "../rooms/roomManager.js";
import {
  publishRoom, startRaceCountdown, processTypingSnapshot, finalizeRace
} from "../game/raceManager.js";
import {
  nameSchema, codeSchema, modeSchema, raceTypeSchema, durationSchema,
  roomConfigSchema, resumeSchema, readySchema, ack, ok, fail, errorPayload
} from "./socketValidation.js";

const disconnectTimers = new Map();

function reassignHostIfNeeded(room, leavingPlayer) {
  if (room.hostId !== leavingPlayer.id) return;
  const nextHost = [...room.players.values()].find((p) => p.connected && p.id !== leavingPlayer.id);
  if (nextHost) {
    leavingPlayer.isHost = false;
    room.hostId = nextHost.id;
    nextHost.isHost = true;
  }
}

export function registerRoomHandlers(io, socket) {
  socket.on("room:create", async (data = {}, callback) => {
    let created = null;
    try {
      const name = nameSchema.parse(data?.playerName);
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
      const name = nameSchema.parse(data?.playerName);
      const code = codeSchema.parse(data?.roomCode);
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
      const name = nameSchema.parse(data?.playerName);
      const code = codeSchema.parse(data?.roomCode);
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
      const { playerId, reconnectToken } = resumeSchema.parse(data);
      resumed = resumePlayer(socket.id, playerId, reconnectToken);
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
    try {
      const { ready } = readySchema.parse(data);
      const room = getRoom(socket.data.roomCode);
      const player = room && getPlayerBySocket(room, socket.id);
      if (!room || !player) return ack(callback, fail("NOT_IN_ROOM", "Join a room before changing ready status."));
      if (room.status !== "waiting") return ack(callback, fail("INVALID_STATE", "Ready status can only change while waiting."));

      player.ready = ready;
      publishRoom(io, room);
      ack(callback, ok({ room: getRoomSnapshot(room) }));
    } catch (error) {
      ack(callback, errorPayload(error));
    }
  });

  socket.on("room:configure", (data = {}, callback) => {
    try {
      const room = getRoom(socket.data.roomCode);
      const player = room && getPlayerBySocket(room, socket.id);
      if (!room || !player || player.id !== room.hostId) {
        return ack(callback, fail("NOT_HOST", "Only the host can configure the room."));
      }
      if (room.status !== "waiting") {
        return ack(callback, fail("INVALID_STATE", "Settings can only be changed while waiting."));
      }
      const updates = roomConfigSchema.parse(data);
      updateRoomConfig(room, updates);
      for (const participant of room.players.values()) participant.ready = false;
      publishRoom(io, room);
      ack(callback, ok({ room: getRoomSnapshot(room) }));
    } catch (error) {
      ack(callback, errorPayload(error));
    }
  });

  socket.on("race:start", (data = {}, callback) => {
    if (!data || typeof data !== "object") return ack(callback, fail("INVALID_PAYLOAD", "Invalid start request."));
    const room = getRoom(socket.data.roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (!room || !player || player.id !== room.hostId) return ack(callback, fail("NOT_HOST", "Only the host can start the race."));
    if (room.status !== "waiting") return ack(callback, fail("INVALID_STATE", "The room is not waiting."));
    const participants = [...room.players.values()];
    if (participants.filter((participant) => participant.connected).length < 2) {
      return ack(callback, fail("NOT_ENOUGH_PLAYERS", "At least two connected players are required."));
    }
    if (participants.some((participant) => !participant.connected || !participant.ready)) {
      return ack(callback, fail("NOT_ALL_READY", "Every player must be connected and ready before the race can start."));
    }

    const mode = data.mode !== undefined
      ? modeSchema.parse(data.mode)
      : room.modeSelection || room.mode;
    const raceType = data.raceType !== undefined ? raceTypeSchema.parse(data.raceType) : room.raceType;
    const durationSeconds = data.durationSeconds !== undefined ? durationSchema.parse(data.durationSeconds) : room.durationSeconds;
    const passageIndex = data.passageIndex !== undefined ? data.passageIndex : room.passageIndex;
    const startAt = startRaceCountdown(io, room, { mode, raceType, durationSeconds, passageIndex });
    ack(callback, ok({ startAt }));
  });

  socket.on("race:typing", (data = {}, callback) => {
    if (!data || typeof data !== "object" || socket.data.isSpectator) return;
    const room = getRoom(socket.data.roomCode);
    const player = room && getPlayerBySocket(room, socket.id);
    if (!room || !player) return;

    const result = processTypingSnapshot(io, room, player, data.typedText, data.keystrokes);
    if (result && typeof callback === "function") ack(callback, ok(result));
  });

  socket.on("room:leave", async (_data, callback) => {
    const roomCode = socket.data.roomCode;
    if (!roomCode) return ack(callback, ok({ left: true }));
    const room = getRoom(roomCode);
    const player = room && getPlayerBySocket(room, socket.id);

    if (player) {
      if (room.status === "racing" || room.status === "finish_window") {
        detachSocket(socket.id);
        player.outcome = "abandoned";
        player.connected = false;
        player.socketId = null;
        reassignHostIfNeeded(room, player);
        await socket.leave(roomCode);
        socket.data.roomCode = null;
        publishRoom(io, room);
        void finalizeRace(io, room);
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
      socket.data.isSpectator = false;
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
      disconnectTimers.delete(player.id);
      const currentRoom = getRoom(room.code);
      const currentPlayer = currentRoom?.players.get(player.id);
      if (!currentPlayer || currentPlayer.connected) return;
      if (currentRoom.status === "racing" || currentRoom.status === "finish_window") {
        currentPlayer.outcome = "abandoned";
        reassignHostIfNeeded(currentRoom, currentPlayer);
        publishRoom(io, currentRoom);
        void finalizeRace(io, currentRoom);
      } else {
        const updated = removePlayer(player.id, room.code);
        publishRoom(io, updated);
      }
    }, config.reconnectGraceMs);

    disconnectTimers.set(player.id, timer);
  });
}
