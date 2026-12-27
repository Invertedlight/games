export const MIN_RINGS = 3;
export const MAX_RINGS = 10;
export const PEG_COUNT = 3;
export const START_PEG = 0;
export const TARGET_PEG = 2;

export type PegId = 0 | 1 | 2;

export type ThemeId = "wood" | "slate" | "felt";
export type PaletteId = "rainbow" | "brass" | "ocean" | "ember";

export interface HanoiState {
  ringCount: number;
  /** Each peg lists rings from bottom to top. Size 1 is the smallest ring. */
  pegs: [number[], number[], number[]];
  moves: number;
}

export interface HintMove {
  from: PegId;
  to: PegId;
  ring: number;
}

export interface MoveResult {
  ok: boolean;
  reason?: "empty" | "same-peg" | "larger-on-smaller" | "won" | "invalid-peg";
  state?: HanoiState;
  ring?: number;
}

export interface RingStats {
  completed: number;
  bestMoves: number | null;
  bestTimeMs: number | null;
  perfectSolves: number;
}

export interface Settings {
  theme: ThemeId;
  palette: PaletteId;
  sound: boolean;
  animateStack: boolean;
  lastRingCount: number;
}

export interface SavedRound {
  state: HanoiState;
  history: HanoiState[];
  elapsedMs: number;
  started: boolean;
}

export const EMPTY_STATS: RingStats = {
  completed: 0,
  bestMoves: null,
  bestTimeMs: null,
  perfectSolves: 0,
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "wood",
  palette: "rainbow",
  sound: true,
  animateStack: true,
  lastRingCount: 5,
};
