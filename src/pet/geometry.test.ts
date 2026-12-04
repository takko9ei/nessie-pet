import { describe, expect, it } from "vitest";
import { DESKTOP_WINDOW_SIZE, movementBounds, SPRITE_SIZE } from "./geometry";
import { Gesture } from "./gesture";

const area = { left: -800, top: 24, right: 1280, bottom: 900 };

describe("舞台坐标", () => {
  it.each([0.7, 1, 1.4, 1.8])("桌面尺度 %s 时按窗口外缘限制移动", (scale) => {
    const bounds = movementBounds(area, scale, DESKTOP_WINDOW_SIZE);
    expect(bounds.left).toBe(area.left);
    expect(bounds.top).toBe(area.top);
    expect(bounds.right + 400 * scale).toBeCloseTo(area.right);
    expect(bounds.ground + 470 * scale).toBeCloseTo(area.bottom);
  });

  it("网页的移动范围沿用原有舞台尺寸", () => {
    expect(movementBounds(area, 1, SPRITE_SIZE)).toEqual({ left: -800, top: 24, right: 980, ground: 538 });
  });

  it("从桌面精灵上开始拖拽时保留手与窗口的相对位置", () => {
    const window = { x: 100, y: 50 };
    const start = { x: window.x + 50 + 110, y: window.y + 108 + 180, time: 0 };
    const gesture = new Gesture(1, start, window, false);
    expect(gesture.move({ x: start.x + 20, y: start.y + 30, time: 40 }).drag).toEqual({ x: 120, y: 80 });
  });
});
