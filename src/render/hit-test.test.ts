// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { BASE_HEIGHT, BASE_WIDTH } from "../pet/geometry";
import { createHitTest } from "./hit-test";
import { nessieSprite } from "./sprite";

function layout(element: HTMLElement, width: number, height: number, top = 0): void {
  Object.defineProperties(element, {
    offsetWidth: { value: width }, offsetHeight: { value: height }, offsetTop: { value: top },
  });
}

function setup(failure?: "decode" | "canvas") {
  const sprite = document.createElement("div");
  sprite.innerHTML = nessieSprite;
  document.body.append(sprite);
  const open = sprite.querySelector<HTMLImageElement>("#eyes-open")!;
  const flight = sprite.querySelector<HTMLElement>("#flight")!;
  const flip = sprite.querySelector<HTMLElement>("#flip")!;
  const squash = sprite.querySelector<HTMLElement>("#squash")!;
  const working = sprite.querySelector<HTMLImageElement>("#working")!;
  for (const element of [flight, flip, squash]) layout(element, BASE_WIDTH, BASE_HEIGHT);
  layout(working, BASE_WIDTH, BASE_WIDTH, BASE_HEIGHT - BASE_WIDTH);
  vi.spyOn(sprite, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, BASE_WIDTH * 2, BASE_HEIGHT * 2));
  vi.spyOn(document, "elementFromPoint").mockReturnValue(sprite);
  const decoded: HTMLImageElement[] = [];
  vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(async function (this: HTMLImageElement) {
    decoded.push(this);
    if (failure === "decode" && this === open) throw new Error("decode failed");
    Object.defineProperties(this, { naturalWidth: { value: 240 }, naturalHeight: { value: this === open ? 290 : 240 } });
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    if (failure === "canvas") return null;
    const canvas = this;
    let idle: boolean;
    return {
      drawImage(image: HTMLImageElement) { idle = image === open; },
      getImageData() {
        const data = new Uint8ClampedArray(canvas.width * canvas.height * 4);
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            if (idle ? x < 64 : x >= 64) data[(y * canvas.width + x) * 4 + 3] = 255;
          }
        }
        return { data };
      },
    } as unknown as CanvasRenderingContext2D;
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  return { working, flight, flip, squash, decoded, open, hit: createHitTest(sprite) };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it("使用可见图层的 alpha、布局和逆变换，打字时跳过隐藏层的 squash", async () => {
  const { hit, working, flight, flip, squash, decoded, open } = setup();
  const at = await hit;
  const point = (x: number, y: number) => at(10 + x * 2, 20 + y * 2);
  expect(decoded[0]).toBe(open);
  expect(decoded[1].getAttribute("src")).toBe(working.dataset.hitMask);
  expect(point(40, 120)).toBe("body");
  expect(point(200, 120)).toBeNull();

  squash.style.transformOrigin = "0px 0px";
  squash.style.transform = "matrix(1, 0, 0, 1, 100, 0)";
  expect(point(40, 120)).toBeNull();
  expect(point(140, 120)).toBe("body");

  working.hidden = false;
  expect(point(40, 120)).toBeNull();
  expect(point(200, 120)).toBe("head");
  expect(point(200, 35)).toBeNull();
  flight.style.transformOrigin = "0px 0px";
  flight.style.transform = "matrix(1, 0, 0, 1, 0, -30)";
  flip.style.transformOrigin = "120px 145px";
  flip.style.transform = "matrix(-1, 0, 0, 1, 0, 0)";
  working.style.transformOrigin = "0px 0px";
  working.style.transform = "matrix(1, 0, 0, 1, 10, 0)";
  expect(point(30, 80)).toBe("head");
  expect(point(180, 80)).toBeNull();
  expect(point(30, 10)).toBeNull();
});

it.each(["decode", "canvas"] as const)("遮罩初始化失败（%s）时按当前图层矩形命中", async (failure) => {
  const { hit, working } = setup(failure);
  const at = await hit;
  expect(at(410, 260)).toBe("body");
  expect(at(510, 260)).toBeNull();
  working.hidden = false;
  expect(at(410, 80)).toBeNull();
  expect(at(410, 260)).toBe("head");
  expect(at(90, 260)).toBe(failure === "canvas" ? "body" : null);
  expect(console.warn).toHaveBeenCalled();
});
