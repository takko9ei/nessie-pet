import { items, type Item, type ItemId, type Rarity } from "../data/items";

export interface CollectionEntry {
  count: number;
  firstFound: string;
}

export type Collection = Partial<Record<ItemId, CollectionEntry>>;

const pools: Record<Rarity, readonly Item[]> = {
  charm: items.filter((item) => item.rarity === "charm"),
  heirloom: items.filter((item) => item.rarity === "heirloom"),
  mythic: items.filter((item) => item.rarity === "mythic"),
};

export function drawItem(random = Math.random): Item {
  const chance = random();
  const pool = pools[chance < 0.6 ? "charm" : chance < 0.95 ? "heirloom" : "mythic"];
  return pool[Math.floor(random() * pool.length)];
}

export function collectItem(collection: Collection, item: Item, date: Date): { duplicate: boolean; affection: number } {
  const entry = collection[item.id];
  if (entry) {
    entry.count = Math.min(Number.MAX_SAFE_INTEGER, entry.count + 1);
    return { duplicate: true, affection: 3 };
  }
  collection[item.id] = { count: 1, firstFound: date.toISOString() };
  return { duplicate: false, affection: 0 };
}

export function parseCollection(saved: Collection | undefined): Collection {
  const collection: Collection = {};
  for (const { id } of items) {
    const entry = saved?.[id];
    if (entry && Number.isSafeInteger(entry.count) && entry.count > 0
      && typeof entry.firstFound === "string" && Number.isFinite(Date.parse(entry.firstFound))) {
      collection[id] = { count: entry.count, firstFound: entry.firstFound };
    }
  }
  return collection;
}
