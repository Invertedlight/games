import {
  clonePile,
  isSameSuitDescending,
  randomSeed,
  shuffle,
  spiderDeck,
  type Card,
} from "./cards";

export interface SpiderState {
  game: "spider";
  suitMode: 1 | 2 | 4;
  seed: number;
  tableau: Card[][];
  stock: Card[];
  foundations: Card[][];
  moves: number;
  won: boolean;
}

export interface SpiderMove {
  fromCol: number;
  index: number;
  toCol: number;
}

function top(pile: Card[]): Card | undefined {
  return pile[pile.length - 1];
}

export function cloneSpider(state: SpiderState): SpiderState {
  return {
    ...state,
    tableau: state.tableau.map(clonePile),
    stock: clonePile(state.stock),
    foundations: state.foundations.map(clonePile),
  };
}

export function dealSpider(suitMode: 1 | 2 | 4, seed = randomSeed()): SpiderState {
  const deck = shuffle(spiderDeck(suitMode), seed);
  const tableau: Card[][] = Array.from({ length: 10 }, () => []);
  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const card = deck.pop()!;
      card.faceUp = i === count - 1;
      tableau[col].push(card);
    }
  }
  return {
    game: "spider",
    suitMode,
    seed,
    tableau,
    stock: deck.map((card) => ({ ...card, faceUp: false })),
    foundations: [],
    moves: 0,
    won: false,
  };
}

export function spiderWon(state: SpiderState): boolean {
  return state.foundations.length === 8;
}

export function spiderStack(state: SpiderState, col: number, index: number): Card[] | null {
  const pile = state.tableau[col];
  if (!pile || index < 0 || index >= pile.length) return null;
  const stack = pile.slice(index);
  return isSameSuitDescending(stack) ? stack : null;
}

export function canPlaceOnSpider(moving: Card, dest: Card | undefined): boolean {
  if (!moving.faceUp) return false;
  if (!dest) return true;
  return dest.faceUp && dest.rank === moving.rank + 1;
}

function flipTop(pile: Card[]): void {
  const card = top(pile);
  if (card && !card.faceUp) card.faceUp = true;
}

export function completedSpiderRun(pile: Card[]): boolean {
  if (pile.length < 13) return false;
  const run = pile.slice(-13);
  if (!isSameSuitDescending(run)) return false;
  return run[0].rank === 13 && run[12].rank === 1;
}

export function collectSpiderRuns(state: SpiderState): SpiderState {
  const next = cloneSpider(state);
  let moved = true;
  while (moved) {
    moved = false;
    for (let col = 0; col < 10; col++) {
      if (!completedSpiderRun(next.tableau[col])) continue;
      const run = next.tableau[col].splice(-13, 13);
      next.foundations.push(run);
      flipTop(next.tableau[col]);
      moved = true;
    }
  }
  next.won = spiderWon(next);
  return next;
}

export function applySpiderMove(state: SpiderState, move: SpiderMove): SpiderState | null {
  if (state.won) return null;
  if (move.fromCol === move.toCol) return null;
  const stack = spiderStack(state, move.fromCol, move.index);
  if (!stack) return null;
  const dest = state.tableau[move.toCol];
  if (!dest) return null;
  if (!canPlaceOnSpider(stack[0], top(dest))) return null;

  const next = cloneSpider(state);
  const taken = next.tableau[move.fromCol].splice(move.index);
  next.tableau[move.toCol].push(...taken);
  flipTop(next.tableau[move.fromCol]);
  next.moves += 1;
  return collectSpiderRuns(next);
}

export function emptySpiderColumns(state: SpiderState): number[] {
  return state.tableau.flatMap((pile, col) => (pile.length === 0 ? [col] : []));
}

export function canDealSpider(state: SpiderState): { ok: boolean; reason?: string } {
  if (state.won) return { ok: false, reason: "This deal is already won." };
  if (state.stock.length < 10) return { ok: false, reason: "The stock is empty." };
  if (emptySpiderColumns(state).length > 0) {
    return { ok: false, reason: "Fill every empty column before dealing from the stock." };
  }
  return { ok: true };
}

export function dealSpiderStock(state: SpiderState): SpiderState | { error: string } {
  const check = canDealSpider(state);
  if (!check.ok) return { error: check.reason ?? "Cannot deal." };
  const next = cloneSpider(state);
  for (let col = 0; col < 10; col++) {
    const card = next.stock.pop()!;
    card.faceUp = true;
    next.tableau[col].push(card);
  }
  next.moves += 1;
  return collectSpiderRuns(next);
}

export function listSpiderMoves(state: SpiderState): SpiderMove[] {
  const moves: SpiderMove[] = [];
  for (let fromCol = 0; fromCol < 10; fromCol++) {
    const pile = state.tableau[fromCol];
    for (let index = 0; index < pile.length; index++) {
      const stack = spiderStack(state, fromCol, index);
      if (!stack) continue;
      for (let toCol = 0; toCol < 10; toCol++) {
        if (toCol === fromCol) continue;
        if (canPlaceOnSpider(stack[0], top(state.tableau[toCol]))) {
          moves.push({ fromCol, index, toCol });
        }
      }
    }
  }
  return moves;
}

export function hintSpider(state: SpiderState): SpiderMove | "deal" | null {
  const moves = listSpiderMoves(state);
  const completing = moves.find((move) => {
    const next = applySpiderMove(state, move);
    return Boolean(next && next.foundations.length > state.foundations.length);
  });
  if (completing) return completing;
  const sameSuit = moves.find((move) => {
    const dest = top(state.tableau[move.toCol]);
    const moving = state.tableau[move.fromCol][move.index];
    return Boolean(dest && dest.suit === moving.suit);
  });
  if (sameSuit) return sameSuit;
  const revealing = moves.find((move) => {
    const below = state.tableau[move.fromCol][move.index - 1];
    return Boolean(below && !below.faceUp);
  });
  if (revealing) return revealing;
  const useful = moves.find((move) => state.tableau[move.toCol].length > 0);
  if (useful) return useful;
  if (canDealSpider(state).ok) return "deal";
  return moves[0] ?? null;
}

export function bestSpiderDestination(state: SpiderState, fromCol: number, index: number): number | null {
  const stack = spiderStack(state, fromCol, index);
  if (!stack) return null;
  let empty: number | null = null;
  let any: number | null = null;
  for (let toCol = 0; toCol < 10; toCol++) {
    if (toCol === fromCol) continue;
    const dest = top(state.tableau[toCol]);
    if (!canPlaceOnSpider(stack[0], dest)) continue;
    if (dest && dest.suit === stack[0].suit) return toCol;
    if (dest && any === null) any = toCol;
    if (!dest && empty === null) empty = toCol;
  }
  if (any !== null) return any;
  if (empty !== null && index > 0) return empty;
  return empty;
}
