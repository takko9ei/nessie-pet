import { describe, expect, it } from "vitest";
import { EAT_FOR, Pet } from "../pet/machine";
import { FOCUS_DURATION, FocusTimer } from "./focus";

const bounds = { left: 0, right: 700, top: 0, ground: 400 };

describe("focus", () => {
  it("takes 25 minutes, encourages every 5–8 minutes and completes once", () => {
    const focus = new FocusTimer(() => 0.5);
    expect(focus.start(1_000)).toBe(true);
    expect(focus.start(5_000)).toBe(false);
    expect(focus.remaining(5_000)).toBe(FOCUS_DURATION - 4_000);
    const first = 1_000 + 6.5 * 60_000;
    expect(focus.update(first - 1, true)).toBeUndefined();
    expect(focus.update(first, false)).toBeUndefined();
    expect(focus.update(first + 1, true)).toBe("encourage");
    expect(focus.update(first + 2, true)).toBeUndefined();
    expect(focus.update(first + 1 + 6.5 * 60_000, true)).toBe("encourage");
    expect(focus.update(1_000 + FOCUS_DURATION - 1, false)).toBeUndefined();
    expect(focus.update(1_000 + FOCUS_DURATION, false)).toBe("done");
    expect(focus.active).toBe(false);
    expect(focus.update(1_000 + FOCUS_DURATION + 1, true)).toBeUndefined();
  });

  it("restores the focus pose after feeding and falling without restarting the timer", () => {
    const focus = new FocusTimer();
    const pet = new Pet({ x: 100, y: bounds.ground }, bounds, 0);
    focus.start(0);
    pet.setFocus(true, 0);
    pet.update(200_000, 0.016, true);
    expect(pet.state).toBe("focus");
    expect(pet.position.x).toBe(100);
    expect(pet.eat(200_000)).toBe(true);
    expect(pet.state).toBe("eat");
    pet.update(200_000 + EAT_FOR, 0.016, true);
    expect(pet.state).toBe("focus");

    expect(pet.grab(220_000)).toBe(true);
    pet.dragTo({ x: 200, y: 390 });
    pet.release({ x: 0, y: 0 }, 220_050);
    expect(pet.state).toBe("falling");
    pet.update(220_200, 0.15, true);
    expect(pet.state).toBe("focus");
    expect(focus.remaining(220_200)).toBe(FOCUS_DURATION - 220_200);

    expect(focus.update(FOCUS_DURATION, true)).toBe("done");
    pet.setFocus(false, FOCUS_DURATION);
    expect(pet.state).toBe("idle");
  });

  it("returns to idle after a cancellation during a meal and does not reward a cancelled timer", () => {
    const focus = new FocusTimer();
    const pet = new Pet({ x: 100, y: bounds.ground }, bounds, 0);
    focus.start(0);
    pet.setFocus(true, 0);
    pet.eat(500);
    focus.stop();
    pet.setFocus(false, 600);
    expect(pet.state).toBe("eat");
    pet.update(500 + EAT_FOR, 0.016, true);
    expect(pet.state).toBe("idle");
    expect(focus.update(FOCUS_DURATION, true)).toBeUndefined();
  });
});
