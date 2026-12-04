export const FOCUS_DURATION = 25 * 60_000;

export class FocusTimer {
  private endsAt: number | null = null;
  get active(): boolean {
    return this.endsAt !== null;
  }

  start(now: number): boolean {
    if (this.active) return false;
    this.endsAt = now + FOCUS_DURATION;
    return true;
  }

  stop(): void {
    this.endsAt = null;
  }

  remaining(now: number): number {
    return this.endsAt === null ? 0 : Math.max(0, this.endsAt - now);
  }

  update(now: number): "done" | undefined {
    if (this.endsAt === null || now < this.endsAt) return;
    this.stop();
    return "done";
  }
}
