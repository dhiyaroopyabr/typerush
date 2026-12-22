import type { GameMode, RaceType, TrackSelection } from "@/types/race";

export const CREDENTIAL_KEY = "typerush.credentials.v1";
export const PLAYER_PROFILE_KEY = "typerush.profile.v1";

export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4000";

export const MODE_LABELS: Record<TrackSelection, string> = {
  random: "Random track",
  english: "English",
  javascript: "JavaScript",
  python: "Python",
  cpp: "C++"
};

export const MODE_OPTIONS: Array<{ value: GameMode; label: string }> = [
  { value: "english", label: "English passage" },
  { value: "javascript", label: "JavaScript code" },
  { value: "python", label: "Python code" },
  { value: "cpp", label: "C++ code" }
];

export const RACE_TYPE_LABELS: Record<RaceType, string> = {
  classic: "Classic",
  sprint: "Sprint",
  endurance: "Endurance",
  accuracy: "Accuracy 95%",
  time_trial: "Time Trial"
};

export const RACE_TYPE_OPTIONS: Array<{ value: RaceType; label: string; hint: string }> = [
  { value: "classic", label: "Classic Race", hint: "Standard passage race" },
  { value: "sprint", label: "Sprint", hint: "Short high-speed burst" },
  { value: "endurance", label: "Endurance", hint: "Longer stamina passage" },
  { value: "accuracy", label: "Accuracy Challenge", hint: "95%+ accuracy required to qualify" },
  { value: "time_trial", label: "Time Trial", hint: "Highest WPM when the timer ends" }
];

export const TIME_TRIAL_DURATIONS = [30, 60, 90, 120] as const;

export const GHOST_COLORS = [
  "#f59e0b",
  "#a78bfa",
  "#f472b6",
  "#2dd4bf",
  "#fb923c",
  "#818cf8"
];
