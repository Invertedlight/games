import type { Card, Rank, Suit } from "../src/engine/cards";

export function card(suit: Suit, rank: Rank, faceUp = true, id?: string): Card {
  return { id: id ?? `${suit}-${rank}-${faceUp ? "u" : "d"}`, suit, rank, faceUp };
}

export function run(suit: Suit, from: Rank, to: Rank, faceUp = true): Card[] {
  const cards: Card[] = [];
  const step = from <= to ? 1 : -1;
  for (let rank = from; step > 0 ? rank <= to : rank >= to; rank += step) {
    cards.push(card(suit, rank as Rank, faceUp, `${suit}-${rank}-${cards.length}`));
  }
  return cards;
}
