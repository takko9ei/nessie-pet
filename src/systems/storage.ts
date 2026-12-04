import type { Point } from "../pet/geometry";
import { parseCollection, type Collection, type CollectionEntry } from "./collection";

export const SCALES = [0.7, 1, 1.4, 1.8] as const;
export type Scale = (typeof SCALES)[number];

export interface Settings {
  scale: Scale;
  roaming: boolean;
  sound: boolean;
  typing: boolean;
  topmost: boolean;
  affection: number;
  keys: number;
  position: Point | null;
  collection: Collection;
  lastLaunch: string | null;
}

const KEY = "nessie-pet:v1:settings";

type SavedSettings = Partial<Omit<Settings, "collection">> & {
  collection?: Collection & { "samurai-nessy"?: CollectionEntry };
};

export function loadSettings(onMigrationSaveFailed?: () => void): Settings {
  const defaults: Settings = {
    scale: 1, roaming: true, sound: true, typing: true, topmost: true,
    affection: 0, keys: 0, position: null, collection: {}, lastLaunch: null,
  };
  try {
    const saved: SavedSettings | null = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved) {
      if (SCALES.includes(saved.scale as Scale)) defaults.scale = saved.scale as Scale;
      if (typeof saved.roaming === "boolean") defaults.roaming = saved.roaming;
      if (typeof saved.sound === "boolean") defaults.sound = saved.sound;
      if (typeof saved.typing === "boolean") defaults.typing = saved.typing;
      if (typeof saved.topmost === "boolean") defaults.topmost = saved.topmost;
      if (typeof saved.affection === "number" && Number.isSafeInteger(saved.affection) && saved.affection >= 0) {
        defaults.affection = saved.affection;
      }
      if (typeof saved.keys === "number" && Number.isSafeInteger(saved.keys) && saved.keys >= 0) {
        defaults.keys = saved.keys;
      }
      defaults.collection = parseCollection(saved.collection);
      if (typeof saved.lastLaunch === "string") defaults.lastLaunch = saved.lastLaunch;
      if (saved.position && Number.isFinite(saved.position.x) && Number.isFinite(saved.position.y)) {
        defaults.position = saved.position;
      }
      if (saved.collection && Object.hasOwn(saved.collection, "samurai-nessy")) {
        const id = "patchwork-nessy";
        const legacy = parseCollection({ [id]: saved.collection["samurai-nessy"] })[id];
        const current = defaults.collection[id];
        if (legacy) {
          defaults.collection[id] = current ? {
            count: Math.min(Number.MAX_SAFE_INTEGER, current.count + legacy.count),
            firstFound: Date.parse(legacy.firstFound) < Date.parse(current.firstFound)
              ? legacy.firstFound : current.firstFound,
          } : legacy;
        }
        if (!saveSettings(defaults)) onMigrationSaveFailed?.();
      }
    }
  } catch {
    // A blocked store or malformed value should not stop the pet.
  }
  return defaults;
}

export function saveSettings(settings: Settings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    // Settings still work for the rest of this session.
    return false;
  }
}
