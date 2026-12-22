// DAY 2: Multi-room registry and membership operations.
// DAY 11: Stable player IDs + reconnect tokens survive socket ID changes.
import { randomBytes, randomInt, createHash, timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 30;
const MAX_PLAYERS = config.roomCapacity;

const rooms = new Map();                 // roomCode -> room
const socketRoomIndex = new Map();       // socketId -> roomCode
const reconnectTokenIndex = new Map();   // sha256(token) -> { roomCode, playerId }

function hasConnectedParticipants(room) {
  return room.spectators.size > 0 || [...room.players.values()].some((player) => player.connected);
}

function clearEmptyRoomTimer(room) {
  if (room.emptyRoomTimer) {
    clearTimeout(room.emptyRoomTimer);
    room.emptyRoomTimer = null;
  }
}

function clearRoomTimers(room) {
  clearEmptyRoomTimer(room);
  clearTimeout(room.countdownTimer);
  clearTimeout(room.maxDurationTimer);
  clearTimeout(room.finishWindowTimer);
}

function deleteRoom(room) {
  clearRoomTimers(room);
  for (const player of room.players.values()) {
    if (player.socketId) socketRoomIndex.delete(player.socketId);
    reconnectTokenIndex.delete(player.reconnectTokenHash);
  }
  for (const spectator of room.spectators.values()) {
    socketRoomIndex.delete(spectator.socketId);
  }
  rooms.delete(room.code);
}

function updateEmptyRoomTimer(room) {
  if (hasConnectedParticipants(room)) {
    clearEmptyRoomTimer(room);
    return;
  }
  if (room.emptyRoomTimer) return;

  room.emptyRoomTimer = setTimeout(() => {
    room.emptyRoomTimer = null;
    if (rooms.get(room.code) === room && !hasConnectedParticipants(room)) {
      deleteRoom(room);
    }
  }, config.roomInactivityMs);
}

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
function tokensMatch(a, b) {
  const left = Buffer.from(hashToken(a));
  const right = Buffer.from(hashToken(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function generateRoomCode() {
  return Array.from({ length: CODE_LENGTH }, () =>
    CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  ).join("");
}

function uniqueRoomCode() {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const code = generateRoomCode();
    if (!rooms.has(code)) return code;
  }
  throw new Error("ROOM_CODE_GENERATION_FAILED");
}

function createPlayer(socketId, name, isHost = false) {
  const reconnectToken = randomBytes(32).toString("hex");
  const playerId = randomBytes(12).toString("hex");
  return {
    id: playerId,
    socketId,
    name,
    isHost,
    ready: false,
    connected: true,
    progress: 0,
    wpm: 0,
    netWpmExact: 0,
    rawWpm: 0,
    accuracy: 100,
    accuracyExact: 100,
    typedText: "",
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    finishAt: null,
    outcome: "racing",
    joinedAt: Date.now(),
    reconnectTokenHash: hashToken(reconnectToken),
    reconnectToken
  };
}

export function createRoom(socketId, playerName) {
  if (socketRoomIndex.has(socketId)) throw new Error("PLAYER_ALREADY_IN_ROOM");
  const code = uniqueRoomCode();
  const host = createPlayer(socketId, playerName, true);
  const room = {
    code,
    hostId: host.id,
    status: "waiting", // waiting -> countdown -> racing -> finish_window -> finished
    maxPlayers: MAX_PLAYERS,
    mode: "english",
    modeSelection: "random",
    raceType: "classic",
    durationSeconds: 60,
    passageIndex: null,
    isPrivate: true,
    passage: null,
    players: new Map([[host.id, host]]),
    spectators: new Map(),
    createdAt: Date.now(),
    startAt: null,
    startedAt: null,
    raceDeadlineAt: null,
    firstFinishAt: null,
    finishWindowEndsAt: null,
    finishedAt: null,
    countdownTimer: null,
    maxDurationTimer: null,
    finishWindowTimer: null,
    emptyRoomTimer: null,
    results: null
  };
  rooms.set(code, room);
  socketRoomIndex.set(socketId, code);
  reconnectTokenIndex.set(host.reconnectTokenHash, { roomCode: code, playerId: host.id });
  return { room, player: host, reconnectToken: host.reconnectToken };
}

export function addPlayerToRoom(roomCode, socketId, playerName) {
  if (socketRoomIndex.has(socketId)) throw new Error("PLAYER_ALREADY_IN_ROOM");
  const room = rooms.get(String(roomCode).trim().toUpperCase());
  if (!room) throw new Error("ROOM_NOT_FOUND");
  if (room.status !== "waiting") throw new Error("ROOM_NOT_JOINABLE");
  if (room.players.size >= room.maxPlayers || room.players.size >= MAX_PLAYERS) throw new Error("ROOM_FULL");
  const normalized = playerName.trim().toLocaleLowerCase();
  if ([...room.players.values()].some((p) => p.name.trim().toLocaleLowerCase() === normalized)) {
    throw new Error("PLAYER_NAME_TAKEN");
  }
  const player = createPlayer(socketId, playerName.trim(), room.players.size === 0);
  if (player.isHost) room.hostId = player.id;
  room.players.set(player.id, player);
  socketRoomIndex.set(socketId, room.code);
  reconnectTokenIndex.set(player.reconnectTokenHash, { roomCode: room.code, playerId: player.id });
  updateEmptyRoomTimer(room);
  return { room, player, reconnectToken: player.reconnectToken };
}

export function addSpectator(roomCode, socketId, spectatorName) {
  if (socketRoomIndex.has(socketId)) throw new Error("PLAYER_ALREADY_IN_ROOM");
  const room = rooms.get(String(roomCode).trim().toUpperCase());
  if (!room) throw new Error("ROOM_NOT_FOUND");
  if (room.status === "waiting") throw new Error("SPECTATING_NOT_STARTED");
  const spectator = { id: randomBytes(12).toString("hex"), socketId, name: spectatorName.trim() };
  room.spectators.set(spectator.id, spectator);
  socketRoomIndex.set(socketId, room.code);
  updateEmptyRoomTimer(room);
  return { room, spectator };
}

export function getRoom(roomCode) {
  return typeof roomCode === "string" ? rooms.get(roomCode.trim().toUpperCase()) ?? null : null;
}

export function getRoomForSocket(socketId) {
  const code = socketRoomIndex.get(socketId);
  return code ? rooms.get(code) ?? null : null;
}

export function getPlayerBySocket(room, socketId) {
  return [...room.players.values()].find((player) => player.socketId === socketId) ?? null;
}

export function updateRoomConfig(room, updates = {}) {
  if (updates.mode !== undefined) {
    room.modeSelection = updates.mode;
    if (updates.mode !== "random") room.mode = updates.mode;
    room.passageIndex = null;
  }
  if (updates.raceType !== undefined) room.raceType = updates.raceType;
  if (updates.durationSeconds !== undefined) room.durationSeconds = updates.durationSeconds;
  if (updates.passageIndex !== undefined) room.passageIndex = updates.passageIndex;
  if (updates.isPrivate !== undefined) room.isPrivate = Boolean(updates.isPrivate);
  if (updates.maxPlayers !== undefined) {
    if (updates.maxPlayers < room.players.size) throw new Error("INVALID_MAX_PLAYERS");
    room.maxPlayers = Math.min(MAX_PLAYERS, Math.max(2, updates.maxPlayers));
  }
  return room;
}

export function getPublicRooms() {
  return [...rooms.values()]
    .filter((room) =>
      !room.isPrivate &&
      room.status === "waiting" &&
      [...room.players.values()].some((player) => player.connected) &&
      room.players.size < room.maxPlayers
    )
    .map((room) => ({
      code: room.code,
      mode: room.modeSelection || room.mode,
      raceType: room.raceType,
      durationSeconds: room.durationSeconds,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      hostName: room.players.get(room.hostId)?.name || "Host"
    }));
}

export function getRoomSnapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    mode: room.mode,
    modeSelection: room.modeSelection || room.mode,
    raceType: room.raceType || "classic",
    durationSeconds: room.durationSeconds || 60,
    passageIndex: room.passageIndex ?? null,
    isPrivate: Boolean(room.isPrivate),
    passage: room.passage,
    maxPlayers: room.maxPlayers,
    playerCount: room.players.size,
    spectatorCount: room.spectators.size,
    startAt: room.startAt,
    startedAt: room.startedAt,
    raceDeadlineAt: room.raceDeadlineAt,
    firstFinishAt: room.firstFinishAt,
    finishWindowEndsAt: room.finishWindowEndsAt,
    players: [...room.players.values()].map(({ id, name, isHost, ready, connected, progress, wpm, rawWpm, accuracy, finishAt, outcome }) => ({
      id, name, isHost, ready, connected, progress, wpm, rawWpm: rawWpm ?? wpm, accuracy,
      typedLength: room.passage ? Math.round((progress / 100) * room.passage.length) : 0,
      finished: Boolean(finishAt), outcome
    })),
    spectators: [...room.spectators.values()].map(({ id, name }) => ({ id, name }))
  };
}

export function getPlayerCredentials(player) {
  return { playerId: player.id, reconnectToken: player.reconnectToken };
}

export function detachSocket(socketId) {
  const roomCode = socketRoomIndex.get(socketId);
  if (!roomCode) return null;
  socketRoomIndex.delete(socketId);
  const room = rooms.get(roomCode);
  if (!room) return null;
  const spectator = [...room.spectators.values()].find((s) => s.socketId === socketId);
  if (spectator) {
    room.spectators.delete(spectator.id);
    updateEmptyRoomTimer(room);
    return { room, player: null, spectator: true };
  }
  const player = getPlayerBySocket(room, socketId);
  if (!player) return { room, player: null, spectator: false };
  player.socketId = null;
  player.connected = false;
  player.ready = false;
  updateEmptyRoomTimer(room);
  return { room, player, spectator: false };
}

export function resumePlayer(socketId, playerId, reconnectToken) {
  const tokenHash = hashToken(reconnectToken || "");
  const indexed = reconnectTokenIndex.get(tokenHash);
  if (!indexed || indexed.playerId !== playerId) throw new Error("INVALID_RECONNECT_TOKEN");
  const room = rooms.get(indexed.roomCode);
  const player = room?.players.get(playerId);
  if (!room || !player || !tokensMatch(reconnectToken, player.reconnectToken) || player.outcome === "abandoned") throw new Error("RECONNECT_EXPIRED");
  if (player.connected) throw new Error("PLAYER_ALREADY_CONNECTED");
  player.socketId = socketId;
  player.connected = true;
  socketRoomIndex.set(socketId, room.code);
  updateEmptyRoomTimer(room);
  return { room, player };
}

export function removePlayer(playerId, roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return null;
  const player = room.players.get(playerId);
  if (!player) return room;
  if (player.socketId) socketRoomIndex.delete(player.socketId);
  reconnectTokenIndex.delete(player.reconnectTokenHash);
  room.players.delete(playerId);
  if (room.hostId === playerId) {
    const nextHost = [...room.players.values()].find((p) => p.connected) || room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
    }
  }
  updateEmptyRoomTimer(room);
  return room;
}

export function removeSpectator(socketId) {
  const roomCode = socketRoomIndex.get(socketId);
  if (!roomCode) return null;
  socketRoomIndex.delete(socketId);
  const room = rooms.get(roomCode);
  if (!room) return null;
  for (const [id, spectator] of room.spectators) {
    if (spectator.socketId === socketId) room.spectators.delete(id);
  }
  updateEmptyRoomTimer(room);
  return room;
}

export function activeRoomCount() { return rooms.size; }
export function resetRoomsForTests() {
  for (const room of rooms.values()) clearRoomTimers(room);
  rooms.clear(); socketRoomIndex.clear(); reconnectTokenIndex.clear();
}
