import { EAT_FOR, type Pet } from "../pet/machine";
import { fitPose } from "./pose";

const head = { x: 65.5, y: 12.5 };
const mouth = { x: 87, y: 20 };
const zipper = { x: 43.5, y: 46.5 };

interface Heart {
  path: SVGPathElement;
  born: number;
  offset: number;
}

export class Animator {
  private readonly flight: HTMLElement;
  private readonly body: HTMLElement;
  private readonly headEffects: SVGElement;
  private readonly stars: SVGElement;
  private readonly dreams: SVGElement;
  private readonly hearts: SVGElement;
  private readonly glint: SVGElement;
  private readonly food: SVGElement;
  private readonly crumbs: SVGElement;
  private nextDoze = 0;
  private dozeUntil = 0;
  private flashAt = -Infinity;
  private starAt = -Infinity;
  private starDuration = 900;
  private jumpAt = -Infinity;
  private nextBlink = performance.now() + this.blinkDelay();
  private blinkUntil = 0;
  private squash = 0;
  private springSpeed = 0;
  private facing = 1;
  private effectsFacing = 1;
  private readonly particles: Heart[] = [];

  constructor(private readonly stage: HTMLElement) {
    const part = (id: string) => stage.querySelector<SVGElement>(`#${id}`)!;
    this.flight = stage.querySelector<HTMLElement>("#flight")!;
    this.body = stage.querySelector<HTMLElement>("#squash")!;
    this.headEffects = part("head-fx");
    this.stars = part("stars");
    this.dreams = part("dreams");
    this.hearts = part("hearts");
    this.glint = part("zipper-glint");
    this.food = part("food");
    this.crumbs = part("crumbs");
    this.food.style.left = `${mouth.x}%`;
    this.food.style.top = `${mouth.y}%`;
    this.placeEffects();
  }

  impact(strength: number): void {
    this.squash = Math.min(this.squash, -0.07 * strength);
    this.springSpeed = -4.7 * strength;
  }

  heart(now: number, facing: number): void {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M0 7C-13 0 -9 -10 -3 -7Q-1 -6 0 -4Q1 -6 3 -7C9 -10 13 0 0 7Z");
    this.hearts.append(path);
    this.particles.push({ path, born: now, offset: facing * (Math.random() * 38 - 19) });
  }

  flash(now: number): void {
    this.flashAt = now;
  }

  sparkle(now: number, extended = false): void {
    this.starAt = now;
    this.starDuration = extended ? 1_700 : 900;
  }

  celebrate(now: number): void {
    this.sparkle(now, true);
    this.jumpAt = now;
  }

  draw(pet: Pet, now: number, seconds: number, affection: number, night: boolean, sink: number, typing: boolean): void {
    const walking = pet.state === "walk";
    const sleeping = pet.state === "sleep";
    const dizzy = pet.state === "dizzy";
    const eating = pet.state === "eat";
    const focusing = pet.state === "focus";
    const chew = eating ? (now - pet.stateStarted) / EAT_FOR : 0;
    const nod = eating ? 1.8 + Math.sin(chew * Math.PI * 10) * 1.8 : 0;
    const jumpPhase = (now - this.jumpAt) / 520;
    const jump = pet.seated && jumpPhase < 1 ? 38 * Math.sin(jumpPhase * Math.PI) : 0;
    const breathing = Math.sin(now * (sleeping ? 0.002 : 0.0032)) * (sleeping ? 0.010 : 0.006);
    const steps = now * 0.019;
    const bob = walking ? Math.sin(steps * 2) * 3 - 3 : 0;

    // Small integration steps keep the spring stable even at a low frame rate.
    for (let left = seconds; left > 0;) {
      const dt = Math.min(left, 0.012);
      this.springSpeed += (-140 * this.squash - 13 * this.springSpeed) * dt;
      this.squash += this.springSpeed * dt;
      left -= dt;
    }

    if (pet.facing !== this.facing) {
      this.facing = pet.facing;
      this.stage.classList.toggle("facing-left", this.facing === -1);
    }
    const rotation = walking ? Math.sin(steps) * 1.2
      : dizzy ? Math.sin(now * 0.022) * 5
      : sleeping ? 0
      : Math.sin(now * 0.0038) * (pet.looking ? 4 : focusing ? 0.4 : 1.6);
    const stretch = pet.state === "idle" ? Math.max(0, 1 - (now - pet.stretchStarted) / 1_050) : 0;
    const sx = 1 - 0.38 * this.squash - breathing * 0.5;
    const sy = 1 + this.squash + breathing + Math.sin(stretch * Math.PI) * 0.025;
    const travelY = sink - jump;
    const flight = `translateY(${travelY}px) rotate(${pet.tilt}deg)`;
    if (!sink) {
      const { x, y, scale } = fitPose({
        rotation: rotation + nod, tilt: pet.tilt, facing: this.facing, scaleX: sx, scaleY: sy, bob, travelY,
      });
      this.flight.style.transform = `translate(${x}px, ${y}px) scale(${scale}) ${flight}`;
    } else {
      this.flight.style.transform = flight;
    }
    if (now >= this.nextBlink) {
      this.blinkUntil = now + 140;
      this.nextBlink = now + this.blinkDelay();
    }
    if (night && pet.state === "idle" && now >= this.nextDoze) {
      this.nextDoze = now + 1_800 + Math.random() * 1_200;
      if (Math.random() < 0.6) this.dozeUntil = now + 1_100;
    }
    this.drawHearts(now, !typing);
    if (typing) return;

    if (this.facing !== this.effectsFacing) {
      this.effectsFacing = this.facing;
      this.placeEffects();
    }
    // 旋转中心在 96% 高度，拉伸以精灵底边为原点。
    this.body.style.transform =
      `translateY(${bob}px) translateY(-4%) rotate(${rotation + nod}deg) translateY(4%) scale(${sx}, ${sy})`;
    this.food.toggleAttribute("hidden", !eating);
    if (eating) this.food.style.opacity = String(Math.min(1, Math.max(0, (1 - chew) * 5)));

    const drowsy = night && pet.state === "idle" && now < this.dozeUntil;
    this.stage.classList.toggle("eyes-shut", sleeping || drowsy || now < this.blinkUntil);

    const flashEvery = Math.max(3_600, 11_000 - affection * 140);
    const flash = (now % flashEvery) / 420;
    const forcedFlash = (now - this.flashAt) / 1_100;
    const glint = forcedFlash < 1 ? Math.sin(forcedFlash * Math.PI)
      : flash < 1 ? Math.sin(flash * Math.PI) : 0;
    this.glint.setAttribute("opacity", String(glint));
    this.drawEffects(now, dizzy, sleeping, eating ? chew : null);
  }

  private placeEffects(): void {
    // The effects layer flips back so the Zs stay readable.
    for (const [element, anchor] of [
      [this.headEffects, head], [this.crumbs, mouth], [this.glint, zipper],
    ] as const) {
      const x = this.facing === 1 ? anchor.x : 100 - anchor.x;
      element.style.transform = `translate(${x}%, ${anchor.y}%)`;
    }
  }

  private drawEffects(now: number, dizzy: boolean, sleeping: boolean, chew: number | null): void {
    const burst = (now - this.starAt) / this.starDuration;
    this.stars.setAttribute("opacity", String(dizzy ? 1 : Math.max(0, 1 - burst)));
    if (dizzy || burst < 1) {
      Array.from(this.stars.children).forEach((star, i) => {
        const angle = now * 0.009 + i * Math.PI * 2 / 3;
        const spread = dizzy ? 50 : 18 + burst * 36;
        const size = (this.starDuration > 900 && !dizzy ? 1.25 : 0.85) + Math.sin(angle) * 0.15;
        star.setAttribute("transform",
          `translate(${Math.cos(angle) * spread} ${Math.sin(angle) * 17}) rotate(${angle * 35}) scale(${size})`);
      });
    }
    this.dreams.setAttribute("opacity", sleeping ? "1" : "0");
    if (sleeping) {
      Array.from(this.dreams.children).forEach((letter, i) => {
        const phase = (now / 2_500 + i / 3) % 1;
        letter.setAttribute("x", String(this.facing * (28 + phase * 26)));
        letter.setAttribute("y", String(16 - phase * 41));
        letter.setAttribute("opacity", String(Math.sin(phase * Math.PI)));
      });
    }
    this.crumbs.setAttribute("opacity", chew === null ? "0" : "1");
    if (chew !== null) {
      Array.from(this.crumbs.children).forEach((crumb, i) => {
        const phase = (chew * 4 + i / 6) % 1;
        crumb.setAttribute("opacity", String(Math.sin(phase * Math.PI)));
        crumb.setAttribute("transform",
          `translate(${(i - 2.5) * 7 + this.facing * phase * (6 + i * 3)} ${phase * 52})`);
      });
    }
  }

  private drawHearts(now: number, visible: boolean): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const { path, born, offset } = this.particles[i];
      const phase = (now - born) / 1_050;
      if (phase >= 1) {
        path.remove();
        this.particles.splice(i, 1);
      } else if (visible) {
        path.setAttribute("opacity", String(1 - phase * phase));
        path.setAttribute("transform",
          `translate(${offset * phase} ${-phase * 35}) scale(${0.55 + phase * 0.56})`);
      }
    }
  }

  private blinkDelay(): number {
    return 2_400 + Math.random() * 2_600;
  }
}
