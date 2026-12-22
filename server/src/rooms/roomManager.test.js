// DAY 14: Automated unit tests for the room-management business logic.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createRoom, addPlayerToRoom, addSpectator, getRoom, getRoomSnapshot,
  removePlayer, removeSpectator, activeRoomCount, resetRoomsForTests, detachSocket, resumePlayer,
  updateRoomConfig, getPublicRooms
} from "./roomManager.js";

test("room manager supports multiple independent rooms", () => {
  resetRoomsForTests();
  const a = createRoom("socket-a", "Player A");
  const b = createRoom("socket-b", "Player B");
  assert.notEqual(a.room.code, b.room.code);
  assert.equal(activeRoomCount(), 2);
  assert.equal(getRoom(a.room.code).players.size, 1);
  assert.equal(getRoom(b.room.code).players.size, 1);
  resetRoomsForTests();
});

test("room codes have six valid characters", () => {
  resetRoomsForTests();
  const { room } = createRoom("socket-c", "Player C");
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/);
  resetRoomsForTests();
});

test("creator is host and player names are unique per room", () => {
  resetRoomsForTests();
  const { room } = createRoom("socket-d", "Player D");
  assert.equal([...room.players.values()][0].isHost, true);
  assert.throws(() => addPlayerToRoom(room.code, "socket-e", "player d"), { message: "PLAYER_NAME_TAKEN" });
  resetRoomsForTests();
});

test("room capacity is enforced", () => {
  resetRoomsForTests();
  const { room } = createRoom("host", "Host");
  for (let i = 1; i < 8; i++) addPlayerToRoom(room.code, `s${i}`, `Player ${i}`);
  assert.equal(room.players.size, 8);
  assert.throws(() => addPlayerToRoom(room.code, "ninth", "Player Nine"), { message: "ROOM_FULL" });
  resetRoomsForTests();
});

test("room snapshot is JSON serializable and does not expose reconnect tokens", () => {
  resetRoomsForTests();
  const { room } = createRoom("socket-f", "Player F");
  const snapshot = getRoomSnapshot(room);
  assert.doesNotThrow(() => JSON.stringify(snapshot));
  assert.equal("reconnectToken" in snapshot.players[0], false);
  resetRoomsForTests();
});

test("random track selection persists in room configuration and public summaries", () => {
  resetRoomsForTests();
  const { room } = createRoom("config-host", "Host");

  updateRoomConfig(room, { mode: "javascript" });
  assert.equal(room.mode, "javascript");
  assert.equal(room.modeSelection, "javascript");

  updateRoomConfig(room, { mode: "random" });
  assert.equal(room.mode, "javascript");
  assert.equal(room.modeSelection, "random");
  assert.equal(getRoomSnapshot(room).modeSelection, "random");
  updateRoomConfig(room, { isPrivate: false });
  assert.equal(getPublicRooms()[0].mode, "random");
  resetRoomsForTests();
});

test("host is reassigned and empty rooms remain available during the expiry window", () => {
  resetRoomsForTests();
  const { room, player: host } = createRoom("socket-g", "Player G");
  const { player: second } = addPlayerToRoom(room.code, "socket-h", "Player H");
  removePlayer(host.id, room.code);
  assert.equal(getRoom(room.code).hostId, second.id);
  removePlayer(second.id, room.code);
  assert.equal(getRoom(room.code), room);
  resetRoomsForTests();
});

test("empty rooms expire after five minutes and a player reconnect resets the timer", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  resetRoomsForTests();
  const created = createRoom("old-socket", "Reconnecter");

  detachSocket("old-socket");
  t.mock.timers.tick(4 * 60 * 1000);
  assert.equal(getRoom(created.room.code), created.room);

  resumePlayer("new-socket", created.player.id, created.reconnectToken);
  t.mock.timers.tick(5 * 60 * 1000);
  assert.equal(getRoom(created.room.code), created.room);

  detachSocket("new-socket");
  t.mock.timers.tick(5 * 60 * 1000 - 1);
  assert.equal(getRoom(created.room.code), created.room);
  t.mock.timers.tick(1);
  assert.equal(getRoom(created.room.code), null);
  assert.equal(activeRoomCount(), 0);
});

test("a replacement host or spectator keeps an empty room from expiring", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  resetRoomsForTests();
  const { room, player } = createRoom("empty-host", "Host");
  removePlayer(player.id, room.code);

  t.mock.timers.tick(60 * 1000);
  const { player: replacementHost } = addPlayerToRoom(room.code, "replacement", "Replacement");
  assert.equal(replacementHost.isHost, true);
  assert.equal(room.hostId, replacementHost.id);
  t.mock.timers.tick(5 * 60 * 1000);
  assert.equal(getRoom(room.code), room);

  removePlayer(replacementHost.id, room.code);
  room.status = "finished";
  addSpectator(room.code, "spectator", "Watcher");
  t.mock.timers.tick(5 * 60 * 1000);
  assert.equal(getRoom(room.code), room);

  removeSpectator("spectator");
  t.mock.timers.tick(5 * 60 * 1000);
  assert.equal(getRoom(room.code), null);
  resetRoomsForTests();
});


test("player can reconnect with stable identity and reconnect token", () => {
  resetRoomsForTests();
  const created = createRoom("old-socket", "Reconnecter");
  const playerId = created.player.id;
  const token = created.reconnectToken;
  const detached = detachSocket("old-socket");
  assert.equal(detached.player.connected, false);
  const resumed = resumePlayer("new-socket", playerId, token);
  assert.equal(resumed.player.connected, true);
  assert.equal(resumed.player.socketId, "new-socket");
  assert.equal(resumed.room.code, created.room.code);
  resetRoomsForTests();
});
