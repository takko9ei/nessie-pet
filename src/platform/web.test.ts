// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { webPlatform } from "./web";

it("网页位移直接更新窗口样式，平台无需提供位置查询", () => {
  const stage = document.createElement("main");
  const petWindow = document.createElement("div");
  const reopen = document.createElement("button");
  const web = webPlatform(stage, petWindow, reopen);

  web.setPosition({ x: 11.5, y: 120 });
  expect(petWindow.style.getPropertyValue("--x")).toBe("11.5px");
  expect(petWindow.style.getPropertyValue("--y")).toBe("120px");
  web.setPosition({ x: -6, y: 121 });
  expect(petWindow.style.getPropertyValue("--x")).toBe("-6px");
  expect(petWindow.style.getPropertyValue("--y")).toBe("121px");
  expect(web).not.toHaveProperty("getPosition");
});
