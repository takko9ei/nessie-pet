import { BASE_HEIGHT, BASE_WIDTH, clamp } from "../pet/geometry";
import { SCALES, type Scale, type Settings } from "../systems/storage";

export type Action = "pet" | "roam" | "sleep" | "about" | "quit" | { scale: Scale };

export class Menu {
  private readonly buttons: HTMLButtonElement[];

  constructor(
    private readonly element: HTMLElement,
    private readonly about: HTMLElement,
    private readonly source: SVGSVGElement,
    onAction: (action: Action) => void,
  ) {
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
      const index = this.buttons.indexOf(document.activeElement as HTMLButtonElement);
      const count = this.buttons.length;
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
        this.buttons[targets[event.key]].focus({ preventScroll: true });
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
    return !this.element.hidden || !this.about.hidden;
  }

  open(x: number, y: number, settings: Settings, sleeping: boolean): void {
    this.about.hidden = true;
    this.element.hidden = false;
    this.element.querySelector("#roaming-status")!.textContent = settings.roaming ? "开" : "关";
    this.element.querySelector('[data-action="roam"]')!.setAttribute("aria-checked", String(settings.roaming));
    this.element.querySelector('[data-action="sleep"]')!.textContent = sleeping ? "唤醒" : "睡觉";
    for (const button of this.buttons) {
      if (button.dataset.scale) button.setAttribute("aria-checked", String(Number(button.dataset.scale) === settings.scale));
    }
    this.element.style.left = `${clamp(x, 6, BASE_WIDTH - this.element.offsetWidth - 6)}px`;
    this.element.style.top = `${clamp(y, 6, BASE_HEIGHT - this.element.offsetHeight - 6)}px`;
    this.buttons[0].focus({ preventScroll: true });
  }

  showAbout(affection: number): void {
    this.about.querySelector("#affection")!.textContent = String(affection);
    this.about.hidden = false;
    this.about.querySelector("button")!.focus({ preventScroll: true });
  }

  close(restoreFocus = false): void {
    const wasVisible = this.visible;
    this.element.hidden = true;
    this.about.hidden = true;
    if (wasVisible && restoreFocus) this.source.focus({ preventScroll: true });
  }
}
