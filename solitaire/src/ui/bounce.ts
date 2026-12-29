import type { Card } from "../engine/cards";

export type CelebrationKind = "waterfall" | "cascade";

export interface BounceBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
}

export interface BounceWorld {
  width: number;
  height: number;
  gravity: number;
  restitution: number;
  friction: number;
  bounceWalls: boolean;
}

export interface BounceSize {
  width: number;
  height: number;
}

const SETTLE_SPEED = 18;

export function chooseCelebration(random: () => number = Math.random): CelebrationKind {
  return random() < 0.5 ? "waterfall" : "cascade";
}

export function celebrationFromSearch(search: string): CelebrationKind | null {
  const value = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("celebrate");
  if (value === "waterfall" || value === "cascade") return value;
  return null;
}

export function cascadeLaunchOrder(foundations: Card[][]): { card: Card; pile: number }[] {
  const depth = foundations.reduce((max, pile) => Math.max(max, pile.length), 0);
  const order: { card: Card; pile: number }[] = [];
  for (let index = depth - 1; index >= 0; index--) {
    foundations.forEach((pile, pileIndex) => {
      const card = pile[index];
      if (card) order.push({ card, pile: pileIndex });
    });
  }
  return order;
}

export function stepBounce(body: BounceBody, size: BounceSize, world: BounceWorld, dt: number): BounceBody {
  const next: BounceBody = {
    x: body.x + body.vx * dt,
    y: body.y + body.vy * dt,
    vx: body.vx,
    vy: body.vy + world.gravity * dt,
    rotation: body.rotation + body.spin * dt,
    spin: body.spin,
  };

  const floor = world.height - size.height;
  if (next.y >= floor && next.vy > 0) {
    next.y = floor;
    next.vy = -next.vy * world.restitution;
    next.vx *= world.friction;
    next.spin *= 0.84;
    if (Math.abs(next.vy) < SETTLE_SPEED) next.vy = 0;
  }

  if (world.bounceWalls) {
    if (next.x <= 0 && next.vx < 0) {
      next.x = 0;
      next.vx = -next.vx * world.restitution;
      next.spin *= -0.9;
    } else if (next.x + size.width >= world.width && next.vx > 0) {
      next.x = world.width - size.width;
      next.vx = -next.vx * world.restitution;
      next.spin *= -0.9;
    }
  }

  return next;
}

export function isOffscreen(body: BounceBody, size: BounceSize, world: Pick<BounceWorld, "width" | "height">): boolean {
  return body.x + size.width < -8 || body.x > world.width + 8 || body.y > world.height + 8;
}

export function prefersReducedMotion(media: { matches: boolean } | null | undefined): boolean {
  return Boolean(media?.matches);
}
