// DAY 2: Multi-room registry and membership operations.
// DAY 11: Stable player IDs + reconnect tokens survive socket ID changes.
import { randomBytes, randomInt, createHash, timingSafeEqual } from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 30;
const MAX_PLAYERS = Number(process.env.ROOM_CAPACITY || 8);

const rooms = new Map();                 // roomCode -> room
const socketRoomIndex = new Map();       // socketId -> roomCode
const reconnectTokenIndex = new Map();   // sha256(token) -> { roomCode, playerId }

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
    accuracy: 100,
    typedText: "",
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
    status: "waiting", // waiting -> countdown -> racing -> finished
    maxPlayers: MAX_PLAYERS,
    mode: "english",
    passage: null,
    players: new Map([[host.id, host]]),
    spectators: new Map(),
    createdAt: Date.now(),
    startAt: null,
    startedAt: null,
    finishedAt: null,
    countdownTimer: null,
    maxDurationTimer: null,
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
  const player = createPlayer(socketId, playerName.trim());
  room.players.set(player.id, player);
  socketRoomIndex.set(socketId, room.code);
  reconnectTokenIndex.set(player.reconnectTokenHash, { roomCode: room.code, playerId: player.id });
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

export function getRoomSnapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    mode: room.mode,
    passage: room.passage,
    maxPlayers: MAX_PLAYERS,
    playerCount: room.players.size,
    spectatorCount: room.spectators.size,
    startAt: room.startAt,
    startedAt: room.startedAt,
    players: [...room.players.values()].map(({ id, name, isHost, ready, connected, progress, wpm, accuracy, finishAt, outcome }) => ({
      id, name, isHost, ready, connected, progress, wpm, accuracy, finished: Boolean(finishAt), outcome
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
    return { room, player: null, spectator: true };
  }
  const player = getPlayerBySocket(room, socketId);
  if (!player) return { room, player: null, spectator: false };
  player.socketId = null;
  player.connected = false;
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
  if (room.players.size === 0 && room.spectators.size === 0) {
    clearTimeout(room.countdownTimer);
    clearTimeout(room.maxDurationTimer);
    rooms.delete(roomCode);
    return null;
  }
  if (room.hostId === playerId) {
    const nextHost = [...room.players.values()].find((p) => p.connected) || room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
    }
  }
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
  if (room.players.size === 0 && room.spectators.size === 0) rooms.delete(roomCode);
  return room;
}

export function activeRoomCount() { return rooms.size; }
export function resetRoomsForTests() {
  for (const room of rooms.values()) {
    clearTimeout(room.countdownTimer);
    clearTimeout(room.maxDurationTimer);
  }
  rooms.clear(); socketRoomIndex.clear(); reconnectTokenIndex.clear();
}
