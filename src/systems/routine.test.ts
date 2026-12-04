import { describe, expect, it } from "vitest";
import { affectionLevel } from "./affection";
import { dailyLaunch, dayPeriod, NightRoutine } from "./routine";

const localTime = (hour: number, minute = 0) => new Date(2026, 11, 4, hour, minute);

describe("routine", () => {
  it("uses local time and greets on the first launch of a day in the morning window", () => {
    expect(dayPeriod(localTime(6))).toBe("morning");
    expect(dayPeriod(localTime(12))).toBe("noon");
    expect(dayPeriod(localTime(22, 59))).toBe("evening");
    expect(dayPeriod(localTime(23))).toBe("night");
    const today = dailyLaunch(localTime(6), null);
    expect(today.greet).toBe(true);
    expect(dailyLaunch(localTime(6), today.day).greet).toBe(false);
    expect(dailyLaunch(localTime(10), null).greet).toBe(false);
    expect(dailyLaunch(localTime(8), dailyLaunch(localTime(5), null).day).greet).toBe(false);
  });

  it("counts sustained late-night interactions within two minutes", () => {
    const routine = new NightRoutine();
    routine.interact(0, localTime(23, 29));
    const when = localTime(23, 30);
    routine.interact(10, when);
    routine.interact(800, when);
    expect(routine.ready(800, when)).toBe(false);
    routine.interact(1_000, when);
    expect(routine.ready(1_000, when)).toBe(true);
    expect(routine.ready(120_011, when)).toBe(false);
    routine.reset();
    expect(routine.ready(1_000, when)).toBe(false);
  });

  it("applies affection levels at the exact thresholds", () => {
    expect([0, 19, 20, 59, 60, 149, 150].map((value) => affectionLevel(value).name))
      .toEqual(["初识", "初识", "熟络", "熟络", "亲近", "亲近", "湖底挚友"]);
  });
});
