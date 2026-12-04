import type { Point } from "./geometry";

interface Sample extends Point {
  time: number;
}

export class Gesture {
  dragging = false;
  private previous: Sample;
  private direction: Point = { x: 0, y: 0 };
  private samples: Sample[];
  private maxDistance = 0;

  constructor(
    readonly pointerId: number,
    private readonly start: Sample,
    private readonly origin: Point,
    private readonly head: boolean,
  ) {
    this.previous = start;
    this.samples = [start];
  }

  move(sample: Sample): { pet: boolean; drag: Point | null } {
    const dx = sample.x - this.start.x;
    const dy = sample.y - this.start.y;
    this.maxDistance = Math.max(this.maxDistance, Math.hypot(dx, dy));
    const delta = { x: sample.x - this.previous.x, y: sample.y - this.previous.y };
    const step = Math.hypot(delta.x, delta.y);
    let pet = false;

    if (step >= 2) {
      pet = this.head && this.maxDistance < 22 && step <= 28
        && delta.x * this.direction.x + delta.y * this.direction.y < 0;
      this.direction = delta;
      this.record(sample);
    }
    const drag = this.maxDistance >= (this.head ? 22 : 6);
    return { pet, drag: drag ? { x: this.origin.x + dx, y: this.origin.y + dy } : null };
  }

  isClick(end: Sample): boolean {
    return this.maxDistance < 6 && Math.hypot(end.x - this.start.x, end.y - this.start.y) < 6;
  }

  velocity(end: Sample): Point {
    if (end.x !== this.previous.x || end.y !== this.previous.y) this.record(end);
    if (end.time - this.previous.time > 100) return { x: 0, y: 0 };
    const start = this.samples.find((sample) => end.time - sample.time <= 130) ?? this.previous;
    const seconds = Math.max(0.02, (end.time - start.time) / 1000);
    return { x: (end.x - start.x) / seconds, y: (end.y - start.y) / seconds };
  }

  private record(sample: Sample): void {
    this.samples = this.samples.filter((entry) => sample.time - entry.time <= 130);
    this.samples.push(sample);
    this.previous = sample;
  }
}
