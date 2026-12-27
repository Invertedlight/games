import { DEFAULT_SETTINGS, EMPTY_STATS, type GameId, type GameStats, type Settings } from "./types";
import type { FreeCellState } from "./freecell";
import type { KlondikeState } from "./klondike";
import type { SpiderState } from "./spider";

const SETTINGS_KEY = "solitaire.settings.v1";
const STATS_KEY = "solitaire.stats.v1";
const SAVE_KEY = "solitaire.save.v1";

export type SavedGame =
  | { game: "klondike"; state: KlondikeState; history: KlondikeState[]; elapsedMs: number; counted: boolean }
  | { game: "spider"; state: SpiderState; history: SpiderState[]; elapsedMs: number; counted: boolean }
  | { game: "freecell"; state: FreeCellState; history: FreeCellState[]; elapsedMs: number; counted: boolean };

export interface SaveBlob {
  current: GameId;
  games: Partial<Record<GameId, SavedGame>>;
}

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
  return { ...DEFAULT_SETTINGS, ...(readJson<Partial<Settings>>(SETTINGS_KEY) ?? {}) };
}

export function saveSettings(settings: Settings): void {
  writeJson(SETTINGS_KEY, settings);
}

export function loadStats(): Record<GameId, GameStats> {
  const stored = readJson<Partial<Record<GameId, GameStats>>>(STATS_KEY) ?? {};
  return {
    klondike: { ...EMPTY_STATS, ...stored.klondike },
    spider: { ...EMPTY_STATS, ...stored.spider },
    freecell: { ...EMPTY_STATS, ...stored.freecell },
  };
}

export function saveStats(stats: Record<GameId, GameStats>): void {
  writeJson(STATS_KEY, stats);
}

export function loadSaves(): SaveBlob {
  return readJson<SaveBlob>(SAVE_KEY) ?? { current: "klondike", games: {} };
}

export function saveSaves(blob: SaveBlob): void {
  writeJson(SAVE_KEY, blob);
}

export function recordWin(stats: GameStats, elapsedMs: number, moves: number): GameStats {
  return {
    ...stats,
    won: stats.won + 1,
    bestTimeMs: stats.bestTimeMs === null ? elapsedMs : Math.min(stats.bestTimeMs, elapsedMs),
    fewestMoves: stats.fewestMoves === null ? moves : Math.min(stats.fewestMoves, moves),
  };
}
