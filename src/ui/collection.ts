import { itemImages } from "../data/item-images";
import { items, rarityLabels, type Item, type ItemId } from "../data/items";
import { affectionLevel } from "../systems/affection";
import type { Collection, CollectionEntry } from "../systems/collection";
import type { Settings } from "../systems/storage";

export class CollectionPanel {
  private readonly grid: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly details: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly cards = new Map<ItemId, HTMLElement>();
  private entries: Collection = {};
  private selected?: Item;

  constructor(private readonly element: HTMLElement, close: () => void) {
    this.grid = element.querySelector("#collection-grid")!;
    this.progress = element.querySelector("#collection-progress")!;
    this.details = element.querySelector("#collection-details")!;
    this.closeButton = element.querySelector("#close-collection")!;
    this.closeButton.addEventListener("click", close);
  }

  get visible(): boolean {
    return !this.element.hidden;
  }

  open(settings: Settings): void {
    this.selected = undefined;
    this.refresh(settings);
    this.element.hidden = false;
    this.closeButton.focus({ preventScroll: true });
  }

  refresh(settings: Settings): void {
    this.entries = settings.collection;
    let found = 0;
    for (const item of items) {
      const entry = this.entries[item.id];
      const current = this.cards.get(item.id);
      if (entry) found++;
      if (!current || (current instanceof HTMLButtonElement) !== Boolean(entry)) {
        const card = this.card(item, entry);
        if (current) current.replaceWith(card);
        else this.grid.append(card);
        this.cards.set(item.id, card);
      } else if (entry) {
        const caption = current.querySelector("span")!;
        const text = `${item.name} ×${entry.count}`;
        if (caption.textContent !== text) caption.textContent = text;
      }
    }
    this.progress.textContent = `${found}/${items.length} · 好感度 ${affectionLevel(settings.affection).name}`;
    this.updateDetails();
  }

  close(): void {
    this.element.hidden = true;
  }

  private card(item: Item, entry: CollectionEntry | undefined): HTMLElement {
    const card = document.createElement(entry ? "button" : "div");
    card.className = "collection-card";
    const image = document.createElement("img");
    image.className = "collection-image";
    image.classList.toggle("silhouette", !entry);
    image.src = itemImages[item.id];
    image.alt = "";
    const caption = document.createElement("span");
    caption.textContent = entry ? `${item.name} ×${entry.count}` : "？？？";
    card.append(image, caption);
    if (entry && card instanceof HTMLButtonElement) {
      card.type = "button";
      card.dataset.rarity = item.rarity;
      card.addEventListener("click", () => {
        this.selected = item;
        this.updateDetails();
      });
    } else {
      card.classList.add("locked");
    }
    return card;
  }

  private updateDetails(): void {
    const item = this.selected;
    const entry = item && this.entries[item.id];
    const text = item && entry
      ? `${rarityLabels[item.rarity]} · ${item.sub} · 首次获得 ${new Date(entry.firstFound).toLocaleDateString("zh-CN")}　${item.description}`
      : "";
    if (this.details.textContent !== text) this.details.textContent = text;
  }
}
