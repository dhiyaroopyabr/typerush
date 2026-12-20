export type GameMode = "english" | "javascript" | "python" | "cpp";
export interface Player {
  id: string; name: string; isHost: boolean; ready: boolean; connected: boolean;
  progress: number; wpm: number; accuracy: number; finished: boolean; outcome: string;
}
export interface Room {
  code: string; hostId: string; status: "waiting" | "countdown" | "racing" | "finished";
  mode: GameMode; passage: string | null; maxPlayers: number; playerCount: number;
  spectatorCount: number; startAt: number | null; startedAt: number | null;
  players: Player[]; spectators: { id: string; name: string }[];
}
export interface Result {
  playerId: string; name: string; position: number | null; wpm: number;
  accuracy: number; progress: number; finishTimeMs: number | null; outcome: string;
}
export interface AckResponse<T = { room: Room }> {
  ok: boolean; data?: T; error?: { code: string; message: string };
}
