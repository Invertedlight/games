import { describe, expect, it } from "vitest";
import {
  applyFreeCellAutoMoves,
  applyFreeCellMove,
  dealFreeCell,
  freeCellWon,
  isSafeFoundationMove,
  playFreeCellMove,
  supermoveLimit,
  type FreeCellState,
} from "../src/engine/freecell";
import { card } from "./helpers";
import type { Rank, Suit } from "../src/engine/cards";

function blank(autoMove = false): FreeCellState {
  return {
    game: "freecell",
    seed: 1,
    tableau: Array.from({ length: 8 }, () => []),
    freeCells: [null, null, null, null],
    foundations: [[], [], [], []],
    moves: 0,
    won: false,
    autoMove,
  };
}

describe("FreeCell deal", () => {
  it("deals all 52 cards face up across eight columns", () => {
    const state = dealFreeCell(true, 5);
    expect(state.tableau).toHaveLength(8);
    state.tableau.forEach((pile, col) => {
      expect(pile).toHaveLength(col < 4 ? 7 : 6);
      expect(pile.every((item) => item.faceUp)).toBe(true);
    });
    expect(state.tableau.flat()).toHaveLength(52);
    expect(state.freeCells).toEqual([null, null, null, null]);
  });
});

describe("FreeCell moves", () => {
  it("moves a single card onto an alternating descending tableau card", () => {
    const state = blank();
    state.tableau[0] = [card("hearts", 8)];
    state.tableau[1] = [card("spades", 7)];
    const next = applyFreeCellMove(state, {
      from: { pile: "tableau", col: 1, index: 0 },
      to: { pile: "tableau", col: 0 },
    });
    expect(next!.tableau[0].map((item) => item.rank)).toEqual([8, 7]);
  });

  it("rejects a same-color tableau build", () => {
    const state = blank();
    state.tableau[0] = [card("hearts", 8)];
    state.tableau[1] = [card("diamonds", 7)];
    expect(
      applyFreeCellMove(state, {
        from: { pile: "tableau", col: 1, index: 0 },
        to: { pile: "tableau", col: 0 },
      }),
    ).toBeNull();
  });

  it("places one card in an empty free cell and refuses a second", () => {
    const state = blank();
    state.tableau[0] = [card("clubs", 4)];
    const next = applyFreeCellMove(state, {
      from: { pile: "tableau", col: 0, index: 0 },
      to: { pile: "freecell", index: 0 },
    });
    expect(next!.freeCells[0]?.rank).toBe(4);
    next!.tableau[1] = [card("hearts", 9)];
    expect(
      applyFreeCellMove(next!, {
        from: { pile: "tableau", col: 1, index: 0 },
        to: { pile: "freecell", index: 0 },
      }),
    ).toBeNull();
  });

  it("builds foundations by suit from ace to king", () => {
    const state = blank();
    state.tableau[0] = [card("diamonds", 1)];
    const ace = applyFreeCellMove(state, {
      from: { pile: "tableau", col: 0, index: 0 },
      to: { pile: "foundation", index: 2 },
    });
    expect(ace!.foundations[2]).toHaveLength(1);
    ace!.tableau[1] = [card("diamonds", 3)];
    expect(
      applyFreeCellMove(ace!, {
        from: { pile: "tableau", col: 1, index: 0 },
        to: { pile: "foundation", index: 2 },
      }),
    ).toBeNull();
  });
});

describe("FreeCell supermoves", () => {
  it("computes capacity as (1 + empty free cells) * 2^empty non-target columns", () => {
    const state = blank();
    for (let col = 0; col < 8; col++) state.tableau[col] = [card("spades", 13)];
    expect(supermoveLimit(state, 0)).toBe(5);

    state.freeCells = [card("hearts", 2), null, null, null];
    expect(supermoveLimit(state, 0)).toBe(4);

    state.tableau[7] = [];
    expect(supermoveLimit(state, 0)).toBe(8);
    expect(supermoveLimit(state, 7)).toBe(4);
  });

  it("allows a sequence within capacity and rejects one that is too long", () => {
    const state = blank();
    for (let col = 2; col < 8; col++) state.tableau[col] = [card("clubs", 13)];
    state.freeCells = [card("spades", 1), card("hearts", 1), card("diamonds", 1), card("clubs", 2)];
    state.tableau[0] = [card("clubs", 8), card("hearts", 7), card("spades", 6)];
    state.tableau[1] = [card("diamonds", 9)];
    state.tableau[2] = [card("hearts", 8), card("clubs", 7)];
    state.tableau[3] = [card("spades", 9)];
    expect(supermoveLimit(state, 1)).toBe(1);
    expect(
      applyFreeCellMove(state, {
        from: { pile: "tableau", col: 0, index: 0 },
        to: { pile: "tableau", col: 1 },
      }),
    ).toBeNull();

    state.freeCells[3] = null;
    expect(supermoveLimit(state, 1)).toBe(2);
    expect(
      applyFreeCellMove(state, {
        from: { pile: "tableau", col: 0, index: 0 },
        to: { pile: "tableau", col: 1 },
      }),
    ).toBeNull();

    const shorter = applyFreeCellMove(state, {
      from: { pile: "tableau", col: 2, index: 0 },
      to: { pile: "tableau", col: 3 },
    });
    expect(shorter).not.toBeNull();
    expect(shorter!.tableau[3].map((item) => item.rank)).toEqual([9, 8, 7]);
  });

  it("does not count the destination column as empty storage", () => {
    const state = blank();
    for (let col = 1; col < 7; col++) state.tableau[col] = [card("spades", 10)];
    state.tableau[7] = [];
    state.freeCells = [card("hearts", 3), card("hearts", 4), card("hearts", 5), card("hearts", 6)];
    state.tableau[0] = [card("clubs", 9), card("hearts", 8)];
    expect(supermoveLimit(state, 7)).toBe(1);
    expect(
      applyFreeCellMove(state, {
        from: { pile: "tableau", col: 0, index: 0 },
        to: { pile: "tableau", col: 7 },
      }),
    ).toBeNull();
  });
});

describe("FreeCell auto-move, undo, and win", () => {
  it("auto-moves aces and safe cards when enabled", () => {
    const state = blank(true);
    state.tableau[0] = [card("spades", 1)];
    state.tableau[1] = [card("hearts", 2)];
    const next = applyFreeCellAutoMoves(state);
    expect(next.foundations[0].map((item) => item.rank)).toEqual([1]);
    expect(next.tableau[0]).toHaveLength(0);
  });

  it("does not auto-move an unsafe mid-rank card", () => {
    const state = blank(true);
    state.foundations[0] = [card("spades", 1), card("spades", 2), card("spades", 3), card("spades", 4)];
    state.tableau[0] = [card("spades", 5)];
    expect(isSafeFoundationMove(state, card("spades", 5))).toBe(false);
    const next = applyFreeCellAutoMoves(state);
    expect(next.tableau[0]).toHaveLength(1);
  });

  it("leaves auto-move off when the setting is disabled", () => {
    const state = blank(false);
    state.tableau[0] = [card("clubs", 1)];
    const moved = playFreeCellMove(state, {
      from: { pile: "tableau", col: 0, index: 0 },
      to: { pile: "freecell", index: 0 },
    });
    expect(moved!.freeCells[0]?.rank).toBe(1);
    expect(moved!.foundations[3]).toHaveLength(0);
  });

  it("restores a snapshot for undo", () => {
    const start = dealFreeCell(false, 8);
    const snapshot = structuredClone(start);
    const next = applyFreeCellMove(start, {
      from: { pile: "tableau", col: 0, index: 6 },
      to: { pile: "freecell", index: 0 },
    });
    expect(next).not.toBeNull();
    expect(start.tableau[0]).toHaveLength(snapshot.tableau[0].length);
    expect(start.freeCells[0]).toBeNull();
  });

  it("detects a win when every foundation is complete", () => {
    const state = blank();
    const suits: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
    state.foundations = suits.map((suit) =>
      Array.from({ length: 13 }, (_, i) => card(suit, (i + 1) as Rank)),
    );
    expect(freeCellWon(state)).toBe(true);
    state.foundations[3].pop();
    expect(freeCellWon(state)).toBe(false);
  });
});
