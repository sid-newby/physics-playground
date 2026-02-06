/**
 * Physics Utilities for Matter.js Physics Playground
 * Helper functions for creating physics bodies, calculating velocities,
 * and managing visual effects.
 */

import Matter from "matter-js";

// ============================================================================
// Types & Constants
// ============================================================================

export const ACCENT_COLORS = {
  teal: "#14b8a6",
  pink: "#d946ef",
  blue: "#22d3ee",
} as const;

export type AccentColor = keyof typeof ACCENT_COLORS;

export interface SpawnOptions {
  friction?: number;
  restitution?: number;
  frictionAir?: number;
  density?: number;
  isStatic?: boolean;
  angle?: number;
  label?: string;
}

export interface PhysicsConfig {
  gravity: { x: number; y: number };
  friction: number;
  restitution: number;
  airFriction: number;
  timeScale: number;
}

export interface RGB { r: number; g: number; b: number }

// ============================================================================
// Color Utilities
// ============================================================================

/** Returns a random accent color hex string */
export function getRandomAccentColor(): string {
  const keys = Object.keys(ACCENT_COLORS) as AccentColor[];
  return ACCENT_COLORS[keys[Math.floor(Math.random() * keys.length)]];
}

/** Convert hex color string to RGB object */
export function hexToRgb(hex: string): RGB {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  };
}

/** Linearly interpolate between two colors */
export function interpolateColor(color1: RGB, color2: RGB, t: number): RGB {
  const clampedT = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(color1.r + (color2.r - color1.r) * clampedT),
    g: Math.round(color1.g + (color2.g - color1.g) * clampedT),
    b: Math.round(color1.b + (color2.b - color1.b) * clampedT),
  };
}

/** Format RGB as CSS rgba string */
export function rgbToString(rgb: RGB, alpha: number = 1): string {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

// ============================================================================
// Body Creation
// ============================================================================

function buildBodyOptions(options?: SpawnOptions, defaultLabel?: string) {
  return {
    friction: options?.friction ?? 0.5,
    restitution: options?.restitution ?? 0.6,
    frictionAir: options?.frictionAir ?? 0.01,
    density: options?.density ?? 0.001,
    isStatic: options?.isStatic ?? false,
    angle: options?.angle ?? 0,
    label: options?.label ?? defaultLabel,
    render: { fillStyle: getRandomAccentColor() },
  };
}

/** Create a circle body with random accent color */
export function createCircle(x: number, y: number, radius: number, options?: SpawnOptions): Matter.Body {
  return Matter.Bodies.circle(x, y, radius, buildBodyOptions(options, "circle"));
}

/** Create a rectangle body with random accent color */
export function createRectangle(x: number, y: number, width: number, height: number, options?: SpawnOptions): Matter.Body {
  return Matter.Bodies.rectangle(x, y, width, height, buildBodyOptions(options, "rectangle"));
}

/** Create a polygon body with random accent color */
export function createPolygon(x: number, y: number, sides: number, radius: number, options?: SpawnOptions): Matter.Body {
  return Matter.Bodies.polygon(x, y, sides, radius, buildBodyOptions(options, "polygon"));
}

// ============================================================================
// Boundary Creation
// ============================================================================

/** Create a static ground plane at the bottom of the canvas */
export function createStaticGround(width: number, canvasHeight: number, thickness: number = 50): Matter.Body {
  return Matter.Bodies.rectangle(width / 2, canvasHeight + thickness / 2, width, thickness, {
    isStatic: true,
    label: "ground",
    render: { fillStyle: "#1e293b" },
  });
}

/** Create boundary walls (left, right, top) */
export function createWalls(canvasWidth: number, canvasHeight: number, thickness: number = 50): Matter.Body[] {
  const opts = { isStatic: true, label: "wall", render: { fillStyle: "#1e293b" } };
  return [
    Matter.Bodies.rectangle(-thickness / 2, canvasHeight / 2, thickness, canvasHeight, opts),
    Matter.Bodies.rectangle(canvasWidth + thickness / 2, canvasHeight / 2, thickness, canvasHeight, opts),
    Matter.Bodies.rectangle(canvasWidth / 2, -thickness / 2, canvasWidth, thickness, opts),
  ];
}

// ============================================================================
// Physics Calculations
// ============================================================================

/** Calculate launch velocity vector from drag start to end positions */
export function calculateLaunchVelocity(
  startX: number, startY: number, endX: number, endY: number, strength: number = 0.05
): { x: number; y: number } {
  return { x: (startX - endX) * strength, y: (startY - endY) * strength };
}

/** Get the magnitude of a body's velocity */
export function getBodySpeed(body: Matter.Body): number {
  const { x, y } = body.velocity;
  return Math.sqrt(x * x + y * y);
}
