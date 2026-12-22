import type { Player, Spectator } from "./player";
import type { GameMode, RaceType, Result, TrackSelection } from "./race";

export type { GameMode, Player, RaceType, Result, Spectator };

export type RoomStatus = "waiting" | "countdown" | "racing" | "finish_window" | "finished";

export interface Room {
  code: string;
  hostId: string;
  status: RoomStatus;
  mode: GameMode;
  modeSelection: TrackSelection;
  raceType: RaceType;
  durationSeconds: number;
  passageIndex: number | null;
  isPrivate: boolean;
  passage: string | null;
  maxPlayers: number;
  playerCount: number;
  spectatorCount: number;
  startAt: number | null;
  startedAt: number | null;
  raceDeadlineAt: number | null;
  firstFinishAt: number | null;
  finishWindowEndsAt: number | null;
  players: Player[];
  spectators: Spectator[];
}

export interface AckResponse<T = { room: Room }> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}
