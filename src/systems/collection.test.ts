import { describe, expect, it } from "vitest";
import { items } from "../data/items";
import { Pet, SINK_FOR, SURFACE_FOR } from "../pet/machine";
import { collectItem, drawItem, parseCollection, type Collection } from "./collection";

describe("dive and collection", () => {
  it("includes the 16 Apex items", () => {
    expect(items.map(({ id }) => id)).toEqual([
      "nessy", "long-john-nessy", "patchwork-nessy", "emperor-nessy-xiv",
      "sushi-nessie", "mozambique-here", "hopes-dusk", "ravens-bite",
      "shock-sticks", "boxing-gloves", "butterfly-knife", "death-hammer",
      "dead-mans-curve", "problem-solver", "suzaku", "buster-sword-r5",
    ]);
  });

  it("draws with 60/35/5 weights before choosing uniformly within a rarity", () => {
    const totals = { charm: 0, heirloom: 0, mythic: 0 };
    for (let index = 0; index < 100; index++) {
      const sample = [index / 100, 0];
      totals[drawItem(() => sample.shift()!).rarity]++;
    }
    expect(totals).toEqual({ charm: 60, heirloom: 35, mythic: 5 });
    expect(drawItem(() => 0.6 - Number.EPSILON).rarity).toBe("charm");
    expect(drawItem(() => 0.6).rarity).toBe("heirloom");
    expect(drawItem(() => 0.95 - Number.EPSILON).rarity).toBe("heirloom");
    expect(drawItem(() => 0.95).rarity).toBe("mythic");
    for (const [rarity, chance] of [["charm", 0.1], ["heirloom", 0.6], ["mythic", 0.95]] as const) {
      const pool = items.filter((item) => item.rarity === rarity);
      const drawn = pool.map((_, i) => {
        const sample = [chance, (i + 0.5) / pool.length];
        return drawItem(() => sample.shift()!);
      });
      expect(drawn).toEqual(pool);
    }
  });

  it("discards retired IDs and keeps valid Apex entries", () => {
    const entry = { count: 2, firstFound: "2026-12-04T08:00:00.000Z" };
    const saved = { marble: entry, nessy: entry };
    expect(parseCollection(saved)).toEqual({ nessy: entry });
  });

  it("adds repeat finds to the count, keeps the first date and awards three affection", () => {
    const collection: Collection = {};
    const [item] = items;
    const first = new Date("2026-12-04T08:00:00.000Z");
    const second = new Date("2026-12-05T08:00:00.000Z");
    expect(collectItem(collection, item, first)).toEqual({ duplicate: false, affection: 0 });
    expect(collectItem(collection, item, second)).toEqual({ duplicate: true, affection: 3 });
    expect(parseCollection(JSON.parse(JSON.stringify(collection)))).toEqual({
      [item.id]: { count: 2, firstFound: first.toISOString() },
    });
  });

  it("keeps a saturated collection entry readable after another find", () => {
    const [item] = items;
    const date = new Date("2026-12-04T08:00:00.000Z");
    const entry = { count: Number.MAX_SAFE_INTEGER, firstFound: date.toISOString() };
    const collection: Collection = { [item.id]: { ...entry } };
    expect(collectItem(collection, item, date)).toEqual({ duplicate: true, affection: 3 });
    expect(parseCollection(collection)).toEqual({ [item.id]: entry });
  });

  it("submerges, stays hidden, and surfaces at a new x with one reward", () => {
    const pet = new Pet({ x: 100, y: 400 }, { left: 10, right: 710, top: 0, ground: 400 }, 0, () => 0.5);
    expect(pet.dive(0)).toBe(true);
    expect(pet.dive(50)).toBe(false);
    expect(pet.submersion(SINK_FOR)).toBe(1);
    const surface = SINK_FOR + 3_750;
    pet.update(surface - 1, 0.016, true);
    expect(pet.state).toBe("dive");
    pet.update(surface, 0.016, true);
    expect(pet.state).toBe("surface");
    expect(pet.position.x).toBe(360);
    expect(pet.submersion(surface + SURFACE_FOR / 2)).toBe(0.5);
    expect(pet.takeEffects()).toEqual([]);
    pet.update(surface + SURFACE_FOR, 0.016, true);
    expect(pet.state).toBe("idle");
    expect(pet.takeEffects()).toEqual([{ type: "dive-return" }]);
    pet.update(surface + SURFACE_FOR + 16, 0.016, true);
    expect(pet.takeEffects()).toEqual([]);
  });
});
