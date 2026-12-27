import { describe, expect, it } from "vitest";
import {
  applyMove,
  createInitialState,
  inspectMove,
  isLegalState,
  isValidRingCount,
  isWon,
  optimalMoveCount,
  pegsFromAssignment,
} from "../src/engine/hanoi";
import { nextOptimalMove, optimalPath, remainingOptimalMoves } from "../src/engine/solver";
import { MAX_RINGS, MIN_RINGS } from "../src/engine/types";

describe("ring count validation", () => {
  it("accepts 3 through 10 rings", () => {
    for (let n = MIN_RINGS; n <= MAX_RINGS; n += 1) {
      expect(isValidRingCount(n)).toBe(true);
      expect(createInitialState(n).ringCount).toBe(n);
      expect(optimalMoveCount(n)).toBe(2 ** n - 1);
    }
  });

  it("rejects counts outside 3–10", () => {
    for (const n of [0, 1, 2, 11, 12, 3.5, NaN]) {
      expect(isValidRingCount(n)).toBe(false);
      expect(() => createInitialState(n)).toThrow(/3 to 10/);
    }
  });
});

describe("classic rules", () => {
  it("starts with every ring stacked on peg 1", () => {
    const state = createInitialState(5);
    expect(state.pegs[0]).toEqual([5, 4, 3, 2, 1]);
    expect(state.pegs[1]).toEqual([]);
    expect(state.pegs[2]).toEqual([]);
    expect(state.moves).toBe(0);
    expect(isWon(state)).toBe(false);
  });

  it("moves only the top ring onto an empty peg or a larger ring", () => {
    let state = createInitialState(3);
    const first = applyMove(state, 0, 2);
    expect(first.ok).toBe(true);
    state = first.state!;
    expect(state.pegs[0]).toEqual([3, 2]);
    expect(state.pegs[2]).toEqual([1]);

    const second = applyMove(state, 0, 1);
    expect(second.ok).toBe(true);
    state = second.state!;
    expect(state.pegs[1]).toEqual([2]);

    const third = applyMove(state, 2, 1);
    expect(third.ok).toBe(true);
    expect(third.state!.pegs[1]).toEqual([2, 1]);
  });

  it("rejects placing a larger ring on a smaller ring", () => {
    let state = createInitialState(3);
    state = applyMove(state, 0, 2).state!;
    const illegal = inspectMove(state, 0, 2);
    expect(illegal.ok).toBe(false);
    expect(illegal.reason).toBe("larger-on-smaller");
    expect(applyMove(state, 0, 2).ok).toBe(false);
    expect(state.pegs[2]).toEqual([1]);
  });

  it("rejects moving from an empty peg or onto the same peg", () => {
    const state = createInitialState(4);
    expect(inspectMove(state, 1, 2).reason).toBe("empty");
    expect(inspectMove(state, 0, 0).reason).toBe("same-peg");
  });

  it("detects a win only when every ring is stacked in order on the target peg", () => {
    const won = pegsFromAssignment(3, [2, 2, 2]);
    expect(isWon(won)).toBe(true);
    expect(isWon(pegsFromAssignment(3, [1, 1, 1]), 1)).toBe(true);
    expect(isWon(createInitialState(3))).toBe(false);
    expect(isWon(pegsFromAssignment(3, [2, 2, 1]))).toBe(false);
  });
});

describe("undo", () => {
  it("restores the previous board and move count", () => {
    const start = createInitialState(4);
    const moved = applyMove(start, 0, 1).state!;
    expect(moved.moves).toBe(1);
    const history = [start];
    const undone = history.pop()!;
    expect(undone.pegs).toEqual(start.pegs);
    expect(undone.moves).toBe(0);
  });
});

describe("optimal hint solver", () => {
  it("returns a first move whose remaining path length is 2^n - 1 from the start", () => {
    for (const n of [3, 4, 5]) {
      const start = createInitialState(n);
      const path = optimalPath(start);
      expect(path).toHaveLength(2 ** n - 1);
      expect(nextOptimalMove(start)).toEqual(path[0]);
    }
  });

  it("solves from an arbitrary valid mid-game state", () => {
    // 4 rings: move smallest off, then the next ring, a typical opening.
    let state = createInitialState(4);
    state = applyMove(state, 0, 1).state!;
    state = applyMove(state, 0, 2).state!;
    expect(isLegalState(state)).toBe(true);
    const hint = nextOptimalMove(state);
    expect(hint).not.toBeNull();
    const follow = applyMove(state, hint!.from, hint!.to);
    expect(follow.ok).toBe(true);
    expect(remainingOptimalMoves(follow.state!)).toBe(remainingOptimalMoves(state) - 1);
  });

  it("replays the optimal path to a win", () => {
    let state = createInitialState(3);
    for (const move of optimalPath(state)) {
      const result = applyMove(state, move.from, move.to);
      expect(result.ok).toBe(true);
      state = result.state!;
    }
    expect(isWon(state)).toBe(true);
    expect(state.moves).toBe(7);
    expect(nextOptimalMove(state)).toBeNull();
  });

  it("finds a shortest continuation after a wasted move", () => {
    let state = createInitialState(3);
    // Waste a move: smallest to peg 2 instead of the optimal peg 3 for odd n.
    state = applyMove(state, 0, 1).state!;
    const remaining = remainingOptimalMoves(state);
    expect(remaining).toBeGreaterThan(6);
    const path = optimalPath(state);
    expect(path).toHaveLength(remaining);
    for (const move of path) {
      state = applyMove(state, move.from, move.to).state!;
    }
    expect(isWon(state)).toBe(true);
  });
});
