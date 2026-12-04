import { describe, expect, it } from "vitest";
import { DIZZY_FOR, GRAVITY, Pet, SLEEP_AFTER } from "./machine";

const bounds = { left: 0, right: 700, top: 0, ground: 400 };

function makePet(random = 0): Pet {
  return new Pet({ x: 300, y: 400 }, bounds, 0, () => random);
}

function untilLanded(pet: Pet, start: number): number {
  for (let now = start + 16; now <= start + 3_000; now += 16) {
    pet.update(now, 0.016, true);
    if (pet.state !== "falling") return now;
  }
  throw new Error("Nessie did not land");
}

describe("Pet", () => {
  it("leaves idle to walk when the random decision picks a stroll", () => {
    const pet = makePet();
    pet.update(3_500, 0.016, true);
    expect(pet.state).toBe("walk");
    pet.update(3_600, 0.1, true);
    expect(pet.position.x).toBeLessThan(300);
  });

  it("does not start walking when roaming is off", () => {
    const pet = makePet();
    pet.update(4_000, 0.016, false);
    expect(pet.state).toBe("idle");
  });

  it("defers an idle dive while typing", () => {
    const pet = makePet(0.99);
    pet.update(7_500, 0.016, false, false, true);
    expect(pet.state).toBe("idle");
    pet.update(8_500, 0.016, false);
    expect(pet.state).toBe("idle");
    pet.update(11_000, 0.016, false);
    expect(pet.state).toBe("dive");
  });

  it("turns around at the work area edge and stops when roaming is switched off", () => {
    const pet = new Pet({ x: 1, y: 400 }, bounds, 0, () => 0);
    pet.update(3_500, 0.016, true);
    pet.update(3_600, 0.1, true);
    expect(pet.position.x).toBe(0);
    expect(pet.facing).toBe(1);
    pet.update(3_700, 0.1, false);
    expect(pet.state).toBe("idle");
  });

  it("can look around or stay still instead of starting a walk", () => {
    const lookout = makePet(0.48);
    lookout.update(6_000, 0.016, true);
    expect(lookout.looking).toBe(true);
    const resting = makePet(0.75);
    resting.update(7_000, 0.016, true);
    expect(resting.takeEffects()).toEqual([]);
    expect(resting.state).toBe("idle");
  });

  it("clamps a drag to the work area and applies gravity on release", () => {
    const pet = makePet();
    expect(pet.grab(10)).toBe(true);
    expect(pet.state).toBe("dragged");
    pet.dragTo({ x: -15, y: -6 });
    expect(pet.position).toEqual({ x: 0, y: 0 });
    pet.release({ x: 70, y: 0 }, 30);
    pet.update(130, 0.1, true);
    expect(pet.state).toBe("falling");
    expect(pet.position.x).toBe(7);
    expect(pet.position.y).toBeCloseTo(GRAVITY * 0.1 ** 2 / 2);
  });

  it("makes a fast sideways throw travel in an arc from the ground", () => {
    const pet = makePet();
    pet.grab(10);
    pet.release({ x: 950, y: 0 }, 30);
    pet.update(130, 0.1, true);
    expect(pet.state).toBe("falling");
    expect(pet.position.x).toBe(395);
    expect(pet.position.y).toBeLessThan(bounds.ground);
    expect(pet.tilt).toBeGreaterThan(0);
    untilLanded(pet, 130);
    expect(pet.position.y).toBe(bounds.ground);
  });

  it("returns to idle after a small fall and emits only an impact", () => {
    const pet = makePet();
    pet.grab(10);
    pet.dragTo({ x: 300, y: 360 });
    pet.release({ x: 0, y: 0 }, 30);
    untilLanded(pet, 30);
    expect(pet.state).toBe("idle");
    expect(pet.position.y).toBe(400);
    expect(pet.takeEffects()).toEqual([
      { type: "impact", strength: expect.any(Number) },
    ]);
  });

  it("becomes dizzy for 1.2 seconds after a large fall", () => {
    const pet = makePet();
    pet.grab(10);
    pet.dragTo({ x: 300, y: 150 });
    pet.release({ x: 0, y: 0 }, 30);
    const landed = untilLanded(pet, 30);
    expect(pet.state).toBe("dizzy");
    expect(pet.takeEffects()).toEqual([{ type: "impact", strength: expect.any(Number) }]);
    pet.update(landed + DIZZY_FOR - 1, 0.016, true);
    expect(pet.state).toBe("dizzy");
    pet.update(landed + DIZZY_FOR, 0.016, true);
    expect(pet.state).toBe("idle");
  });

  it("sleeps at 180 seconds of inactivity and wakes on interaction", () => {
    const pet = makePet();
    pet.update(SLEEP_AFTER - 1, 0.016, false);
    expect(pet.state).toBe("idle");
    pet.update(SLEEP_AFTER, 0.016, false);
    expect(pet.state).toBe("sleep");
    expect(pet.takeEffects()).toEqual([]);
    expect(pet.wake(SLEEP_AFTER + 20)).toBe(true);
    expect(pet.state).toBe("idle");
    expect(pet.takeEffects()).toEqual([{ type: "wake" }]);
  });

  it("defers a manual sleep request in flight until landing", () => {
    const pet = makePet();
    pet.grab(10);
    pet.dragTo({ x: 300, y: 380 });
    pet.release({ x: 0, y: 0 }, 30);
    expect(pet.sleep(35)).toBe(false);
    untilLanded(pet, 30);
    expect(pet.state).toBe("sleep");
    expect(pet.takeEffects()).toEqual([{ type: "impact", strength: expect.any(Number) }]);
  });

  it("emits at most one pet effect every 300ms", () => {
    const pet = makePet();
    expect(pet.pet(20)).toBe(true);
    expect(pet.state).toBe("petted");
    expect(pet.pet(319)).toBe(false);
    expect(pet.pet(320)).toBe(true);
    expect(pet.takeEffects()).toEqual([{ type: "pet" }, { type: "pet" }]);
    pet.update(1_170, 0.016, true);
    expect(pet.state).toBe("idle");
  });

  it("keeps the window on the new ground and in bounds after resizing", () => {
    const pet = makePet();
    pet.resize({ ...bounds, right: 200, ground: 330 });
    expect(pet.position).toEqual({ x: 200, y: 330 });
  });

  it("resumes a fall from a restored position above the ground", () => {
    const pet = new Pet({ x: 200, y: 350 }, bounds, 0);
    expect(pet.state).toBe("falling");
    untilLanded(pet, 0);
    expect(pet.position).toEqual({ x: 200, y: 400 });
  });
});

it("dozes off quietly at night and ignores other actions until woken", () => {
  const pet = makePet();
  expect(pet.scheduleNightSleep(500)).toBe(true);
  expect(pet.scheduleNightSleep(600)).toBe(false);
  expect(pet.takeEffects()).toEqual([]);
  pet.update(1_999, 0.016, true);
  expect(pet.state).toBe("idle");
  pet.update(2_000, 0.016, true);
  expect(pet.state).toBe("sleep");
  expect(pet.takeEffects()).toEqual([]);
  expect(pet.pet(2_002)).toBe(false);
  expect(pet.dive(2_004)).toBe(false);
  expect(pet.eat(2_006)).toBe(false);
  expect(pet.wake(2_010)).toBe(true);
  expect(pet.takeEffects()).toEqual([{ type: "wake" }]);
});
