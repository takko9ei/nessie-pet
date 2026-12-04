import { EAT_FOR, type Pet } from "../pet/machine";

interface Heart {
  path: SVGPathElement;
  born: number;
  x: number;
  offset: number;
}

export class Animator {
  private readonly flight: SVGElement;
  private readonly root: SVGElement;
  private readonly neck: SVGElement;
  private readonly eyes: SVGElement[];
  private readonly feet: SVGElement[];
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
  private squash = 0;
  private springSpeed = 0;
  private readonly particles: Heart[] = [];

  constructor(svg: SVGSVGElement) {
    const part = (id: string) => svg.querySelector<SVGElement>(`#${id}`)!;
    this.flight = part("flight");
    this.root = part("nessie-root");
    this.neck = part("neck-head");
    this.eyes = [part("eye-l"), part("eye-r")];
    this.feet = [part("foot-l"), part("foot-r")];
    this.stars = part("stars");
    this.dreams = part("dreams");
    this.hearts = part("hearts");
    this.glint = part("zipper-glint");
    this.food = part("food");
    this.crumbs = part("crumbs");
  }

  impact(strength: number): void {
    this.squash = Math.min(this.squash, -0.07 * strength);
    this.springSpeed = -4.7 * strength;
  }

  heart(now: number, facing: number): void {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M0 7C-13 0 -9 -10 -3 -7Q-1 -6 0 -4Q1 -6 3 -7C9 -10 13 0 0 7Z");
    this.hearts.append(path);
    this.particles.push({ path, born: now, x: this.headX(facing), offset: Math.random() * 38 - 19 });
  }

  flash(now: number): void {
    this.flashAt = now;
  }

  sparkle(now: number, epic = false): void {
    this.starAt = now;
    this.starDuration = epic ? 1_700 : 900;
  }

  celebrate(now: number): void {
    this.sparkle(now, true);
    this.jumpAt = now;
  }

  draw(pet: Pet, now: number, seconds: number, affection: number, night: boolean, sink: number): void {
    const walking = pet.state === "walk";
    const sleeping = pet.state === "sleep";
    const dizzy = pet.state === "dizzy";
    const eating = pet.state === "eat";
    const focusing = pet.state === "focus";
    const chew = eating ? (now - pet.stateStarted) / EAT_FOR : 0;
    const nod = eating ? 7 + Math.sin(chew * Math.PI * 10) * 4 : 0;
    const jumpPhase = Math.min(1, (now - this.jumpAt) / 520);
    const jump = pet.seated ? 38 * Math.sin(jumpPhase * Math.PI) : 0;
    const breathing = Math.sin(now * (sleeping ? 0.002 : 0.0032));
    const steps = now * 0.019;

    // Small integration steps keep the spring stable even at a low frame rate.
    for (let left = seconds; left > 0;) {
      const dt = Math.min(left, 0.012);
      this.springSpeed += (-140 * this.squash - 13 * this.springSpeed) * dt;
      this.squash += this.springSpeed * dt;
      left -= dt;
    }
    const rotation = walking ? Math.sin(steps) * 2.1 : 0;
    const sx = 1 - 0.38 * this.squash + breathing * 0.009;
    const sy = 1 + this.squash + breathing * (sleeping ? 0.019 : 0.012);
    this.root.style.transform = `rotate(${rotation}deg) scale(${pet.facing * sx}, ${sy})`;
    this.flight.style.transform = `translateY(${sink - jump}px) rotate(${pet.tilt}deg)`;
    this.food.setAttribute("visibility", eating ? "visible" : "hidden");
    this.food.setAttribute("opacity", String(chew < 0.8 ? 1 : (1 - chew) * 5));

    const neckAngle = sleeping ? 10 + breathing * 1.4
      : dizzy ? Math.sin(now * 0.022) * 8
      : Math.sin(now * 0.0038) * (pet.looking ? 12 : focusing ? 1.1 : 3.6) + (walking ? 3 : 0) + nod;
    const stretch = pet.state === "idle" ? Math.max(0, 1 - (now - pet.stretchStarted) / 1_050) : 0;
    this.neck.style.transform = `rotate(${neckAngle}deg) translateY(${nod * 2}px) scaleY(${1 + Math.sin(stretch * Math.PI) * 0.2})`;
    this.feet.forEach((foot, i) => {
      const wiggle = walking ? Math.max(0, Math.sin(steps + i * Math.PI)) * 7 : 0;
      foot.style.transform = `rotate(${(i === 0 ? -1 : 1) * wiggle}deg)`;
    });

    const blink = now - this.nextBlink;
    if (blink > 160) this.nextBlink = now + this.blinkDelay();
    if (night && pet.state === "idle" && now >= this.nextDoze) {
      this.nextDoze = now + 1_800 + Math.random() * 1_200;
      if (Math.random() < 0.6) this.dozeUntil = now + 1_100;
    }
    const drowsy = night && pet.state === "idle" && now < this.dozeUntil;
    const eyeScale = sleeping ? 0.1 : blink > 0 && blink < 160
      ? 1 - 0.92 * Math.sin(Math.PI * blink / 160)
      : drowsy ? 0.52 : 1;
    this.eyes.forEach((eye) => { eye.style.transform = `scaleY(${eyeScale})`; });

    const flashEvery = Math.max(3_600, 11_000 - affection * 140);
    const flash = (now % flashEvery) / 420;
    const forcedFlash = (now - this.flashAt) / 1_100;
    const glint = forcedFlash < 1 ? Math.sin(forcedFlash * Math.PI)
      : flash < 1 ? Math.sin(flash * Math.PI) : 0;
    this.glint.setAttribute("opacity", String(glint));
    this.drawEffects(now, pet.facing, dizzy, sleeping, eating ? chew : null, sink);
  }

  private drawEffects(
    now: number, facing: number, dizzy: boolean, sleeping: boolean, chew: number | null, sink: number,
  ): void {
    const x = this.headX(facing);
    const burst = (now - this.starAt) / this.starDuration;
    this.stars.setAttribute("opacity", String(dizzy ? 1 : Math.max(0, 1 - burst)));
    if (dizzy || burst < 1) {
      Array.from(this.stars.children).forEach((star, i) => {
        const angle = now * 0.009 + i * Math.PI * 2 / 3;
        const spread = dizzy ? 67 : 25 + burst * 55;
        const size = (this.starDuration > 900 && !dizzy ? 1.25 : 0.85) + Math.sin(angle) * 0.15;
        star.setAttribute("transform",
          `translate(${x + Math.cos(angle) * spread} ${42 + sink + Math.sin(angle) * 13}) rotate(${angle * 35}) scale(${size})`);
      });
    }
    this.dreams.setAttribute("opacity", sleeping ? "1" : "0");
    if (sleeping) {
      Array.from(this.dreams.children).forEach((letter, i) => {
        const phase = (now / 2_500 + i / 3) % 1;
        letter.setAttribute("x", String(x + facing * (33 + phase * 34)));
        letter.setAttribute("y", String(66 - phase * 54));
        letter.setAttribute("opacity", String(Math.sin(phase * Math.PI)));
      });
    }
    this.crumbs.setAttribute("opacity", chew === null ? "0" : "1");
    if (chew !== null) {
      Array.from(this.crumbs.children).forEach((crumb, i) => {
        const phase = (chew * 4 + i / 6) % 1;
        crumb.setAttribute("opacity", String(Math.sin(phase * Math.PI)));
        crumb.setAttribute("transform",
          `translate(${170 + (i - 2.5) * 10 + facing * phase * (6 + i * 3)} ${216 + phase * 52})`);
      });
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const { path, born, x: origin, offset } = this.particles[i];
      const phase = (now - born) / 1_050;
      if (phase >= 1) {
        path.remove();
        this.particles.splice(i, 1);
      } else {
        path.setAttribute("opacity", String(1 - phase * phase));
        path.setAttribute("transform",
          `translate(${origin + offset * phase} ${46 - phase * 40}) scale(${0.55 + phase * 0.56})`);
      }
    }
  }

  private headX(facing: number): number {
    return 170 + facing * 10;
  }

  private blinkDelay(): number {
    return 2_400 + Math.random() * 2_600;
  }
}
