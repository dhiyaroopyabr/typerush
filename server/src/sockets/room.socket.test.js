// Tests for Socket.IO handler registration, acknowledgement responses and race events.
import test from "node:test";
import assert from "node:assert/strict";
import { createRoom, addPlayerToRoom, resetRoomsForTests } from "../rooms/roomManager.js";
import { registerRoomHandlers } from "./room.socket.js";

function mockSocket(id, roomCode) {
  const handlers = new Map();
  return {
    id,
    data: { roomCode },
    on: (event, handler) => handlers.set(event, handler),
    emit: (event, payload, callback) => handlers.get(event)?.(payload, callback),
    join: async () => {},
    leave: async () => {}
  };
}

function emitWithAck(socket, event, payload = {}) {
  let response;
  socket.emit(event, payload, (acknowledgement) => {
    response = acknowledgement;
  });
  return response;
}

function insertEvents(text) {
  return Array.from(text, (value) => ({ type: "insert", value }));
}

test("race start requires every player to ready up and resets readiness after configuration changes", (t) => {
  resetRoomsForTests();
  t.after(resetRoomsForTests);

  const { room } = createRoom("ready-host", "Host");
  const hostSocket = mockSocket("ready-host", room.code);
  const events = [];
  const io = { to: () => ({ emit: (event, payload) => events.push({ event, payload }) }) };
  registerRoomHandlers(io, hostSocket);

  assert.equal(emitWithAck(hostSocket, "room:ready", { ready: true }).ok, true);
  assert.equal(emitWithAck(hostSocket, "race:start").error.code, "NOT_ENOUGH_PLAYERS");

  const { player: guest } = addPlayerToRoom(room.code, "ready-guest", "Guest");
  const guestSocket = mockSocket("ready-guest", room.code);
  registerRoomHandlers(io, guestSocket);

  assert.equal(emitWithAck(hostSocket, "race:start").error.code, "NOT_ALL_READY");
  assert.equal(emitWithAck(guestSocket, "room:ready", { ready: true }).ok, true);

  const configured = emitWithAck(hostSocket, "room:configure", { mode: "javascript" });
  assert.equal(configured.ok, true);
  assert.equal(room.players.get(room.hostId).ready, false);
  assert.equal(room.players.get(guest.id).ready, false);

  assert.equal(emitWithAck(guestSocket, "room:ready", { ready: true }).ok, true);
  assert.equal(emitWithAck(hostSocket, "race:start").error.code, "NOT_ALL_READY");
  assert.equal(emitWithAck(hostSocket, "room:ready", { ready: true }).ok, true);

  const started = emitWithAck(hostSocket, "race:start");
  assert.equal(started.ok, true);
  assert.equal(room.status, "countdown");
  assert.equal(
    events.filter((event) => event.event === "race:countdown").length,
    1
  );
});

test("corrected typos remain in keystroke accuracy and below-threshold finishers are unranked", (t) => {
  resetRoomsForTests();
  t.after(resetRoomsForTests);

  const { room, player } = createRoom("typing-host", "Typer");
  room.status = "racing";
  room.passage = "cat dog";
  room.startedAt = Date.now() - 60_000;
  player.outcome = "racing";

  const events = [];
  const io = { to: () => ({ emit: (event, payload) => events.push({ event, payload }) }) };
  const socket = mockSocket("typing-host", room.code);
  registerRoomHandlers(io, socket);

  const keystrokes = [
    ...insertEvents("cta"),
    { type: "backspace" },
    { type: "backspace" },
    ...insertEvents("at dog")
  ];
  socket.emit("race:typing", { typedText: "cat dog", keystrokes });

  assert.equal(player.totalKeystrokes, 9);
  assert.equal(player.correctKeystrokes, 7);
  assert.equal(player.accuracy, 77.8);
  assert.equal(player.wpm, 1.4);
  assert.equal(room.status, "finished");
  assert.equal(room.results[0].position, null);
  assert.equal(room.results[0].outcome, "failed_accuracy");
  assert.equal(room.results[0].rankScore, 9.2);
});

test("rapid typing snapshots do not desynchronize a finisher", (t) => {
  resetRoomsForTests();
  t.after(resetRoomsForTests);

  const { room, player } = createRoom("rapid-host", "Typer");
  addPlayerToRoom(room.code, "rapid-guest", "Guest");
  room.status = "racing";
  room.passage = "cat dog";
  room.startedAt = Date.now() - 1000;

  const io = { to: () => ({ emit: () => {} }) };
  const socket = mockSocket("rapid-host", room.code);
  registerRoomHandlers(io, socket);

  socket.emit("race:typing", {
    typedText: "cat ",
    keystrokes: insertEvents("cat ")
  });
  player.lastTypingAt = Date.now();
  socket.emit("race:typing", {
    typedText: "cat d",
    keystrokes: insertEvents("d")
  });
  socket.emit("race:typing", {
    typedText: "cat dog",
    keystrokes: insertEvents("og")
  });

  assert.equal(player.typedText, "cat dog");
  assert.equal(player.progress, 100);
  assert.equal(player.outcome, "finished");
});

test("the final finisher ends the race immediately and broadcasts one leaderboard", () => {
  resetRoomsForTests();
  const first = createRoom("finish-a", "First");
  const second = addPlayerToRoom(first.room.code, "finish-b", "Second");
  const room = first.room;
  room.status = "racing";
  room.passage = "complete";
  room.startedAt = Date.now() - 1000;
  for (const player of room.players.values()) player.outcome = "racing";

  const events = [];
  const io = { to: () => ({ emit: (event, payload) => events.push({ event, payload }) }) };
  const firstSocket = mockSocket("finish-a", room.code);
  const secondSocket = mockSocket("finish-b", room.code);
  registerRoomHandlers(io, firstSocket);
  registerRoomHandlers(io, secondSocket);

  firstSocket.emit("race:typing", {
    typedText: room.passage,
    keystrokes: insertEvents(room.passage)
  });
  const initialDeadline = room.finishWindowEndsAt;
  secondSocket.emit("race:typing", {
    typedText: room.passage,
    keystrokes: insertEvents(room.passage)
  });

  assert.equal(room.status, "finished");
  assert.equal(room.finishWindowEndsAt, initialDeadline);
  assert.equal(room.results.length, 2);
  assert.ok(room.results.every((result) => result.outcome === "finished"));
  assert.equal(events.filter((event) => event.event === "race:finished").length, 1);
  assert.equal(events.find((event) => event.event === "race:finished").payload.results.length, 2);
  resetRoomsForTests();
});
