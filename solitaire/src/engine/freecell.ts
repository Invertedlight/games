import {
  cloneCard,
  clonePile,
  foundationIndex,
  isAlternatingDescending,
  oppositeColor,
  randomSeed,
  shuffle,
  standardDeck,
  SUITS,
  type Card,
} from "./cards";

export interface FreeCellState {
  game: "freecell";
  seed: number;
  tableau: Card[][];
  freeCells: (Card | null)[];
  foundations: Card[][];
  moves: number;
  won: boolean;
  autoMove: boolean;
}

export type FreeCellSource =
  | { pile: "tableau"; col: number; index: number }
  | { pile: "freecell"; index: number }
  | { pile: "foundation"; index: number };

export type FreeCellTarget =
  | { pile: "tableau"; col: number }
  | { pile: "freecell"; index: number }
  | { pile: "foundation"; index: number };

export interface FreeCellMove {
  from: FreeCellSource;
  to: FreeCellTarget;
}

function top(pile: Card[]): Card | undefined {
  return pile[pile.length - 1];
}

export function cloneFreeCell(state: FreeCellState): FreeCellState {
  return {
    ...state,
    tableau: state.tableau.map(clonePile),
    freeCells: state.freeCells.map((card) => (card ? cloneCard(card) : null)),
    foundations: state.foundations.map(clonePile),
  };
}

export function dealFreeCell(autoMove = true, seed = randomSeed()): FreeCellState {
  const deck = shuffle(standardDeck(), seed).map((card) => ({ ...card, faceUp: true }));
  const tableau: Card[][] = Array.from({ length: 8 }, () => []);
  let i = 0;
  for (let col = 0; col < 8; col++) {
    const count = col < 4 ? 7 : 6;
    for (let n = 0; n < count; n++) tableau[col].push(deck[i++]);
  }
  return {
    game: "freecell",
    seed,
    tableau,
    freeCells: [null, null, null, null],
    foundations: [[], [], [], []],
    moves: 0,
    won: false,
    autoMove,
  };
}

export function freeCellWon(state: FreeCellState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

export function emptyFreeCells(state: FreeCellState): number {
  return state.freeCells.filter((card) => card === null).length;
}

export function emptyTableauColumns(state: FreeCellState, exceptCol?: number): number {
  return state.tableau.filter((pile, col) => pile.length === 0 && col !== exceptCol).length;
}

export function supermoveLimit(state: FreeCellState, destCol?: number): number {
  const emptyCols =
    destCol === undefined
      ? emptyTableauColumns(state)
      : emptyTableauColumns(state, state.tableau[destCol]?.length === 0 ? destCol : undefined);
  return (1 + emptyFreeCells(state)) * 2 ** emptyCols;
}

export function freeCellStack(state: FreeCellState, col: number, index: number): Card[] | null {
  const pile = state.tableau[col];
  if (!pile || index < 0 || index >= pile.length) return null;
  const stack = pile.slice(index);
  return isAlternatingDescending(stack) ? stack : null;
}

export function canPlaceOnFreeCellTableau(moving: Card, dest: Card | undefined): boolean {
  if (!dest) return true;
  return dest.rank === moving.rank + 1 && oppositeColor(dest.suit, moving.suit);
}

export function canPlaceOnFreeCellFoundation(card: Card, foundation: Card[], suitIndex: number): boolean {
  if (SUITS[suitIndex] !== card.suit) return false;
  if (foundation.length === 0) return card.rank === 1;
  const dest = foundation[foundation.length - 1];
  return dest.suit === card.suit && card.rank === dest.rank + 1;
}

function sourceCards(state: FreeCellState, from: FreeCellSource): Card[] | null {
  if (from.pile === "freecell") {
    const card = state.freeCells[from.index];
    return card ? [card] : null;
  }
  if (from.pile === "foundation") {
    const card = top(state.foundations[from.index] ?? []);
    return card ? [card] : null;
  }
  return freeCellStack(state, from.col, from.index);
}

function removeSource(state: FreeCellState, from: FreeCellSource, count: number): void {
  if (from.pile === "freecell") {
    state.freeCells[from.index] = null;
    return;
  }
  if (from.pile === "foundation") {
    state.foundations[from.index].pop();
    return;
  }
  state.tableau[from.col].splice(from.index, count);
}

export function applyFreeCellMove(state: FreeCellState, move: FreeCellMove): FreeCellState | null {
  if (state.won) return null;
  const moving = sourceCards(state, move.from);
  if (!moving || moving.length === 0) return null;

  if (move.to.pile === "freecell") {
    if (moving.length !== 1) return null;
    if (state.freeCells[move.to.index]) return null;
  } else if (move.to.pile === "foundation") {
    if (moving.length !== 1) return null;
    if (!canPlaceOnFreeCellFoundation(moving[0], state.foundations[move.to.index] ?? [], move.to.index)) {
      return null;
    }
  } else {
    if (move.from.pile === "tableau" && move.from.col === move.to.col) return null;
    const dest = state.tableau[move.to.col];
    if (!dest) return null;
    if (!canPlaceOnFreeCellTableau(moving[0], top(dest))) return null;
    if (moving.length > supermoveLimit(state, move.to.col)) return null;
  }

  const next = cloneFreeCell(state);
  const taken = sourceCards(next, move.from)!;
  removeSource(next, move.from, taken.length);
  if (move.to.pile === "freecell") next.freeCells[move.to.index] = taken[0];
  else if (move.to.pile === "foundation") next.foundations[move.to.index].push(taken[0]);
  else next.tableau[move.to.col].push(...taken);
  next.moves += 1;
  next.won = freeCellWon(next);
  return next;
}

export function isSafeFoundationMove(state: FreeCellState, card: Card): boolean {
  const foundation = state.foundations[foundationIndex(card.suit)];
  if (!canPlaceOnFreeCellFoundation(card, foundation, foundationIndex(card.suit))) return false;
  if (card.rank <= 2) return true;
  const oppositeSuits = card.suit === "hearts" || card.suit === "diamonds" ? (["spades", "clubs"] as const) : (["hearts", "diamonds"] as const);
  return oppositeSuits.every((suit) => state.foundations[foundationIndex(suit)].length >= card.rank - 1);
}

function autoMoveOnce(state: FreeCellState): FreeCellState | null {
  for (let i = 0; i < 4; i++) {
    const card = state.freeCells[i];
    if (card && isSafeFoundationMove(state, card)) {
      return applyFreeCellMove(state, {
        from: { pile: "freecell", index: i },
        to: { pile: "foundation", index: foundationIndex(card.suit) },
      });
    }
  }
  for (let col = 0; col < 8; col++) {
    const card = top(state.tableau[col]);
    if (card && isSafeFoundationMove(state, card)) {
      return applyFreeCellMove(state, {
        from: { pile: "tableau", col, index: state.tableau[col].length - 1 },
        to: { pile: "foundation", index: foundationIndex(card.suit) },
      });
    }
  }
  return null;
}

export function applyFreeCellAutoMoves(state: FreeCellState, countMoves = true): FreeCellState {
  if (!state.autoMove) return state;
  let current = state;
  const startMoves = state.moves;
  for (let i = 0; i < 52; i++) {
    const next = autoMoveOnce(current);
    if (!next) break;
    current = next;
  }
  if (!countMoves) current = { ...current, moves: startMoves };
  return current;
}

export function playFreeCellMove(state: FreeCellState, move: FreeCellMove): FreeCellState | null {
  const next = applyFreeCellMove(state, move);
  if (!next) return null;
  return applyFreeCellAutoMoves(next);
}

export function listFreeCellMoves(state: FreeCellState): FreeCellMove[] {
  const moves: FreeCellMove[] = [];
  const sources: FreeCellSource[] = [];
  for (let i = 0; i < 4; i++) {
    if (state.freeCells[i]) sources.push({ pile: "freecell", index: i });
    if (state.foundations[i].length) sources.push({ pile: "foundation", index: i });
  }
  for (let col = 0; col < 8; col++) {
    for (let index = 0; index < state.tableau[col].length; index++) {
      if (freeCellStack(state, col, index)) sources.push({ pile: "tableau", col, index });
    }
  }

  for (const from of sources) {
    const moving = sourceCards(state, from);
    if (!moving) continue;
    if (moving.length === 1) {
      const foundation = foundationIndex(moving[0].suit);
      if (canPlaceOnFreeCellFoundation(moving[0], state.foundations[foundation], foundation)) {
        moves.push({ from, to: { pile: "foundation", index: foundation } });
      }
      for (let i = 0; i < 4; i++) {
        if (!state.freeCells[i]) moves.push({ from, to: { pile: "freecell", index: i } });
      }
    }
    for (let col = 0; col < 8; col++) {
      if (from.pile === "tableau" && from.col === col) continue;
      if (!canPlaceOnFreeCellTableau(moving[0], top(state.tableau[col]))) continue;
      if (moving.length > supermoveLimit(state, col)) continue;
      moves.push({ from, to: { pile: "tableau", col } });
    }
  }
  return moves;
}

export function hintFreeCell(state: FreeCellState): FreeCellMove | null {
  const moves = listFreeCellMoves(state);
  const foundation = moves.find((move) => move.to.pile === "foundation");
  if (foundation) return foundation;
  const build = moves.find((move) => move.to.pile === "tableau" && state.tableau[move.to.col].length > 0);
  if (build) return build;
  return moves.find((move) => move.to.pile === "tableau") ?? moves[0] ?? null;
}

export function bestFreeCellDestination(state: FreeCellState, from: FreeCellSource): FreeCellTarget | null {
  const moving = sourceCards(state, from);
  if (!moving) return null;
  if (moving.length === 1) {
    const foundation = foundationIndex(moving[0].suit);
    if (canPlaceOnFreeCellFoundation(moving[0], state.foundations[foundation], foundation)) {
      return { pile: "foundation", index: foundation };
    }
  }
  let empty: number | null = null;
  for (let col = 0; col < 8; col++) {
    if (from.pile === "tableau" && from.col === col) continue;
    if (!canPlaceOnFreeCellTableau(moving[0], top(state.tableau[col]))) continue;
    if (moving.length > supermoveLimit(state, col)) continue;
    if (state.tableau[col].length > 0) return { pile: "tableau", col };
    if (empty === null) empty = col;
  }
  if (empty !== null && !(from.pile === "tableau" && from.index === 0 && moving.length === state.tableau[from.col].length)) {
    return { pile: "tableau", col: empty };
  }
  if (moving.length === 1) {
    const cell = state.freeCells.findIndex((card) => card === null);
    if (cell >= 0 && from.pile !== "freecell") return { pile: "freecell", index: cell };
  }
  return empty !== null ? { pile: "tableau", col: empty } : null;
}

export function setFreeCellAutoMove(state: FreeCellState, autoMove: boolean): FreeCellState {
  const next = cloneFreeCell(state);
  next.autoMove = autoMove;
  return autoMove ? applyFreeCellAutoMoves(next) : next;
}
