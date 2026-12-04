export interface Point {
  x: number;
  y: number;
}

export interface WorkArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MovementBounds {
  left: number;
  right: number;
  top: number;
  ground: number;
}

export const BASE_WIDTH = 340;
export const BASE_HEIGHT = 300;

export function movementBounds(area: WorkArea, scale: number): MovementBounds {
  return {
    left: area.left,
    right: Math.max(area.left, area.right - BASE_WIDTH * scale),
    top: area.top,
    ground: Math.max(area.top, area.bottom - BASE_HEIGHT * scale),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
