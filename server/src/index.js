// DAY 1: Express + HTTP + Socket.IO bootstrap. DAYS 2-13: event handlers.
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { registerRoomHandlers } from "./sockets/room.socket.js";
import { getRecentRaces } from "./lib/persistence.js";

const app = express();
const origin = process.env.CLIENT_ORIGIN || "http://localhost:3000";
app.use(helmet());
app.use(cors({ origin }));
app.use(express.json({ limit: "32kb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "typerush-server", time: new Date().toISOString() }));
app.get("/api/races", async (_req, res) => {
  try { res.json({ ok: true, data: await getRecentRaces(20) }); }
  catch (error) { res.status(500).json({ ok: false, message: "Unable to load race history." }); }
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin, methods: ["GET", "POST"] },
  maxHttpBufferSize: 100_000,
  pingInterval: 25_000,
  pingTimeout: 20_000
});

io.on("connection", (socket) => {
  console.log(`[socket] connected ${socket.id}`);
  socket.emit("server:welcome", { message: "Connected to TypeRush" });
  registerRoomHandlers(io, socket);
});

const port = Number(process.env.PORT || 4000);
httpServer.listen(port, () => console.log(`TypeRush server listening on http://localhost:${port}`));

process.on("SIGTERM", async () => {
  io.close();
  httpServer.close();
  process.exit(0);
});
