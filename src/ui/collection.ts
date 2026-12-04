import { items, rarityLabels, type Item } from "../data/items";
import { affectionLevel } from "../systems/affection";
import type { CollectionEntry } from "../systems/collection";
import type { Settings } from "../systems/storage";

export class CollectionPanel {
  private readonly grid: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly details: HTMLElement;
  private readonly closeButton: HTMLButtonElement;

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
    this.refresh(settings);
    this.element.hidden = false;
    this.closeButton.focus({ preventScroll: true });
  }

  refresh(settings: Settings): void {
    const found = items.filter((item) => settings.collection[item.id]).length;
    this.progress.textContent = `${found}/${items.length} · 好感度 ${affectionLevel(settings.affection).name}`;
    this.grid.replaceChildren(...items.map((item) => this.card(item, settings.collection[item.id])));
    this.details.textContent = "";
  }

  close(): void {
    this.element.hidden = true;
  }

  private card(item: Item, entry: CollectionEntry | undefined): HTMLElement {
    const card = document.createElement(entry ? "button" : "div");
    card.className = "collection-card";
    const icon = document.createElement("span");
    icon.className = "collection-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = item.icon;
    const caption = document.createElement("span");
    caption.textContent = entry ? `${item.name} ×${entry.count}` : "？？？";
    card.append(icon, caption);
    if (entry && card instanceof HTMLButtonElement) {
      card.type = "button";
      card.dataset.rarity = item.rarity;
      card.addEventListener("click", () => {
        const date = new Date(entry.firstFound).toLocaleDateString("zh-CN");
        this.details.textContent = `${rarityLabels[item.rarity]} · 首次获得 ${date}　${item.description}`;
      });
    } else {
      card.classList.add("locked");
    }
    return card;
  }
}
