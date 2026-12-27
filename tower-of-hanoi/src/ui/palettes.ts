import type { PaletteId, ThemeId } from "../engine/types";

export interface RingPaint {
  fill: string;
  fill2: string;
  ink: string;
}

const PALETTES: Record<PaletteId, string[]> = {
  rainbow: ["#f4d35e", "#ee964b", "#f95738", "#c44569", "#6a4c93", "#3d5a80", "#2a9d8f", "#4cc9f0", "#80ed99", "#f72585"],
  brass: ["#f3e0b5", "#e6c98a", "#d4af67", "#c4964a", "#b07d38", "#9a682c", "#845624", "#6f471e", "#5b3918", "#4a2e14"],
  ocean: ["#caf0f8", "#90e0ef", "#48cae4", "#00b4d8", "#0096c7", "#0077b6", "#023e8a", "#0466c8", "#0353a4", "#023e8a"],
  ember: ["#ffe5d9", "#ffc9b5", "#ffb4a2", "#e5989b", "#b5838d", "#ff7b54", "#e85d04", "#dc2f02", "#9d0208", "#6a040f"],
};

function lighten(hex: string, amount: number): string {
  const value = hex.replace("#", "");
  const mix = (channel: number) => Math.min(255, Math.round(channel + (255 - channel) * amount));
  const r = mix(parseInt(value.slice(0, 2), 16));
  const g = mix(parseInt(value.slice(2, 4), 16));
  const b = mix(parseInt(value.slice(4, 6), 16));
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function inkFor(hex: string): string {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luma > 0.62 ? "#2a1a10" : "#fff8ee";
}

export function ringPaint(palette: PaletteId, size: number, ringCount: number): RingPaint {
  const colors = PALETTES[palette];
  const index = Math.min(colors.length - 1, Math.max(0, Math.round(((size - 1) / Math.max(1, ringCount - 1)) * (colors.length - 1))));
  const fill = colors[index];
  return { fill, fill2: lighten(fill, 0.18), ink: inkFor(fill) };
}

export const THEME_LABELS: Record<ThemeId, string> = {
  wood: "Warm Wood & Brass",
  slate: "Midnight Slate",
  felt: "Classic Felt",
};

export const PALETTE_LABELS: Record<PaletteId, string> = {
  rainbow: "Rainbow",
  brass: "Brass",
  ocean: "Ocean",
  ember: "Ember",
};
