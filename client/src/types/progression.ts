export type LeaderboardPeriod = "daily" | "weekly" | "global";

export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  bestWpm: number;
  accuracy: number;
  mode: string;
  raceType: string;
  racesCount: number;
  wins: number;
  lastRaceAt: string;
}

export interface AchievementItem {
  code: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface PersonalBestItem {
  mode: string;
  raceType: string;
  wpm: number;
  accuracy: number;
  finishTimeMs: number | null;
  achievedAt: string;
}

export interface PerformancePoint {
  index: number;
  wpm: number;
  accuracy: number;
  finishedAt: string;
}

export interface ProfileRaceItem {
  id: string;
  roomCode: string;
  mode: string;
  raceType: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  finishPosition: number | null;
  finishTimeMs: number | null;
  outcome: string;
  finishedAt: string;
}

export interface PlayerProfileData {
  displayName: string;
  totalRaces: number;
  wins: number;
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
  currentStreak: number;
  longestStreak: number;
  lastRaceDate: string | null;
  personalBests: PersonalBestItem[];
  achievements: AchievementItem[];
  recentRaces: ProfileRaceItem[];
  performanceSeries: PerformancePoint[];
}
