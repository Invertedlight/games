import { describe, expect, it } from "vitest";
import {
  applyKlondikeMove,
  autoCompleteKlondike,
  canAutoCompleteKlondike,
  dealKlondike,
  drawKlondike,
  klondikeWon,
  type KlondikeState,
} from "../src/engine/klondike";
import { card } from "./helpers";

function blank(drawCount: 1 | 3 = 1): KlondikeState {
  return {
    game: "klondike",
    drawCount,
    seed: 1,
    tableau: Array.from({ length: 7 }, () => []),
    foundations: [[], [], [], []],
    stock: [],
    waste: [],
    moves: 0,
    won: false,
  };
}

describe("Klondike deal", () => {
  it("deals seven tableau columns with the top card face up", () => {
    const state = dealKlondike(1, 42);
    expect(state.tableau).toHaveLength(7);
    state.tableau.forEach((pile, col) => {
      expect(pile).toHaveLength(col + 1);
      pile.forEach((item, index) => {
        expect(item.faceUp).toBe(index === pile.length - 1);
      });
    });
    expect(state.stock).toHaveLength(24);
    expect(state.waste).toHaveLength(0);
    expect(state.stock.every((item) => !item.faceUp)).toBe(true);
  });
});

describe("Klondike draw modes", () => {
  it("draws one card in Draw 1", () => {
    const dealt = dealKlondike(1, 7);
    const next = drawKlondike(dealt)!;
    expect(next.waste).toHaveLength(1);
    expect(next.stock).toHaveLength(23);
    expect(next.waste[0].faceUp).toBe(true);
    expect(next.moves).toBe(1);
  });

  it("draws three cards in Draw 3", () => {
    const dealt = dealKlondike(3, 7);
    const next = drawKlondike(dealt)!;
    expect(next.waste).toHaveLength(3);
    expect(next.stock).toHaveLength(21);
  });

  it("draws the remaining cards when fewer than the draw count remain", () => {
    const state = blank(3);
    state.stock = [card("clubs", 2, false), card("clubs", 3, false)];
    const next = drawKlondike(state)!;
    expect(next.waste).toHaveLength(2);
    expect(next.stock).toHaveLength(0);
  });

  it("recycles the waste back to stock with unlimited passes", () => {
    let state = blank(1);
    state.stock = [card("hearts", 5, false), card("spades", 9, false)];
    state = drawKlondike(state)!;
    state = drawKlondike(state)!;
    expect(state.stock).toHaveLength(0);
    expect(state.waste.map((item) => item.rank)).toEqual([9, 5]);
    const recycled = drawKlondike(state)!;
    expect(recycled.waste).toHaveLength(0);
    expect(recycled.stock).toHaveLength(2);
    expect(recycled.stock.every((item) => !item.faceUp)).toBe(true);
    const again = drawKlondike(recycled)!;
    expect(again.waste).toHaveLength(1);
  });
});

describe("Klondike moves", () => {
  it("allows an alternating descending tableau build", () => {
    const state = blank();
    state.tableau[0] = [card("hearts", 7)];
    state.tableau[1] = [card("spades", 6)];
    const next = applyKlondikeMove(state, {
      from: { pile: "tableau", col: 1, index: 0 },
      to: { pile: "tableau", col: 0 },
    });
    expect(next).not.toBeNull();
    expect(next!.tableau[0].map((item) => item.rank)).toEqual([7, 6]);
    expect(next!.tableau[1]).toHaveLength(0);
  });

  it("rejects same-color or non-descending tableau builds", () => {
    const state = blank();
    state.tableau[0] = [card("hearts", 7)];
    state.tableau[1] = [card("diamonds", 6)];
    state.tableau[2] = [card("spades", 5)];
    expect(
      applyKlondikeMove(state, {
        from: { pile: "tableau", col: 1, index: 0 },
        to: { pile: "tableau", col: 0 },
      }),
    ).toBeNull();
    expect(
      applyKlondikeMove(state, {
        from: { pile: "tableau", col: 2, index: 0 },
        to: { pile: "tableau", col: 0 },
      }),
    ).toBeNull();
  });

  it("allows only a king onto an empty tableau column", () => {
    const state = blank();
    state.tableau[0] = [card("clubs", 13)];
    state.tableau[1] = [card("hearts", 12)];
    expect(
      applyKlondikeMove(state, {
        from: { pile: "tableau", col: 0, index: 0 },
        to: { pile: "tableau", col: 2 },
      }),
    ).not.toBeNull();
    expect(
      applyKlondikeMove(state, {
        from: { pile: "tableau", col: 1, index: 0 },
        to: { pile: "tableau", col: 2 },
      }),
    ).toBeNull();
  });

  it("moves a face-up alternating sequence together and flips the revealed card", () => {
    const state = blank();
    state.tableau[0] = [card("clubs", 9, false), card("hearts", 8), card("spades", 7)];
    state.tableau[1] = [card("clubs", 9)];
    const next = applyKlondikeMove(state, {
      from: { pile: "tableau", col: 0, index: 1 },
      to: { pile: "tableau", col: 1 },
    });
    expect(next).not.toBeNull();
    expect(next!.tableau[1].map((item) => item.rank)).toEqual([9, 8, 7]);
    expect(next!.tableau[0]).toHaveLength(1);
    expect(next!.tableau[0][0].faceUp).toBe(true);
  });

  it("builds foundations from ace to king by suit", () => {
    const state = blank();
    state.waste = [card("hearts", 1)];
    const ace = applyKlondikeMove(state, {
      from: { pile: "waste" },
      to: { pile: "foundation", index: 1 },
    });
    expect(ace).not.toBeNull();
    expect(ace!.foundations[1]).toHaveLength(1);

    ace!.waste = [card("hearts", 2)];
    const two = applyKlondikeMove(ace!, {
      from: { pile: "waste" },
      to: { pile: "foundation", index: 1 },
    });
    expect(two!.foundations[1].map((item) => item.rank)).toEqual([1, 2]);

    two!.waste = [card("spades", 2)];
    expect(
      applyKlondikeMove(two!, {
        from: { pile: "waste" },
        to: { pile: "foundation", index: 1 },
      }),
    ).toBeNull();
  });

  it("plays only the top waste card", () => {
    const state = blank();
    state.waste = [card("clubs", 4), card("hearts", 1)];
    state.tableau[0] = [card("spades", 5)];
    const next = applyKlondikeMove(state, {
      from: { pile: "waste" },
      to: { pile: "foundation", index: 1 },
    });
    expect(next!.waste.map((item) => item.rank)).toEqual([4]);
    expect(next!.foundations[1][0].suit).toBe("hearts");
  });
});

describe("Klondike undo, autocomplete, and win", () => {
  it("restores the previous position from a snapshot", () => {
    const start = dealKlondike(1, 99);
    const drawn = drawKlondike(start)!;
    expect(drawn.waste).toHaveLength(1);
    expect(start.waste).toHaveLength(0);
    expect(start.stock).toHaveLength(24);
  });

  it("offers autocomplete only when every tableau card is face up and stock and waste are empty", () => {
    const state = blank();
    state.tableau[0] = [card("spades", 1)];
    expect(canAutoCompleteKlondike(state)).toBe(true);
    state.stock = [card("hearts", 2, false)];
    expect(canAutoCompleteKlondike(state)).toBe(false);
    state.stock = [];
    state.waste = [card("hearts", 2)];
    expect(canAutoCompleteKlondike(state)).toBe(false);
    state.waste = [];
    state.tableau[1] = [card("clubs", 4, false), card("hearts", 3)];
    expect(canAutoCompleteKlondike(state)).toBe(false);
  });

  it("auto-completes a cleared board onto the foundations", () => {
    const state = blank();
    state.foundations = [
      [card("spades", 1), card("spades", 2), card("spades", 3), card("spades", 4), card("spades", 5), card("spades", 6), card("spades", 7), card("spades", 8), card("spades", 9), card("spades", 10), card("spades", 11), card("spades", 12)],
      [card("hearts", 1), card("hearts", 2), card("hearts", 3), card("hearts", 4), card("hearts", 5), card("hearts", 6), card("hearts", 7), card("hearts", 8), card("hearts", 9), card("hearts", 10), card("hearts", 11), card("hearts", 12)],
      [card("diamonds", 1), card("diamonds", 2), card("diamonds", 3), card("diamonds", 4), card("diamonds", 5), card("diamonds", 6), card("diamonds", 7), card("diamonds", 8), card("diamonds", 9), card("diamonds", 10), card("diamonds", 11), card("diamonds", 12)],
      [card("clubs", 1), card("clubs", 2), card("clubs", 3), card("clubs", 4), card("clubs", 5), card("clubs", 6), card("clubs", 7), card("clubs", 8), card("clubs", 9), card("clubs", 10), card("clubs", 11), card("clubs", 12)],
    ];
    state.tableau[0] = [card("spades", 13)];
    state.tableau[1] = [card("hearts", 13)];
    state.tableau[2] = [card("diamonds", 13)];
    state.tableau[3] = [card("clubs", 13)];
    expect(canAutoCompleteKlondike(state)).toBe(true);
    const done = autoCompleteKlondike(state)!;
    expect(klondikeWon(done)).toBe(true);
    expect(done.won).toBe(true);
  });

  it("detects a win only when all four foundations hold thirteen cards", () => {
    const state = blank();
    expect(klondikeWon(state)).toBe(false);
    state.foundations = [
      Array.from({ length: 13 }, (_, i) => card("spades", (i + 1) as 1)),
      Array.from({ length: 13 }, (_, i) => card("hearts", (i + 1) as 1)),
      Array.from({ length: 13 }, (_, i) => card("diamonds", (i + 1) as 1)),
      Array.from({ length: 12 }, (_, i) => card("clubs", (i + 1) as 1)),
    ];
    expect(klondikeWon(state)).toBe(false);
    state.foundations[3].push(card("clubs", 13));
    expect(klondikeWon(state)).toBe(true);
  });
});
