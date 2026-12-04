import { itemImages } from "../data/item-images";
import { rarityLabels, type Item } from "../data/items";
import type { Collection } from "../systems/collection";

// 与 style.css 中 loot-fade 的 2.4 秒延时和 0.24 秒时长一致。
const LOOT_LIFETIME = 2_640;

export class LootPop {
  private removalTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly element: HTMLElement,
    private readonly collection: Collection,
  ) {}

  get visible(): boolean {
    return this.element.firstChild !== null;
  }

  show(item: Item, duplicate: boolean): void {
    const card = document.createElement("div");
    card.className = "loot-card";
    card.dataset.rarity = item.rarity;

    const image = document.createElement("img");
    image.src = itemImages[item.id];
    image.alt = "";

    const name = document.createElement("span");
    name.className = "loot-name";
    const count = this.collection[item.id]?.count;
    name.textContent = duplicate && count ? `${item.name} ×${count}` : item.name;

    const rarity = document.createElement("span");
    rarity.className = "loot-rarity";
    rarity.textContent = rarityLabels[item.rarity];

    card.append(image, name, rarity);
    clearTimeout(this.removalTimer);
    const remove = () => {
      if (this.element.firstChild !== card) return;
      clearTimeout(this.removalTimer);
      this.removalTimer = undefined;
      card.remove();
    };
    card.addEventListener("animationend", (event) => {
      if (event.target === card && event.animationName === "loot-fade") remove();
    });
    this.element.replaceChildren(card);
    this.removalTimer = setTimeout(remove, LOOT_LIFETIME);
  }
}
