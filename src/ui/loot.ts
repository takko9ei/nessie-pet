import { itemImages } from "../data/item-images";
import { rarityLabels, type Item } from "../data/items";
import type { Collection } from "../systems/collection";

export class LootPop {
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
    card.addEventListener("animationend", (event) => {
      if (event.animationName === "loot-fade") card.remove();
    });
    this.element.replaceChildren(card);
  }
}
