export class TypingTracker {
  private lastHit = -Infinity;

  hit(now: number): void {
    this.lastHit = now;
  }

  active(now: number): boolean {
    return now - this.lastHit < 1_000;
  }
}
