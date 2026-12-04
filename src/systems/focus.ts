export const FOCUS_DURATION = 25 * 60_000;

export class FocusTimer {
  private endsAt: number | null = null;
  private nextEncouragement = 0;

  constructor(private readonly random = Math.random) {}

  get active(): boolean {
    return this.endsAt !== null;
  }

  start(now: number): boolean {
    if (this.active) return false;
    this.endsAt = now + FOCUS_DURATION;
    this.scheduleEncouragement(now);
    return true;
  }

  stop(): void {
    this.endsAt = null;
  }

  remaining(now: number): number {
    return this.endsAt === null ? 0 : Math.max(0, this.endsAt - now);
  }

  update(now: number, canEncourage: boolean): "done" | "encourage" | undefined {
    if (this.endsAt === null) return;
    if (now >= this.endsAt) {
      this.stop();
      return "done";
    }
    if (canEncourage && now >= this.nextEncouragement) {
      this.scheduleEncouragement(now);
      return "encourage";
    }
  }

  private scheduleEncouragement(now: number): void {
    this.nextEncouragement = now + 5 * 60_000 + this.random() * 3 * 60_000;
  }
}
