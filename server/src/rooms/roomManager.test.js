// DAY 14: Automated unit tests for the room-management business logic.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createRoom, addPlayerToRoom, getRoom, getRoomSnapshot,
  removePlayer, activeRoomCount, resetRoomsForTests, detachSocket, resumePlayer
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

test("host is reassigned and empty rooms are removed", () => {
  resetRoomsForTests();
  const { room, player: host } = createRoom("socket-g", "Player G");
  const { player: second } = addPlayerToRoom(room.code, "socket-h", "Player H");
  removePlayer(host.id, room.code);
  assert.equal(getRoom(room.code).hostId, second.id);
  removePlayer(second.id, room.code);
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
