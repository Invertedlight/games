export type GameId = "klondike" | "spider" | "freecell";

export type ThemeId = "casino" | "emerald" | "midnight" | "slate";

export interface GameStats {
  played: number;
  won: number;
  bestTimeMs: number | null;
  fewestMoves: number | null;
}

export interface Settings {
  theme: ThemeId;
  sound: boolean;
  klondikeDraw: 1 | 3;
  spiderSuits: 1 | 2 | 4;
  freecellAutoMove: boolean;
  lastGame: GameId;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "casino",
  sound: true,
  klondikeDraw: 1,
  spiderSuits: 1,
  freecellAutoMove: true,
  lastGame: "klondike",
};

export const EMPTY_STATS: GameStats = {
  played: 0,
  won: 0,
  bestTimeMs: null,
  fewestMoves: null,
};

export function winRate(stats: GameStats): number {
  if (stats.played === 0) return 0;
  return Math.round((stats.won / stats.played) * 100);
}
