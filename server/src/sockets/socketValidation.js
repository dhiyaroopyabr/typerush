// Zod schemas, acknowledgement helpers and error mapping for Socket.IO events.
import { z } from "zod";
import { GAME_MODES, RACE_TYPES, TIME_TRIAL_DURATIONS } from "../game/passages.js";
import { config } from "../config/env.js";

const TRACK_SELECTIONS = [...GAME_MODES, "random"];

export const nameSchema = z.string().trim().min(2).max(20);
export const codeSchema = z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{6}$/);
export const modeSchema = z.enum(TRACK_SELECTIONS).catch("english");
export const raceTypeSchema = z.enum(RACE_TYPES).catch("classic");
export const durationSchema = z
  .number()
  .int()
  .refine((v) => TIME_TRIAL_DURATIONS.includes(v), {
    message: `Duration must be one of: ${TIME_TRIAL_DURATIONS.join(", ")} seconds.`
  })
  .catch(60);

export const roomConfigSchema = z.object({
  mode: z.enum(TRACK_SELECTIONS).optional(),
  raceType: z.enum(RACE_TYPES).optional(),
  durationSeconds: z
    .number()
    .int()
    .refine((v) => TIME_TRIAL_DURATIONS.includes(v))
    .optional(),
  maxPlayers: z.number().int().min(2).max(config.roomCapacity).optional(),
  passageIndex: z.number().int().min(0).max(20).nullable().optional(),
  isPrivate: z.boolean().optional()
});

export const resumeSchema = z.object({
  playerId: z.string().min(1),
  reconnectToken: z.string().min(1)
});
export const readySchema = z.object({
  ready: z.boolean()
});

export const ERROR_MESSAGES = {
  ROOM_NOT_FOUND: "Room does not exist.",
  ROOM_FULL: "Room has reached its player limit.",
  ROOM_NOT_JOINABLE: "This race has already started.",
  PLAYER_ALREADY_IN_ROOM: "This connection is already in a room.",
  PLAYER_NAME_TAKEN: "That name is already being used in this room.",
  INVALID_RECONNECT_TOKEN: "Reconnect credentials are invalid.",
  RECONNECT_EXPIRED: "The reconnect window has expired.",
  PLAYER_ALREADY_CONNECTED: "This player is already connected.",
  NOT_ALL_READY: "Every player must be connected and ready before the race can start.",
  SPECTATING_NOT_STARTED: "Spectator mode becomes available after the race starts.",
  ROOM_CODE_GENERATION_FAILED: "Could not generate a room code. Please try again.",
  INVALID_MAX_PLAYERS: "Player limit cannot be lower than the current player count."
};

export function ack(fn, payload) {
  if (typeof fn === "function") fn(payload);
}

export const ok = (data) => ({ ok: true, data });
export const fail = (code, message) => ({ ok: false, error: { code, message } });

export function errorPayload(error) {
  if (error instanceof z.ZodError) {
    return fail("INVALID_INPUT", error.issues[0]?.message || "Invalid input.");
  }
  const code = error?.message || "UNKNOWN_ERROR";
  return fail(code, ERROR_MESSAGES[code] || "Request could not be completed.");
}
