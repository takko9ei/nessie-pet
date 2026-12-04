import { describe, expect, it } from "vitest";
import { BASE_HEIGHT, BASE_WIDTH, movementBounds, WINDOW_SIZE } from "./geometry";
import { Gesture } from "./gesture";

const area = { left: -800, top: 24, right: 1280, bottom: 900 };

describe("舞台坐标", () => {
  it.each([0.7, 1, 1.4, 1.8])("尺度 %s 时按窗口外缘限制移动", (scale) => {
    const bounds = movementBounds(area, scale, WINDOW_SIZE);
    expect(bounds.left).toBe(area.left);
    expect(bounds.top).toBe(area.top);
    expect(bounds.right + 344 * scale).toBeCloseTo(area.right);
    expect(bounds.ground + 398 * scale).toBeCloseTo(area.bottom);
  });

  it("精灵宽 240 像素，贴底居中后左右各留 52 像素，顶部留 108 像素", () => {
    expect(BASE_WIDTH).toBe(240);
    expect((WINDOW_SIZE.width - BASE_WIDTH) / 2).toBe(52);
    expect(WINDOW_SIZE.height - BASE_HEIGHT).toBe(108);
  });

  it("从精灵上开始拖拽时保留手与窗口的相对位置", () => {
    const window = { x: 100, y: 50 };
    const start = { x: window.x + 52 + 110, y: window.y + 108 + 180, time: 0 };
    const gesture = new Gesture(1, start, window, false);
    expect(gesture.move({ x: start.x + 20, y: start.y + 30, time: 40 }).drag).toEqual({ x: 120, y: 80 });
  });
});
