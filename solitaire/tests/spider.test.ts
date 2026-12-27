import { describe, expect, it } from "vitest";
import {
  applySpiderMove,
  canDealSpider,
  collectSpiderRuns,
  dealSpider,
  dealSpiderStock,
  spiderWon,
  type SpiderState,
} from "../src/engine/spider";
import { card, run } from "./helpers";
import type { Rank } from "../src/engine/cards";

function blank(suitMode: 1 | 2 | 4 = 1): SpiderState {
  return {
    game: "spider",
    suitMode,
    seed: 1,
    tableau: Array.from({ length: 10 }, () => []),
    stock: [],
    foundations: [],
    moves: 0,
    won: false,
  };
}

describe("Spider deal", () => {
  it("deals 54 cards: six to the first four columns and five to the rest", () => {
    const state = dealSpider(1, 11);
    expect(state.tableau).toHaveLength(10);
    state.tableau.forEach((pile, col) => {
      expect(pile).toHaveLength(col < 4 ? 6 : 5);
      pile.forEach((item, index) => {
        expect(item.faceUp).toBe(index === pile.length - 1);
      });
    });
    expect(state.stock).toHaveLength(50);
    expect(state.tableau.flat().length + state.stock.length).toBe(104);
  });

  it("builds one-suit, two-suit, and four-suit decks", () => {
    const one = dealSpider(1, 3);
    const two = dealSpider(2, 3);
    const four = dealSpider(4, 3);
    const suits = (state: SpiderState) => new Set([...state.tableau.flat(), ...state.stock].map((item) => item.suit));
    expect(suits(one)).toEqual(new Set(["spades"]));
    expect(suits(two)).toEqual(new Set(["spades", "hearts"]));
    expect(suits(four).size).toBe(4);
  });
});

describe("Spider sequences and moves", () => {
  it("moves a same-suit descending sequence together", () => {
    const state = blank();
    state.tableau[0] = [card("spades", 9), card("spades", 8), card("spades", 7)];
    state.tableau[1] = [card("hearts", 10)];
    const next = applySpiderMove(state, { fromCol: 0, index: 0, toCol: 1 });
    expect(next).not.toBeNull();
    expect(next!.tableau[1].map((item) => item.rank)).toEqual([10, 9, 8, 7]);
    expect(next!.tableau[0]).toHaveLength(0);
  });

  it("refuses to move a mixed-suit descending run as a group", () => {
    const state = blank(2);
    state.tableau[0] = [card("spades", 9), card("hearts", 8)];
    state.tableau[1] = [card("clubs", 9)];
    expect(applySpiderMove(state, { fromCol: 0, index: 0, toCol: 1 })).toBeNull();
    const single = applySpiderMove(state, { fromCol: 0, index: 1, toCol: 1 });
    expect(single).not.toBeNull();
    expect(single!.tableau[1].map((item) => `${item.suit}${item.rank}`)).toEqual(["clubs9", "hearts8"]);
  });

  it("allows any suit when placing onto the next higher rank", () => {
    const state = blank(4);
    state.tableau[0] = [card("diamonds", 6)];
    state.tableau[1] = [card("spades", 7)];
    expect(applySpiderMove(state, { fromCol: 0, index: 0, toCol: 1 })).not.toBeNull();
  });

  it("rejects a placement that is not one rank higher", () => {
    const state = blank();
    state.tableau[0] = [card("spades", 6)];
    state.tableau[1] = [card("spades", 8)];
    expect(applySpiderMove(state, { fromCol: 0, index: 0, toCol: 1 })).toBeNull();
  });

  it("allows any card onto an empty column and flips the revealed card", () => {
    const state = blank();
    state.tableau[0] = [card("hearts", 4, false), card("spades", 2)];
    const next = applySpiderMove(state, { fromCol: 0, index: 1, toCol: 3 });
    expect(next!.tableau[3][0].rank).toBe(2);
    expect(next!.tableau[0][0].faceUp).toBe(true);
  });
});

describe("Spider stock and completed runs", () => {
  it("deals one face-up card to each column when no column is empty", () => {
    const state = blank();
    for (let col = 0; col < 10; col++) state.tableau[col] = [card("spades", 5)];
    state.stock = Array.from({ length: 10 }, (_, i) => card("spades", ((i % 13) + 1) as Rank, false, `stock-${i}`));
    const next = dealSpiderStock(state);
    expect("error" in next).toBe(false);
    if ("error" in next) return;
    expect(next.stock).toHaveLength(0);
    next.tableau.forEach((pile) => {
      expect(pile).toHaveLength(2);
      expect(pile[1].faceUp).toBe(true);
    });
  });

  it("blocks a stock deal while any column is empty", () => {
    const state = blank();
    for (let col = 0; col < 9; col++) state.tableau[col] = [card("spades", 5)];
    state.stock = Array.from({ length: 10 }, (_, i) => card("hearts", 1, false, `stock-${i}`));
    expect(canDealSpider(state).ok).toBe(false);
    const result = dealSpiderStock(state);
    expect(result).toEqual({ error: "Fill every empty column before dealing from the stock." });
  });

  it("moves a completed king-to-ace same-suit run to a foundation", () => {
    const state = blank();
    state.tableau[0] = run("spades", 13, 2);
    state.tableau[1] = [card("spades", 1)];
    const next = applySpiderMove(state, { fromCol: 1, index: 0, toCol: 0 });
    expect(next).not.toBeNull();
    expect(next!.tableau[0]).toHaveLength(0);
    expect(next!.foundations).toHaveLength(1);
    expect(next!.foundations[0]).toHaveLength(13);
    expect(next!.foundations[0][0].rank).toBe(13);
    expect(next!.foundations[0][12].rank).toBe(1);
  });

  it("does not collect a mixed-suit king-to-ace run", () => {
    const state = blank(2);
    state.tableau[0] = [...run("spades", 13, 2), card("hearts", 1)];
    const next = collectSpiderRuns(state);
    expect(next.foundations).toHaveLength(0);
    expect(next.tableau[0]).toHaveLength(13);
  });

  it("detects a win after eight completed foundations", () => {
    const state = blank();
    expect(spiderWon(state)).toBe(false);
    state.foundations = Array.from({ length: 8 }, () => run("spades", 13, 1));
    expect(spiderWon(state)).toBe(true);
  });
});

describe("Spider undo", () => {
  it("keeps the prior tableau when a move is discarded", () => {
    const start = dealSpider(4, 21);
    const before = start.tableau.map((pile) => pile.map((item) => item.id).join(","));
    const moved = applySpiderMove(start, { fromCol: 0, index: 5, toCol: 1 });
    expect(start.tableau.map((pile) => pile.map((item) => item.id).join(","))).toEqual(before);
    if (moved) expect(moved.moves).toBe(1);
  });
});
