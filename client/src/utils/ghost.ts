export function formatTimeMs(ms: number | null): string {
  if (ms === null || ms <= 0) return "—";
  const seconds = ms / 1000;
  return seconds >= 60
    ? `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`
    : `${seconds.toFixed(1)}s`;
}
