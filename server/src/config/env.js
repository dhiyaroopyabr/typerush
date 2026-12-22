// Centralized server environment configuration.
export const config = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
  roomCapacity: Number(process.env.ROOM_CAPACITY || 8),
  reconnectGraceMs: Number(process.env.RECONNECT_GRACE_MS || 20000),
  roomInactivityMs: Number(process.env.ROOM_INACTIVITY_MS || 300000),
  raceCountdownMs: Number(process.env.RACE_COUNTDOWN_MS || 3000),
  raceFinishWindowMs: Number(process.env.RACE_FINISH_WINDOW_MS || 60000)
};
