import { describe, expect, it } from "vitest";
import { lines, type LineCategory } from "../data/lines";
import { Dialogue } from "./dialogue";

describe("Dialogue", () => {
  it("keeps at least six distinct lines per category", () => {
    for (const category of Object.values(lines)) expect(new Set(category).size).toBeGreaterThanOrEqual(6);
  });

  it("excludes the last three lines of each category", () => {
    const dialogue = new Dialogue(() => 0.45);
    for (const category of Object.keys(lines) as LineCategory[]) {
      const history: string[] = [];
      for (let i = 0; i < 30; i++) {
        const line = dialogue.pick(category);
        expect(lines[category]).toContain(line);
        expect(history.slice(-3)).not.toContain(line);
        history.push(line);
      }
    }
  });

  it("keeps cooldowns independent across categories and permits older lines again", () => {
    const dialogue = new Dialogue(() => 0);
    const first = dialogue.pick("pet");
    for (let i = 0; i < 12; i++) dialogue.pick("idle");
    expect(dialogue.pick("pet")).not.toBe(first);
    dialogue.pick("pet");
    dialogue.pick("pet");
    expect(dialogue.pick("pet")).toBe(first);
  });
});

it("unlocks two additional lines per category for close friends", () => {
  const basic = new Dialogue(() => 0.999);
  const close = new Dialogue(() => 0.999);
  for (const category of Object.keys(lines) as LineCategory[]) {
    expect(lines[category]).toContain(basic.pick(category));
    const first = close.pick(category, true);
    const second = close.pick(category, true);
    expect(lines[category]).not.toContain(first);
    expect(lines[category]).not.toContain(second);
    expect(second).not.toBe(first);
  }
});
