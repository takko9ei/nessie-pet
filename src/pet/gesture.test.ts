import { describe, expect, it } from "vitest";
import { Gesture } from "./gesture";

function start(head: boolean): Gesture {
  return new Gesture(1, { x: 200, y: 160, time: 0 }, { x: 100, y: 80 }, head);
}

describe("Gesture", () => {
  it("recognizes a small change of direction on the head as petting", () => {
    const gesture = start(true);
    expect(gesture.move({ x: 208, y: 160, time: 15 })).toEqual({ pet: false, drag: null });
    expect(gesture.move({ x: 201, y: 160, time: 45 })).toEqual({ pet: true, drag: null });
  });

  it("turns a larger head movement into a drag", () => {
    const gesture = start(true);
    expect(gesture.move({ x: 225, y: 157, time: 32 })).toEqual({ pet: false, drag: { x: 125, y: 77 } });
    expect(gesture.move({ x: 209, y: 158, time: 65 }).pet).toBe(false);
  });

  it("uses recent pointer speed and clears it if the pointer paused before release", () => {
    const gesture = start(false);
    gesture.move({ x: 210, y: 150, time: 20 });
    gesture.move({ x: 225, y: 146, time: 40 });
    expect(gesture.velocity({ x: 225, y: 146, time: 50 })).toEqual({ x: 500, y: -280 });
    expect(gesture.velocity({ x: 225, y: 146, time: 200 })).toEqual({ x: 0, y: 0 });
  });
});
