import { applyMove, cloneState, isLegalState, isWon, legalMoves } from "./hanoi";
import { TARGET_PEG, type HanoiState, type HintMove, type PegId } from "./types";

function stateKey(state: HanoiState): string {
  return state.pegs.map((peg) => peg.join(",")).join("|");
}

function goalState(ringCount: number, target: PegId): HanoiState {
  const pegs: [number[], number[], number[]] = [[], [], []];
  for (let size = ringCount; size >= 1; size -= 1) pegs[target].push(size);
  return { ringCount, pegs, moves: 0 };
}

/**
 * Breadth-first search over the legal Tower of Hanoi graph.
 * With at most 10 rings there are 3^10 = 59,049 assignments, so this is instant
 * and always returns a true shortest path from any valid state.
 */
export function optimalPath(state: HanoiState, target: PegId = TARGET_PEG): HintMove[] {
  if (!isLegalState(state)) {
    throw new Error("Cannot solve an illegal Tower of Hanoi state.");
  }
  if (isWon(state, target)) return [];

  const start = cloneState(state);
  start.moves = 0;
  const goalKey = stateKey(goalState(state.ringCount, target));
  const queue: HanoiState[] = [start];
  const parent = new Map<string, { prev: string; move: HintMove }>();
  const seen = new Set<string>([stateKey(start)]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentKey = stateKey(current);
    for (const move of legalMoves(current)) {
      const nextResult = applyMove(current, move.from, move.to);
      if (!nextResult.ok || !nextResult.state) continue;
      const next = nextResult.state;
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      parent.set(key, { prev: currentKey, move });
      if (key === goalKey) {
        const path: HintMove[] = [];
        let cursor = key;
        while (cursor !== stateKey(start)) {
          const step = parent.get(cursor);
          if (!step) break;
          path.push(step.move);
          cursor = step.prev;
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }

  return [];
}

export function nextOptimalMove(state: HanoiState, target: PegId = TARGET_PEG): HintMove | null {
  const path = optimalPath(state, target);
  return path[0] ?? null;
}

export function remainingOptimalMoves(state: HanoiState, target: PegId = TARGET_PEG): number {
  return optimalPath(state, target).length;
}
