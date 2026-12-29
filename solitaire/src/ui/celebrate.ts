import { RANK_LABEL, SUIT_SYMBOL, isRed, type Card, type Suit } from "../engine/cards";
import {
  cascadeLaunchOrder,
  celebrationFromSearch,
  chooseCelebration,
  isOffscreen,
  prefersReducedMotion,
  stepBounce,
  type BounceBody,
  type BounceSize,
  type BounceWorld,
  type CelebrationKind,
} from "./bounce";

export interface CelebrationLaunch {
  foundations: Card[][];
  origins: { x: number; y: number }[];
}

interface Particle extends BounceBody {
  kind: "symbol" | "card";
  size: BounceSize;
  world: BounceWorld;
  color: string;
  fontSize: number;
  symbol: string;
  card: Card | null;
  age: number;
  life: number;
  trail: { x: number; y: number; rotation: number }[];
}

interface ActiveCelebration {
  canvas: HTMLCanvasElement;
  frame: number;
  spawnTimer: number;
  stopTimer: number;
  running: boolean;
}

const SUITS: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
const TRAIL_LENGTH = 10;

let active: ActiveCelebration | null = null;

export function stopWinCelebration(): void {
  if (!active) {
    document.querySelector(".celebrate")?.remove();
    return;
  }
  active.running = false;
  window.cancelAnimationFrame(active.frame);
  window.clearTimeout(active.spawnTimer);
  window.clearTimeout(active.stopTimer);
  active.canvas.remove();
  active = null;
  document.querySelector(".celebrate")?.remove();
}

export function startWinCelebration(launch: CelebrationLaunch): CelebrationKind | null {
  stopWinCelebration();
  if (prefersReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)"))) return null;

  const kind = celebrationFromSearch(window.location.search) ?? chooseCelebration();
  const canvas = document.createElement("canvas");
  canvas.className = "celebrate";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return null;
  }

  const particles: Particle[] = [];
  const session: ActiveCelebration = {
    canvas,
    frame: 0,
    spawnTimer: 0,
    stopTimer: 0,
    running: true,
  };
  active = session;

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeCanvas();

  if (kind === "waterfall") spawnWaterfall(particles, session);
  else spawnCascade(particles, session, launch);

  let last = performance.now();
  const tick = (now: number) => {
    if (!session.running || active !== session) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    updateParticles(particles, dt);
    drawParticles(ctx, particles);
    if (particles.length === 0 && session.spawnTimer === 0) {
      stopWinCelebration();
      return;
    }
    session.frame = window.requestAnimationFrame(tick);
  };
  session.frame = window.requestAnimationFrame(tick);
  session.stopTimer = window.setTimeout(() => stopWinCelebration(), kind === "cascade" ? 16000 : 9000);
  return kind;
}

function viewport(): { width: number; height: number } {
  return { width: window.innerWidth, height: window.innerHeight };
}

function spawnWaterfall(particles: Particle[], session: ActiveCelebration): void {
  let spawned = 0;
  const total = 36;
  const spawnOne = () => {
    if (!session.running || active !== session) return;
    particles.push(makeSymbol());
    spawned += 1;
    if (spawned < total) {
      session.spawnTimer = window.setTimeout(spawnOne, 45 + Math.random() * 50);
    } else {
      session.spawnTimer = 0;
    }
  };
  spawnOne();
}

function spawnCascade(particles: Particle[], session: ActiveCelebration, launch: CelebrationLaunch): void {
  const order = cascadeLaunchOrder(launch.foundations);
  const cardSize = readCardSize();
  let index = 0;
  const interval = order.length > 60 ? 52 : 78;
  const spawnOne = () => {
    if (!session.running || active !== session) return;
    const item = order[index];
    if (!item) {
      session.spawnTimer = 0;
      return;
    }
    const origin = launch.origins[item.pile] ?? {
      x: window.innerWidth * 0.72,
      y: 72,
    };
    particles.push(makeCard(item.card, origin, cardSize, index));
    index += 1;
    if (index < order.length) {
      session.spawnTimer = window.setTimeout(spawnOne, interval);
    } else {
      session.spawnTimer = 0;
    }
  };
  spawnOne();
}

function makeSymbol(): Particle {
  const view = viewport();
  const fontSize = 24 + Math.random() * 22;
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return {
    kind: "symbol",
    x: Math.random() * Math.max(8, view.width - fontSize),
    y: -fontSize - Math.random() * 40,
    vx: (Math.random() - 0.5) * 90,
    vy: 40 + Math.random() * 80,
    rotation: (Math.random() - 0.5) * 0.8,
    spin: (Math.random() - 0.5) * 4.2,
    size: { width: fontSize, height: fontSize },
    world: {
      width: view.width,
      height: view.height,
      gravity: 1500,
      restitution: 0.7 + Math.random() * 0.14,
      friction: 0.94,
      bounceWalls: true,
    },
    color: Math.random() > 0.5 ? "#f0d48a" : "#fff8ea",
    fontSize,
    symbol: SUIT_SYMBOL[suit],
    card: null,
    age: 0,
    life: 6.2 + Math.random() * 1.8,
    trail: [],
  };
}

function makeCard(card: Card, origin: { x: number; y: number }, size: BounceSize, index: number): Particle {
  const view = viewport();
  const towardCenter = origin.x < view.width / 2 ? 1 : -1;
  const direction = index % 3 === 0 ? -towardCenter : towardCenter;
  return {
    kind: "card",
    x: origin.x,
    y: origin.y,
    vx: direction * (240 + Math.random() * 170),
    vy: -(340 + Math.random() * 150),
    rotation: (Math.random() - 0.5) * 0.25,
    spin: direction * (1.4 + Math.random() * 2.2),
    size,
    world: {
      width: view.width,
      height: view.height,
      gravity: 1680,
      restitution: 0.72 + Math.random() * 0.1,
      friction: 0.99,
      bounceWalls: false,
    },
    color: isRed(card.suit) ? "#c81e3a" : "#1b1f24",
    fontSize: size.width * 0.22,
    symbol: SUIT_SYMBOL[card.suit],
    card,
    age: 0,
    life: 14,
    trail: [],
  };
}

function readCardSize(): BounceSize {
  const styles = getComputedStyle(document.documentElement);
  const width = Math.max(36, Math.min(72, parseFloat(styles.getPropertyValue("--card-w")) || 56));
  return { width, height: Math.round(width * 1.42) };
}

function updateParticles(particles: Particle[], dt: number): void {
  const view = viewport();
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.world.width = view.width;
    particle.world.height = view.height;
    particle.age += dt;
    const stepped = stepBounce(particle, particle.size, particle.world, dt);
    particle.x = stepped.x;
    particle.y = stepped.y;
    particle.vx = stepped.vx;
    particle.vy = stepped.vy;
    particle.rotation = stepped.rotation;
    particle.spin = stepped.spin;
    if (particle.kind === "card") {
      particle.trail.push({ x: particle.x, y: particle.y, rotation: particle.rotation });
      if (particle.trail.length > TRAIL_LENGTH) particle.trail.shift();
    }
    const expired = particle.age >= particle.life;
    const gone = particle.kind === "card" && isOffscreen(particle, particle.size, particle.world);
    const faded = particle.kind === "symbol" && particle.age > particle.life - 0.8 && particle.vy === 0;
    if (expired || gone || faded) particles.splice(i, 1);
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const particle of particles) {
    if (particle.kind === "symbol") {
      const fade = particle.age > particle.life - 1 ? Math.max(0, particle.life - particle.age) : 1;
      ctx.save();
      ctx.translate(particle.x + particle.size.width / 2, particle.y + particle.size.height / 2);
      ctx.rotate(particle.rotation);
      ctx.globalAlpha = 0.92 * fade;
      ctx.fillStyle = particle.color;
      ctx.font = `${particle.fontSize}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(particle.symbol, 0, 0);
      ctx.restore();
      continue;
    }
    if (!particle.card) continue;
    particle.trail.forEach((pose, index) => {
      const alpha = ((index + 1) / particle.trail.length) * 0.28;
      drawCard(ctx, particle.card!, pose.x, pose.y, particle.size, pose.rotation, alpha);
    });
    drawCard(ctx, particle.card, particle.x, particle.y, particle.size, particle.rotation, 1);
  }
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: Card,
  x: number,
  y: number,
  size: BounceSize,
  rotation: number,
  alpha: number,
): void {
  const radius = size.width * 0.1;
  ctx.save();
  ctx.translate(x + size.width / 2, y + size.height / 2);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  roundRect(ctx, -size.width / 2, -size.height / 2, size.width, size.height, radius);
  ctx.fillStyle = "#fbf7ef";
  ctx.fill();
  ctx.strokeStyle = "#d9d0c1";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = isRed(card.suit) ? "#c81e3a" : "#1b1f24";
  const rankSize = Math.max(11, size.width * 0.22);
  const suitSize = Math.max(10, size.width * 0.18);
  ctx.font = `700 ${rankSize}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(RANK_LABEL[card.rank], -size.width / 2 + 5, -size.height / 2 + 4);
  ctx.font = `${suitSize}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(SUIT_SYMBOL[card.suit], -size.width / 2 + 5, -size.height / 2 + 4 + rankSize);
  ctx.save();
  ctx.rotate(Math.PI);
  ctx.font = `700 ${rankSize}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(RANK_LABEL[card.rank], -size.width / 2 + 5, -size.height / 2 + 4);
  ctx.font = `${suitSize}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(SUIT_SYMBOL[card.suit], -size.width / 2 + 5, -size.height / 2 + 4 + rankSize);
  ctx.restore();
  ctx.font = `${size.width * 0.42}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(SUIT_SYMBOL[card.suit], 0, 4);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function foundationOrigins(): { x: number; y: number }[] {
  const slots = [
    ...document.querySelectorAll<HTMLElement>('[data-drop="foundation"], [data-foundation]'),
  ];
  return slots.map((slot) => {
    const rect = slot.getBoundingClientRect();
    return { x: rect.left, y: rect.top };
  });
}
