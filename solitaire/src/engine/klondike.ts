import {
  clonePile,
  foundationIndex,
  isAlternatingDescending,
  oppositeColor,
  randomSeed,
  shuffle,
  standardDeck,
  SUITS,
  type Card,
  type Suit,
} from "./cards";

export interface KlondikeState {
  game: "klondike";
  drawCount: 1 | 3;
  seed: number;
  tableau: Card[][];
  foundations: Card[][];
  stock: Card[];
  waste: Card[];
  moves: number;
  won: boolean;
}

export type KlondikeSource =
  | { pile: "waste" }
  | { pile: "tableau"; col: number; index: number }
  | { pile: "foundation"; index: number };

export type KlondikeTarget =
  | { pile: "tableau"; col: number }
  | { pile: "foundation"; index: number };

export interface KlondikeMove {
  from: KlondikeSource;
  to: KlondikeTarget;
}

function emptyFoundations(): Card[][] {
  return [[], [], [], []];
}

export function cloneKlondike(state: KlondikeState): KlondikeState {
  return {
    ...state,
    tableau: state.tableau.map(clonePile),
    foundations: state.foundations.map(clonePile),
    stock: clonePile(state.stock),
    waste: clonePile(state.waste),
  };
}

export function dealKlondike(drawCount: 1 | 3, seed = randomSeed()): KlondikeState {
  const deck = shuffle(standardDeck(), seed);
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);
  for (let col = 0; col < 7; col++) {
    for (let i = 0; i <= col; i++) {
      const card = deck.pop()!;
      card.faceUp = i === col;
      tableau[col].push(card);
    }
  }
  return {
    game: "klondike",
    drawCount,
    seed,
    tableau,
    foundations: emptyFoundations(),
    stock: deck.map((card) => ({ ...card, faceUp: false })),
    waste: [],
    moves: 0,
    won: false,
  };
}

export function klondikeWon(state: KlondikeState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

function top(pile: Card[]): Card | undefined {
  return pile[pile.length - 1];
}

export function canPlaceOnKlondikeTableau(moving: Card, dest: Card | undefined): boolean {
  if (!moving.faceUp) return false;
  if (!dest) return moving.rank === 13;
  return dest.faceUp && dest.rank === moving.rank + 1 && oppositeColor(dest.suit, moving.suit);
}

export function canPlaceOnFoundation(card: Card, foundation: Card[], suit?: Suit): boolean {
  if (!card.faceUp) return false;
  if (suit && card.suit !== suit) return false;
  if (foundation.length === 0) return card.rank === 1;
  const dest = foundation[foundation.length - 1];
  return dest.suit === card.suit && card.rank === dest.rank + 1;
}

export function klondikeStack(state: KlondikeState, col: number, index: number): Card[] | null {
  const pile = state.tableau[col];
  if (!pile || index < 0 || index >= pile.length) return null;
  const stack = pile.slice(index);
  return isAlternatingDescending(stack) ? stack : null;
}

function flipTableauTop(pile: Card[]): void {
  const card = top(pile);
  if (card && !card.faceUp) card.faceUp = true;
}

export function drawKlondike(state: KlondikeState): KlondikeState | null {
  if (state.won) return null;
  const next = cloneKlondike(state);
  if (next.stock.length === 0) {
    if (next.waste.length === 0) return null;
    next.stock = next.waste.reverse().map((card) => ({ ...card, faceUp: false }));
    next.waste = [];
    next.moves += 1;
    return next;
  }
  const count = Math.min(next.drawCount, next.stock.length);
  for (let i = 0; i < count; i++) {
    const card = next.stock.pop()!;
    card.faceUp = true;
    next.waste.push(card);
  }
  next.moves += 1;
  return next;
}

function takeFromSource(state: KlondikeState, from: KlondikeSource): Card[] | null {
  if (from.pile === "waste") {
    const card = top(state.waste);
    return card ? [card] : null;
  }
  if (from.pile === "foundation") {
    const card = top(state.foundations[from.index] ?? []);
    return card ? [card] : null;
  }
  return klondikeStack(state, from.col, from.index);
}

function removeFromSource(state: KlondikeState, from: KlondikeSource, count: number): void {
  if (from.pile === "waste") {
    state.waste.pop();
    return;
  }
  if (from.pile === "foundation") {
    state.foundations[from.index].pop();
    return;
  }
  state.tableau[from.col].splice(from.index, count);
  flipTableauTop(state.tableau[from.col]);
}

export function applyKlondikeMove(state: KlondikeState, move: KlondikeMove): KlondikeState | null {
  if (state.won) return null;
  const moving = takeFromSource(state, move.from);
  if (!moving || moving.length === 0) return null;

  if (move.to.pile === "foundation") {
    if (moving.length !== 1) return null;
    const foundation = state.foundations[move.to.index];
    if (!foundation) return null;
    const expectedSuit = SUITS[move.to.index];
    if (!canPlaceOnFoundation(moving[0], foundation, expectedSuit)) return null;
  } else {
    if (move.from.pile === "tableau" && move.from.col === move.to.col) return null;
    const destPile = state.tableau[move.to.col];
    if (!destPile) return null;
    if (!canPlaceOnKlondikeTableau(moving[0], top(destPile))) return null;
  }

  const next = cloneKlondike(state);
  const taken = takeFromSource(next, move.from)!;
  removeFromSource(next, move.from, taken.length);
  if (move.to.pile === "foundation") {
    next.foundations[move.to.index].push(taken[0]);
  } else {
    next.tableau[move.to.col].push(...taken);
  }
  next.moves += 1;
  next.won = klondikeWon(next);
  return next;
}

export function klondikeFoundationTarget(state: KlondikeState, card: Card): number | null {
  const index = foundationIndex(card.suit);
  return canPlaceOnFoundation(card, state.foundations[index], card.suit) ? index : null;
}

export function canAutoCompleteKlondike(state: KlondikeState): boolean {
  if (state.won) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableau.every((pile) => pile.every((card) => card.faceUp));
}

export function autoCompleteKlondikeStep(state: KlondikeState): KlondikeState | null {
  if (!canAutoCompleteKlondike(state) && !allFaceUpReady(state)) return null;
  for (let col = 0; col < 7; col++) {
    const card = top(state.tableau[col]);
    if (!card) continue;
    const foundation = klondikeFoundationTarget(state, card);
    if (foundation !== null) {
      return applyKlondikeMove(state, {
        from: { pile: "tableau", col, index: state.tableau[col].length - 1 },
        to: { pile: "foundation", index: foundation },
      });
    }
  }
  return null;
}

function allFaceUpReady(state: KlondikeState): boolean {
  return (
    state.stock.length === 0 &&
    state.waste.length === 0 &&
    state.tableau.every((pile) => pile.every((card) => card.faceUp))
  );
}

export function autoCompleteKlondike(state: KlondikeState): KlondikeState | null {
  if (!canAutoCompleteKlondike(state)) return null;
  let current = state;
  for (let i = 0; i < 60; i++) {
    const step = autoCompleteKlondikeStep(current);
    if (!step) break;
    current = step;
    if (current.won) return current;
  }
  return current === state ? null : current;
}

export function listKlondikeMoves(state: KlondikeState): KlondikeMove[] {
  const moves: KlondikeMove[] = [];
  const sources: KlondikeSource[] = [];
  if (state.waste.length) sources.push({ pile: "waste" });
  for (let i = 0; i < 4; i++) {
    if (state.foundations[i].length) sources.push({ pile: "foundation", index: i });
  }
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    for (let index = 0; index < pile.length; index++) {
      if (klondikeStack(state, col, index)) sources.push({ pile: "tableau", col, index });
    }
  }

  for (const from of sources) {
    const moving = takeFromSource(state, from);
    if (!moving) continue;
    if (moving.length === 1) {
      const foundation = klondikeFoundationTarget(state, moving[0]);
      if (foundation !== null) moves.push({ from, to: { pile: "foundation", index: foundation } });
    }
    for (let col = 0; col < 7; col++) {
      if (from.pile === "tableau" && from.col === col) continue;
      if (canPlaceOnKlondikeTableau(moving[0], top(state.tableau[col]))) {
        moves.push({ from, to: { pile: "tableau", col } });
      }
    }
  }
  return moves;
}

export function hintKlondike(state: KlondikeState): KlondikeMove | "draw" | null {
  const moves = listKlondikeMoves(state);
  const foundation = moves.find((move) => move.to.pile === "foundation");
  if (foundation) return foundation;
  const revealing = moves.find((move) => {
    if (move.from.pile !== "tableau" || move.to.pile !== "tableau") return false;
    const below = state.tableau[move.from.col][move.from.index - 1];
    return Boolean(below && !below.faceUp);
  });
  if (revealing) return revealing;
  const useful = moves.find((move) => move.from.pile === "waste" || move.from.pile === "tableau");
  if (useful) return useful;
  if (state.stock.length > 0 || state.waste.length > 0) return "draw";
  return moves[0] ?? null;
}

export function bestKlondikeDestination(
  state: KlondikeState,
  from: KlondikeSource,
): KlondikeTarget | null {
  const moving = takeFromSource(state, from);
  if (!moving) return null;
  if (moving.length === 1) {
    const foundation = klondikeFoundationTarget(state, moving[0]);
    if (foundation !== null) return { pile: "foundation", index: foundation };
  }
  let empty: number | null = null;
  for (let col = 0; col < 7; col++) {
    if (from.pile === "tableau" && from.col === col) continue;
    const dest = top(state.tableau[col]);
    if (!canPlaceOnKlondikeTableau(moving[0], dest)) continue;
    if (dest) return { pile: "tableau", col };
    if (empty === null) empty = col;
  }
  if (empty !== null && !(from.pile === "tableau" && from.index === 0)) {
    return { pile: "tableau", col: empty };
  }
  if (empty !== null && from.pile !== "tableau") return { pile: "tableau", col: empty };
  return null;
}
