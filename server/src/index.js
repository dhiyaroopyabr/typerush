// DAY 1: Express + HTTP + Socket.IO bootstrap. DAYS 2-13: event handlers.
import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { config } from "./config/env.js";
import { applySecurityMiddleware } from "./middleware/security.js";
import { registerRoomHandlers } from "./sockets/room.socket.js";
import { getPublicRooms } from "./rooms/roomManager.js";
import { listPassages } from "./game/passages.js";

const app = express();
applySecurityMiddleware(app);

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "typerush-server", time: new Date().toISOString() }));
app.get("/api/passages", (req, res) => {
  const mode = typeof req.query.mode === "string" ? req.query.mode : "english";
  const raceType = typeof req.query.raceType === "string" ? req.query.raceType : "classic";
  res.json({ ok: true, data: listPassages(mode, raceType) });
});
app.get("/api/rooms", (_req, res) => {
  res.json({ ok: true, data: getPublicRooms() });
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: config.clientOrigin, methods: ["GET", "POST"] },
  maxHttpBufferSize: 100_000,
  pingInterval: 25_000,
  pingTimeout: 20_000
});

io.on("connection", (socket) => {
  console.log(`[socket] connected ${socket.id}`);
  socket.emit("server:welcome", { message: "Connected to TypeRush" });
  registerRoomHandlers(io, socket);
});

httpServer.listen(config.port, () => console.log(`TypeRush server listening on http://localhost:${config.port}`));

process.on("SIGTERM", () => {
  io.close();
  httpServer.close();
  process.exit(0);
});
