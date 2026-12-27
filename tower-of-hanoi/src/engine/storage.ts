import { isLegalState, isValidRingCount } from "./hanoi";
import {
  DEFAULT_SETTINGS,
  EMPTY_STATS,
  MAX_RINGS,
  MIN_RINGS,
  type RingStats,
  type SavedRound,
  type Settings,
} from "./types";

const SETTINGS_KEY = "hanoi.settings.v1";
const STATS_KEY = "hanoi.stats.v1";
const SAVE_KEY = "hanoi.save.v1";

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private mode; the game still plays.
  }
}

export function loadSettings(): Settings {
  const stored = readJson<Partial<Settings>>(SETTINGS_KEY) ?? {};
  const lastRingCount = isValidRingCount(stored.lastRingCount ?? NaN)
    ? (stored.lastRingCount as number)
    : DEFAULT_SETTINGS.lastRingCount;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    lastRingCount,
    sound: stored.sound ?? DEFAULT_SETTINGS.sound,
    animateStack: stored.animateStack ?? DEFAULT_SETTINGS.animateStack,
  };
}

export function saveSettings(settings: Settings): void {
  writeJson(SETTINGS_KEY, settings);
}

export function emptyStatsTable(): Record<string, RingStats> {
  const table: Record<string, RingStats> = {};
  for (let n = MIN_RINGS; n <= MAX_RINGS; n += 1) table[String(n)] = { ...EMPTY_STATS };
  return table;
}

export function loadStats(): Record<string, RingStats> {
  const stored = readJson<Record<string, Partial<RingStats>>>(STATS_KEY) ?? {};
  const table = emptyStatsTable();
  for (let n = MIN_RINGS; n <= MAX_RINGS; n += 1) {
    const key = String(n);
    table[key] = { ...EMPTY_STATS, ...stored[key] };
  }
  return table;
}

export function saveStats(stats: Record<string, RingStats>): void {
  writeJson(STATS_KEY, stats);
}

export function recordWin(
  stats: Record<string, RingStats>,
  ringCount: number,
  moves: number,
  elapsedMs: number,
  perfect: boolean,
): Record<string, RingStats> {
  const key = String(ringCount);
  const current = stats[key] ?? { ...EMPTY_STATS };
  return {
    ...stats,
    [key]: {
      completed: current.completed + 1,
      bestMoves: current.bestMoves === null ? moves : Math.min(current.bestMoves, moves),
      bestTimeMs: current.bestTimeMs === null ? elapsedMs : Math.min(current.bestTimeMs, elapsedMs),
      perfectSolves: current.perfectSolves + (perfect ? 1 : 0),
    },
  };
}

export function loadSave(): SavedRound | null {
  const stored = readJson<SavedRound>(SAVE_KEY);
  if (!stored || !stored.state || !isLegalState(stored.state)) return null;
  if (!Array.isArray(stored.history)) return null;
  return stored;
}

export function saveRound(save: SavedRound | null): void {
  if (!save) {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  writeJson(SAVE_KEY, save);
}
