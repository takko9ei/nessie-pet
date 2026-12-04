export class Bubble {
  private timeout: number | undefined;

  constructor(private readonly element: HTMLElement) {}

  show(line: string): void {
    window.clearTimeout(this.timeout);
    this.element.textContent = line;
    this.element.classList.add("visible");
    this.timeout = window.setTimeout(() => this.clear(), 3_500);
  }

  clear(): void {
    window.clearTimeout(this.timeout);
    this.element.classList.remove("visible");
    this.element.textContent = "";
  }
}
