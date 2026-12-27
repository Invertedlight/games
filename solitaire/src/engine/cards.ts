export const SUITS = ["spades", "hearts", "diamonds", "clubs"] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
export type Rank = (typeof RANKS)[number];

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  faceUp: boolean;
}

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export const RANK_LABEL: Record<Rank, string> = {
  1: "A",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "J",
  12: "Q",
  13: "K",
};

export function isRed(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

export function oppositeColor(a: Suit, b: Suit): boolean {
  return isRed(a) !== isRed(b);
}

export function cloneCard(card: Card): Card {
  return { ...card };
}

export function clonePile(pile: Card[]): Card[] {
  return pile.map(cloneCard);
}

export function standardDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  return deck;
}

export function spiderDeck(suitMode: 1 | 2 | 4): Card[] {
  const suits: Suit[] =
    suitMode === 1 ? ["spades"] : suitMode === 2 ? ["spades", "hearts"] : [...SUITS];
  const copies = 8 / suits.length;
  const deck: Card[] = [];
  let n = 0;
  for (let copy = 0; copy < copies; copy++) {
    for (const suit of suits) {
      for (const rank of RANKS) {
        deck.push({ id: `s${n++}-${suit}-${rank}`, suit, rank, faceUp: false });
      }
    }
  }
  return deck;
}

export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], seed: number): T[] {
  const next = items.slice();
  const rand = mulberry32(seed);
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function randomSeed(): number {
  return (Math.random() * 0xffffffff) >>> 0;
}

export function isAlternatingDescending(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  if (cards.some((card) => !card.faceUp)) return false;
  for (let i = 1; i < cards.length; i++) {
    const prev = cards[i - 1];
    const next = cards[i];
    if (next.rank !== prev.rank - 1) return false;
    if (!oppositeColor(prev.suit, next.suit)) return false;
  }
  return true;
}

export function isSameSuitDescending(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  if (cards.some((card) => !card.faceUp)) return false;
  for (let i = 1; i < cards.length; i++) {
    const prev = cards[i - 1];
    const next = cards[i];
    if (next.suit !== prev.suit) return false;
    if (next.rank !== prev.rank - 1) return false;
  }
  return true;
}

export function foundationIndex(suit: Suit): number {
  return SUITS.indexOf(suit);
}
