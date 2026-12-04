import { BASE_HEIGHT, BASE_WIDTH, clamp } from "../pet/geometry";
import { affectionLevel } from "../systems/affection";
import { SCALES, type Scale, type Settings } from "../systems/storage";
import { CollectionPanel } from "./collection";

export type Action = "pet" | "roam" | "sound" | "sleep" | "about" | "quit"
  | "snack" | "dive" | "focus" | "collection" | { scale: Scale };

export class Menu {
  private readonly buttons: HTMLButtonElement[];
  readonly collection: CollectionPanel;

  constructor(
    private readonly element: HTMLElement,
    private readonly about: HTMLElement,
    collection: HTMLElement,
    private readonly source: HTMLElement,
    onAction: (action: Action) => void,
  ) {
    this.collection = new CollectionPanel(collection, () => this.close(true));
    this.buttons = Array.from(element.querySelectorAll("button"));
    element.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (!button) return;
      this.close(true);
      const scale = SCALES.find((value) => value === Number(button.dataset.scale));
      if (scale !== undefined) onAction({ scale });
      else onAction(button.dataset.action as Action);
    });
    element.addEventListener("keydown", (event) => {
      const buttons = this.buttons.filter((button) => !button.disabled);
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const count = buttons.length;
      const targets: Record<string, number> = {
        ArrowDown: (index + 1) % count,
        ArrowRight: (index + 1) % count,
        ArrowUp: (index - 1 + count) % count,
        ArrowLeft: (index - 1 + count) % count,
        Home: 0,
        End: count - 1,
      };
      if (Object.hasOwn(targets, event.key)) {
        event.preventDefault();
        buttons[targets[event.key]].focus({ preventScroll: true });
      }
    });
    about.querySelector("button")!.addEventListener("click", () => this.close(true));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.visible) {
        event.preventDefault();
        this.close(true);
      }
    });
    document.addEventListener("pointerdown", (event) => {
      if (!(event.target as Element).closest("[data-pet-ui]")) this.close();
    });
    window.addEventListener("blur", () => this.close());
  }

  get visible(): boolean {
    return !this.element.hidden || !this.about.hidden || this.collection.visible;
  }

  open(x: number, y: number, settings: Settings, sleeping: boolean, focusing: boolean, seated: boolean): void {
    this.close();
    this.element.hidden = false;
    this.element.querySelector("#roaming-status")!.textContent = settings.roaming ? "开" : "关";
    this.button("roam").setAttribute("aria-checked", String(settings.roaming));
    this.element.querySelector("#sound-status")!.textContent = settings.sound ? "开" : "关";
    this.button("sound").setAttribute("aria-checked", String(settings.sound));
    this.syncFocus(focusing, sleeping);
    this.button("sleep").disabled = sleeping;
    this.button("dive").disabled = !seated;
    this.button("pet").disabled = sleeping;
    this.button("snack").disabled = sleeping;
    for (const button of this.buttons) {
      if (button.dataset.scale) button.setAttribute("aria-checked", String(Number(button.dataset.scale) === settings.scale));
    }
    this.element.style.left = `${clamp(x, 6, BASE_WIDTH - this.element.offsetWidth - 6)}px`;
    this.element.style.top = `${clamp(y, 6, BASE_HEIGHT - this.element.offsetHeight - 6)}px`;
    this.buttons.find((button) => !button.disabled)?.focus({ preventScroll: true });
  }

  syncFocus(focusing: boolean, sleeping: boolean): void {
    const button = this.button("focus");
    button.textContent = focusing ? "结束专注" : "开始专注 25 分钟";
    button.disabled = sleeping && !focusing;
  }

  showAbout(affection: number, keys: number): void {
    this.about.hidden = false;
    this.refreshAbout(affection, keys);
    this.about.querySelector("button")!.focus({ preventScroll: true });
  }

  refreshAbout(affection: number, keys: number): void {
    if (this.about.hidden) return;
    this.about.querySelector("#affection")!.textContent = `${affectionLevel(affection).name} · ${affection}`;
    this.about.querySelector("#key-count")!.textContent = String(keys);
  }

  private button(action: string): HTMLButtonElement {
    return this.element.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
  }

  close(restoreFocus = false): void {
    const wasVisible = this.visible;
    this.element.hidden = true;
    this.about.hidden = true;
    this.collection.close();
    if (wasVisible && restoreFocus) this.source.focus({ preventScroll: true });
  }
}
