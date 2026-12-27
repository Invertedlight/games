import {
  MAX_RINGS,
  MIN_RINGS,
  PEG_COUNT,
  START_PEG,
  TARGET_PEG,
  type HanoiState,
  type MoveResult,
  type PegId,
} from "./types";

export function isValidRingCount(count: number): boolean {
  return Number.isInteger(count) && count >= MIN_RINGS && count <= MAX_RINGS;
}

export function assertRingCount(count: number): number {
  if (!isValidRingCount(count)) {
    throw new Error(`Ring count must be an integer from ${MIN_RINGS} to ${MAX_RINGS}.`);
  }
  return count;
}

export function optimalMoveCount(ringCount: number): number {
  assertRingCount(ringCount);
  return 2 ** ringCount - 1;
}

export function isPegId(value: number): value is PegId {
  return value === 0 || value === 1 || value === 2;
}

export function cloneState(state: HanoiState): HanoiState {
  return {
    ringCount: state.ringCount,
    pegs: [state.pegs[0].slice(), state.pegs[1].slice(), state.pegs[2].slice()],
    moves: state.moves,
  };
}

export function createInitialState(ringCount: number): HanoiState {
  const n = assertRingCount(ringCount);
  const start: number[] = [];
  for (let size = n; size >= 1; size -= 1) start.push(size);
  return {
    ringCount: n,
    pegs: [start, [], []],
    moves: 0,
  };
}

export function topRing(state: HanoiState, peg: PegId): number | null {
  const stack = state.pegs[peg];
  return stack.length === 0 ? null : stack[stack.length - 1];
}

export function findRingPeg(state: HanoiState, ring: number): PegId | null {
  for (let peg = 0; peg < PEG_COUNT; peg += 1) {
    if (state.pegs[peg as PegId].includes(ring)) return peg as PegId;
  }
  return null;
}

export function isWon(state: HanoiState, target: PegId = TARGET_PEG): boolean {
  if (state.pegs[target].length !== state.ringCount) return false;
  for (let i = 0; i < state.ringCount; i += 1) {
    if (state.pegs[target][i] !== state.ringCount - i) return false;
  }
  return state.pegs[(target + 1) % 3].length === 0 && state.pegs[(target + 2) % 3].length === 0;
}

export function isLegalState(state: HanoiState): boolean {
  if (!isValidRingCount(state.ringCount)) return false;
  if (!Array.isArray(state.pegs) || state.pegs.length !== PEG_COUNT) return false;
  const seen = new Set<number>();
  for (const peg of state.pegs) {
    if (!Array.isArray(peg)) return false;
    for (let i = 0; i < peg.length; i += 1) {
      const ring = peg[i];
      if (!Number.isInteger(ring) || ring < 1 || ring > state.ringCount) return false;
      if (seen.has(ring)) return false;
      seen.add(ring);
      if (i > 0 && peg[i] > peg[i - 1]) return false;
    }
  }
  return seen.size === state.ringCount;
}

export function inspectMove(state: HanoiState, from: number, to: number): MoveResult {
  if (!isPegId(from) || !isPegId(to)) return { ok: false, reason: "invalid-peg" };
  if (isWon(state)) return { ok: false, reason: "won" };
  if (from === to) return { ok: false, reason: "same-peg" };
  const ring = topRing(state, from);
  if (ring === null) return { ok: false, reason: "empty" };
  const destTop = topRing(state, to);
  if (destTop !== null && ring > destTop) return { ok: false, reason: "larger-on-smaller", ring };
  return { ok: true, ring };
}

export function applyMove(state: HanoiState, from: number, to: number): MoveResult {
  const check = inspectMove(state, from, to);
  if (!check.ok || check.ring === undefined || !isPegId(from) || !isPegId(to)) return check;
  const next = cloneState(state);
  next.pegs[from].pop();
  next.pegs[to].push(check.ring);
  next.moves += 1;
  return { ok: true, state: next, ring: check.ring };
}

export function legalMoves(state: HanoiState): Array<{ from: PegId; to: PegId; ring: number }> {
  const moves: Array<{ from: PegId; to: PegId; ring: number }> = [];
  for (let from = 0; from < PEG_COUNT; from += 1) {
    for (let to = 0; to < PEG_COUNT; to += 1) {
      const result = inspectMove(state, from, to);
      if (result.ok && result.ring !== undefined) {
        moves.push({ from: from as PegId, to: to as PegId, ring: result.ring });
      }
    }
  }
  return moves;
}

export function pegsFromAssignment(ringCount: number, assignment: number[]): HanoiState {
  const n = assertRingCount(ringCount);
  if (assignment.length !== n) throw new Error("Assignment length must match ring count.");
  const pegs: [number[], number[], number[]] = [[], [], []];
  for (let size = n; size >= 1; size -= 1) {
    const peg = assignment[size - 1];
    if (!isPegId(peg)) throw new Error("Each ring must sit on peg 0, 1, or 2.");
    pegs[peg].push(size);
  }
  const state: HanoiState = { ringCount: n, pegs, moves: 0 };
  if (!isLegalState(state)) throw new Error("Assignment produced an illegal state.");
  return state;
}

export { START_PEG, TARGET_PEG };
