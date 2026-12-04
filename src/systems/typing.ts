export class TypingTracker {
  private lastHit = -Infinity;

  constructor(private enabled = true) {}

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.lastHit = -Infinity;
  }

  hit(now: number): boolean {
    if (!this.enabled) return false;
    this.lastHit = now;
    return true;
  }

  active(now: number): boolean {
    return now - this.lastHit < 1_000;
  }
}
