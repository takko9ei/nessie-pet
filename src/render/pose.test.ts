import { describe, expect, it } from "vitest";
import { fitDesktopPose } from "./pose";

const resting = { rotation: 0, tilt: 0, facing: 1, scaleX: 1, scaleY: 1, bob: 0, travelY: 0 };

describe("桌面精灵的变换边界", () => {
  it("静止时保持原尺寸及底部锚点", () => {
    const fit = fitDesktopPose(resting);
    expect(fit.scale).toBe(1);
    expect(fit.x).toBeCloseTo(0);
    expect(fit.y).toBeCloseTo(0);
  });

  it("落地压扁时用两侧留白，保持底部及变换比例", () => {
    const fit = fitDesktopPose({ ...resting, scaleX: 1.2, scaleY: 0.8 });
    expect(fit.scale).toBe(1);
    expect(fit.x).toBeCloseTo(0);
    expect(fit.y).toBeCloseTo(0);
  });

  it("倒转时上移精灵来避开底边", () => {
    const fit = fitDesktopPose({ ...resting, tilt: 180 });
    expect(fit.scale).toBe(1);
    expect(fit.y).toBeCloseTo(-300 * 1000 / 829 * 0.1);
  });

  it("斜向翻转时将投影限制在 400 像素宽的窗口内", () => {
    const fit = fitDesktopPose({ ...resting, tilt: 45 });
    const projectedWidth = (300 + 300 * 1000 / 829) * Math.SQRT1_2;
    expect(fit.scale).toBeCloseTo(400 / projectedWidth);
    expect(fit.x).toBeCloseTo(-300 * 1000 / 829 * 0.05 * Math.SQRT1_2 * fit.scale);
  });
});
