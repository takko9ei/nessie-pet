// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { Pet } from "../pet/machine";
import { Animator } from "./animator";
import { nessieSprite } from "./sprite";

it("打字时更新共用位移和朝向，普通层停止绘制但特效照常计时", () => {
  const sprite = document.createElement("div");
  sprite.innerHTML = nessieSprite;
  const animator = new Animator(sprite);
  const pet = new Pet({ x: 100, y: 400 }, { left: 0, right: 700, top: 0, ground: 400 }, 0);
  const body = sprite.querySelector<HTMLElement>("#squash")!;
  const flight = sprite.querySelector<HTMLElement>("#flight")!;
  const stars = sprite.querySelector("#stars")!;
  const glint = sprite.querySelector("#zipper-glint")!;
  const draw = (now: number, typing: boolean) => animator.draw(pet, now, 0.016, 0, false, 0, typing);
  animator.sparkle(0);
  animator.heart(0, pet.facing);
  draw(100, false);
  const originalBody = body.outerHTML;
  const originalFlight = flight.style.transform;
  const originalGlint = glint.getAttribute("style");

  pet.facing = -1;
  pet.tilt = 12;
  draw(200, true);
  expect(body.outerHTML).toBe(originalBody);
  expect(flight.style.transform).not.toBe(originalFlight);
  expect(flight.style.transform).toContain("rotate(12deg)");
  expect(sprite.classList.contains("facing-left")).toBe(true);

  draw(1_200, true);
  expect(sprite.querySelector("#hearts path")).toBeNull();
  expect(glint.getAttribute("style")).toBe(originalGlint);
  draw(1_216, false);
  expect(body.style.transform).not.toBe("");
  expect(glint.getAttribute("style")).not.toBe(originalGlint);
  expect(stars.getAttribute("opacity")).toBe("0");
});
