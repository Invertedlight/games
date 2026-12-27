import type { Suit } from "../engine/cards";

const PATHS: Record<Suit, string> = {
  spades:
    "M12 2.2C8.4 6.1 3.2 9.2 3.2 13.4c0 2.6 2 4.6 4.5 4.6 1.3 0 2.4-.5 3.2-1.4-.2 1.8-1 3.2-2.4 4.2h7c-1.4-1-2.2-2.4-2.4-4.2.8.9 1.9 1.4 3.2 1.4 2.5 0 4.5-2 4.5-4.6 0-4.2-5.2-7.3-8.8-11.2z",
  hearts:
    "M12 20.4S3.4 14.8 3.4 9.2C3.4 6.3 5.6 4.2 8.3 4.2c1.6 0 3 .8 3.7 2.1.7-1.3 2.1-2.1 3.7-2.1 2.7 0 4.9 2.1 4.9 5 0 5.6-8.6 11.2-8.6 11.2z",
  diamonds: "M12 2.4 20.6 12 12 21.6 3.4 12z",
  clubs:
    "M12 3.2a3.5 3.5 0 0 1 3.4 4.3 3.6 3.6 0 1 1 1.3 6.8c-1.3 0-2.4-.7-3-1.7-.1 1.8.6 3.3 1.9 4.4H8.4c1.3-1.1 2-2.6 1.9-4.4-.6 1-1.7 1.7-3 1.7a3.6 3.6 0 1 1 1.3-6.8A3.5 3.5 0 0 1 12 3.2z",
};

export function suitSvg(suit: Suit, className = "suit-icon"): string {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[suit]}"/></svg>`;
}
