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

export const BASE_WIDTH = 240;
export const BASE_HEIGHT = 290;
export const WINDOW_SIZE = { width: 344, height: 398 };

export function fitWindowScale(area: WorkArea, scale: number): number {
  return Math.min(scale, (area.right - area.left) / WINDOW_SIZE.width, (area.bottom - area.top) / WINDOW_SIZE.height);
}

export function movementBounds(area: WorkArea, scale: number, size: { width: number; height: number }): MovementBounds {
  return {
    left: area.left,
    right: Math.max(area.left, area.right - size.width * scale),
    top: area.top,
    ground: Math.max(area.top, area.bottom - size.height * scale),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
