import { clamp, type MovementBounds, type Point } from "./geometry";

export type PetState = "idle" | "walk" | "dragged" | "falling" | "dizzy" | "petted" | "sleep" | "dive" | "surface" | "focus" | "eat";
type Event = "walk" | "stop" | "grab" | "release" | "land" | "crash" | "recover" | "pet" | "rest" | "wake" | "dive" | "surface" | "focus" | "eat";
export type PetEffect =
  | { type: "idle" | "pet" | "wake" | "fall" | "dizzy" | "sleep" | "night-sleep" | "dive-return" }
  | { type: "impact"; strength: number };

const seatedActions = { dive: "dive", eat: "eat", focus: "focus" } as const;

const transitions: Record<PetState, Partial<Record<Event, PetState>>> = {
  idle: { ...seatedActions, walk: "walk", grab: "dragged", pet: "petted", rest: "sleep" },
  walk: { ...seatedActions, stop: "idle", grab: "dragged", pet: "petted", rest: "sleep" },
  dragged: { release: "falling" },
  falling: { grab: "dragged", land: "idle", crash: "dizzy" },
  dizzy: { grab: "dragged", pet: "petted", rest: "sleep", recover: "idle" },
  petted: { grab: "dragged", pet: "petted", rest: "sleep", recover: "idle" },
  sleep: { wake: "idle" },
  dive: { surface: "surface" },
  surface: { recover: "idle" },
  focus: { ...seatedActions, stop: "idle", grab: "dragged", pet: "petted", rest: "sleep" },
  eat: { recover: "idle" },
};

export const GRAVITY = 2600;
export const SLEEP_AFTER = 180_000;
export const DIZZY_FOR = 1_200;
export const PET_INTERVAL = 300;
export const EAT_FOR = 1_600;
export const SINK_FOR = 440;
export const SURFACE_FOR = 480;
const HARD_DROP = 100;
const WALK_SPEED = 48;

export class Pet {
  state: PetState = "idle";
  readonly position: Point;
  facing: 1 | -1 = 1;
  looking = false;
  stretchStarted = -Infinity;
  stateStarted: number;
  tilt = 0;
  private velocity: Point = { x: 0, y: 0 };
  private peakY: number;
  private lastInteraction: number;
  private lastPet = -Infinity;
  private nextDecision: number;
  private stateUntil = 0;
  private focusing = false;
  private bedtime: number | null = null;
  private restAfterLanding = false;
  private effects: PetEffect[] = [];

  constructor(
    position: Point,
    private bounds: MovementBounds,
    now: number,
    private readonly random = Math.random,
  ) {
    this.position = {
      x: clamp(position.x, bounds.left, bounds.right),
      y: clamp(position.y, bounds.top, bounds.ground),
    };
    this.stateStarted = now;
    this.peakY = this.position.y;
    this.lastInteraction = now;
    this.nextDecision = this.idleUntil(now);
    if (this.position.y < bounds.ground) this.state = "falling";
  }

  update(now: number, seconds: number, roaming: boolean, close = false): void {
    if (this.state === "falling") {
      this.fall(now, seconds);
      return;
    }
    if (this.bedtime !== null && this.seated) {
      if (now >= this.bedtime) this.transition("rest", now);
      return;
    }
    if (!this.focusing && now - this.lastInteraction >= SLEEP_AFTER && this.sleep(now)) return;

    switch (this.state) {
      case "idle":
        if (now >= this.nextDecision) this.decide(now, roaming, close);
        break;
      case "walk": {
        if (!roaming || now >= this.stateUntil) {
          this.transition("stop", now);
          return;
        }
        this.position.x += this.facing * WALK_SPEED * seconds;
        if (this.position.x <= this.bounds.left || this.position.x >= this.bounds.right) {
          this.position.x = clamp(this.position.x, this.bounds.left, this.bounds.right);
          this.facing = this.position.x === this.bounds.left ? 1 : -1;
        }
        break;
      }
      case "dive":
        if (now >= this.stateUntil) {
          this.position.x = this.bounds.left + this.random() * (this.bounds.right - this.bounds.left);
          this.transition("surface", now, SURFACE_FOR);
        }
        break;
      case "surface":
        if (now >= this.stateUntil) {
          this.transition("recover", now);
          this.effects.push({ type: "dive-return" });
        }
        break;
      case "eat":
      case "dizzy":
      case "petted":
        if (now >= this.stateUntil) this.transition("recover", now);
        break;
    }
  }

  resize(bounds: MovementBounds, x = this.position.x): void {
    const grounded = this.state !== "dragged" && this.state !== "falling";
    this.bounds = bounds;
    this.position.x = clamp(x, bounds.left, bounds.right);
    this.position.y = grounded ? bounds.ground : clamp(this.position.y, bounds.top, bounds.ground);
    this.peakY = clamp(this.peakY, bounds.top, bounds.ground);
  }

  touch(now: number): void {
    this.lastInteraction = now;
    this.restAfterLanding = false;
  }

  wake(now: number): boolean {
    this.touch(now);
    if (!this.transition("wake", now)) return false;
    this.effects.push({ type: "wake" });
    return true;
  }

  sleep(now: number): boolean {
    if (this.state === "falling" || this.state === "dragged") {
      this.restAfterLanding = true;
      return false;
    }
    if (!this.transition("rest", now)) return false;
    this.effects.push({ type: "sleep" });
    return true;
  }

  scheduleNightSleep(now: number): boolean {
    if (!this.seated || this.bedtime !== null) return false;
    if (this.state === "walk") this.transition("stop", now);
    this.bedtime = now + 1_500;
    this.effects.push({ type: "night-sleep" });
    return true;
  }

  get seated(): boolean {
    return this.state === "idle" || this.state === "walk" || this.state === "focus";
  }

  setFocus(active: boolean, now: number): void {
    this.focusing = active;
    this.touch(now);
    if (active && this.seated) this.transition("focus", now);
    if (!active && this.state === "focus") this.transition("stop", now);
  }

  dive(now: number): boolean {
    if (!this.seated) return false;
    return this.transition("dive", now, SINK_FOR + 2_500 + this.random() * 2_500);
  }

  submersion(now: number): number {
    if (this.state === "dive") return Math.min(1, (now - this.stateStarted) / SINK_FOR);
    if (this.state === "surface") return Math.max(0, 1 - (now - this.stateStarted) / SURFACE_FOR);
    return 0;
  }

  eat(now: number): boolean {
    if (!this.transition("eat", now, EAT_FOR)) return false;
    this.touch(now);
    return true;
  }

  pet(now: number): boolean {
    this.touch(now);
    if (now - this.lastPet < PET_INTERVAL || !this.transition("pet", now, 850)) return false;
    this.lastPet = now;
    this.effects.push({ type: "pet" });
    return true;
  }

  grab(now: number): boolean {
    this.touch(now);
    return this.transition("grab", now);
  }

  dragTo(position: Point): void {
    if (this.state !== "dragged") return;
    this.position.x = clamp(position.x, this.bounds.left, this.bounds.right);
    this.position.y = clamp(position.y, this.bounds.top, this.bounds.ground);
  }

  release(velocity: Point, now: number): void {
    if (!this.transition("release", now)) return;
    this.velocity = { x: clamp(velocity.x, -1450, 1450), y: clamp(velocity.y, -1650, 1100) };
    if (this.bounds.ground - this.position.y < 12 && Math.abs(this.velocity.x) > 360) {
      const lift = Math.min(750, Math.abs(this.velocity.x) * 0.52);
      this.velocity.y = Math.min(this.velocity.y, -lift);
    }
    this.peakY = this.position.y;
    if (Math.abs(this.velocity.x) > 50) this.facing = this.velocity.x > 0 ? 1 : -1;
  }

  takeEffects(): PetEffect[] {
    const effects = this.effects;
    this.effects = [];
    return effects;
  }

  private decide(now: number, roaming: boolean, close: boolean): void {
    const choice = this.random();
    this.nextDecision = this.idleUntil(now);
    this.looking = choice >= 0.38 && choice < 0.63;
    if (choice < 0.38 && roaming) {
      this.facing = this.random() < 0.5 ? -1 : 1;
      if (this.position.x === this.bounds.left) this.facing = 1;
      if (this.position.x === this.bounds.right) this.facing = -1;
      this.transition("walk", now, 2_500 + this.random() * 3_500);
    } else if (choice >= 0.63 && choice < 0.83) {
      this.effects.push({ type: "idle" });
    } else if (choice >= 0.98) {
      this.dive(now);
    } else if (choice >= 0.83 && close) {
      this.stretchStarted = now;
    }
  }

  private fall(now: number, seconds: number): void {
    const { left, right, top, ground } = this.bounds;
    const x = this.position.x + this.velocity.x * seconds;
    this.position.x = clamp(x, left, right);
    if (x < left || x > right) this.velocity.x = 0;

    const y = this.position.y + (this.velocity.y + GRAVITY * seconds / 2) * seconds;
    this.velocity.y += GRAVITY * seconds;
    this.position.y = clamp(y, top, ground);
    this.peakY = Math.min(this.peakY, this.position.y);
    if (y <= top && this.velocity.y < 0) this.velocity.y = 0;
    this.tilt += this.velocity.x * seconds * 0.22;
    if (y < ground || this.velocity.y < 0) return;

    const dizzy = ground - this.peakY >= HARD_DROP;
    this.effects.push({ type: "impact", strength: clamp(this.velocity.y / 950, 0.2, 1) });
    this.velocity = { x: 0, y: 0 };
    this.transition(dizzy ? "crash" : "land", now, DIZZY_FOR);
    this.effects.push({ type: dizzy ? "dizzy" : "fall" });
    if (this.restAfterLanding) {
      this.restAfterLanding = false;
      this.sleep(now);
    }
  }

  private transition(event: Event, now: number, duration = 0): boolean {
    const target = transitions[this.state][event];
    if (!target) return false;
    const next = target === "idle" && this.focusing ? "focus" : target;
    this.state = next;
    this.stateStarted = now;
    this.stateUntil = now + duration;
    this.looking = false;
    if (next !== "falling") this.tilt = 0;
    if (next !== "idle") this.stretchStarted = -Infinity;
    if (next === "sleep") this.bedtime = null;
    if (next === "idle") this.nextDecision = this.idleUntil(now);
    return true;
  }

  private idleUntil(now: number): number {
    return now + 3_500 + this.random() * 4_000;
  }
}
