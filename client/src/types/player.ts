export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  progress: number;
  wpm: number;
  rawWpm?: number;
  accuracy: number;
  typedLength?: number;
  finished: boolean;
  outcome: string;
}

export interface Spectator {
  id: string;
  name: string;
}

export interface Credentials {
  playerId: string;
  reconnectToken: string;
  roomCode: string;
}

export interface ProgressUpdate {
  playerId: string;
  name: string;
  typedLength: number;
  progress: number;
  wpm: number;
  rawWpm?: number;
  accuracy: number;
  finished: boolean;
}
