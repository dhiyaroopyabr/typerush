export type GameMode = "english" | "javascript" | "python" | "cpp";
export type TrackSelection = GameMode | "random";

export type RaceType = "classic" | "sprint" | "endurance" | "accuracy" | "time_trial";

export interface PassageOption {
  index: number;
  preview: string;
  length: number;
}

export interface PublicRoomSummary {
  code: string;
  mode: TrackSelection;
  raceType: RaceType;
  durationSeconds: number;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

export interface RoomConfigUpdate {
  mode?: TrackSelection;
  raceType?: RaceType;
  durationSeconds?: number;
  maxPlayers?: number;
  passageIndex?: number | null;
  isPrivate?: boolean;
}

export interface Result {
  playerId: string;
  name: string;
  position: number | null;
  rankScore?: number | null;
  wpm: number;
  rawWpm?: number;
  accuracy: number;
  progress: number;
  finishTimeMs: number | null;
  outcome: string;
}

export interface RaceParticipantSummary {
  playerName: string;
  wpm: number;
  accuracy: number;
  finishPosition?: number | null;
  outcome?: string;
}

export interface RaceHistoryItem {
  id: string;
  roomCode: string;
  mode: string;
  raceType?: string;
  finishedAt: string;
  participants: RaceParticipantSummary[];
}
