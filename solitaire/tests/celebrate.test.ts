import { describe, expect, it } from "vitest";
import {
  cascadeLaunchOrder,
  celebrationFromSearch,
  chooseCelebration,
  isOffscreen,
  prefersReducedMotion,
  stepBounce,
  type BounceBody,
  type BounceWorld,
} from "../src/ui/bounce";
import { card } from "./helpers";

const world: BounceWorld = {
  width: 400,
  height: 300,
  gravity: 1000,
  restitution: 0.5,
  friction: 0.9,
  bounceWalls: true,
};

function body(partial: Partial<BounceBody> = {}): BounceBody {
  return {
    x: 40,
    y: 20,
    vx: 80,
    vy: 0,
    rotation: 0,
    spin: 2,
    ...partial,
  };
}

describe("win celebration selection", () => {
  it("chooses the bouncing waterfall or cascade from a random draw", () => {
    expect(chooseCelebration(() => 0.1)).toBe("waterfall");
    expect(chooseCelebration(() => 0.5)).toBe("cascade");
    expect(chooseCelebration(() => 0.99)).toBe("cascade");
  });

  it("reads an optional celebrate query override", () => {
    expect(celebrationFromSearch("?celebrate=waterfall")).toBe("waterfall");
    expect(celebrationFromSearch("celebrate=cascade")).toBe("cascade");
    expect(celebrationFromSearch("?celebrate=random")).toBeNull();
    expect(celebrationFromSearch("")).toBeNull();
  });
});

describe("bounce physics", () => {
  it("applies gravity and keeps horizontal motion while airborne", () => {
    const next = stepBounce(body({ vy: 10 }), { width: 20, height: 20 }, world, 0.1);
    expect(next.vy).toBeCloseTo(110);
    expect(next.y).toBeCloseTo(21);
    expect(next.x).toBeCloseTo(48);
    expect(next.vx).toBe(80);
    expect(next.rotation).toBeCloseTo(0.2);
  });

  it("bounces off the floor by inverting and damping vertical velocity", () => {
    const next = stepBounce(
      body({ y: 275, vy: 400, vx: 100 }),
      { width: 24, height: 24 },
      world,
      0.05,
    );
    expect(next.y).toBe(world.height - 24);
    expect(next.vy).toBeLessThan(0);
    expect(Math.abs(next.vy)).toBeCloseTo(400 * 0.5 + 1000 * 0.05 * 0.5);
    expect(next.vx).toBeCloseTo(90);
  });

  it("bounces waterfall symbols off the side walls", () => {
    const next = stepBounce(
      body({ x: -4, vx: -60, y: 40, vy: 0 }),
      { width: 20, height: 20 },
      world,
      0.05,
    );
    expect(next.x).toBe(0);
    expect(next.vx).toBeGreaterThan(0);
  });

  it("lets cascade cards leave the viewport instead of wrapping", () => {
    const flying = body({ x: 420, y: 40, vx: 200 });
    expect(isOffscreen(flying, { width: 24, height: 32 }, world)).toBe(true);
    expect(isOffscreen(body({ x: 40, y: 40 }), { width: 24, height: 32 }, world)).toBe(false);
  });
});

describe("cascade launch order", () => {
  it("launches foundation cards top-to-bottom across piles", () => {
    const foundations = [
      [card("spades", 1), card("spades", 2), card("spades", 3)],
      [card("hearts", 1), card("hearts", 2)],
      [card("diamonds", 1), card("diamonds", 2), card("diamonds", 3)],
    ];
    expect(cascadeLaunchOrder(foundations).map((item) => `${item.pile}:${item.card.rank}`)).toEqual([
      "0:3",
      "2:3",
      "0:2",
      "1:2",
      "2:2",
      "0:1",
      "1:1",
      "2:1",
    ]);
  });
});

describe("reduced motion", () => {
  it("treats a matching media query as reduced motion", () => {
    expect(prefersReducedMotion({ matches: true })).toBe(true);
    expect(prefersReducedMotion({ matches: false })).toBe(false);
    expect(prefersReducedMotion(null)).toBe(false);
  });
});
