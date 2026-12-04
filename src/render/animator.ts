import type { Pet } from "../pet/machine";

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

  draw(pet: Pet, now: number, seconds: number, affection: number): void {
    const walking = pet.state === "walk";
    const sleeping = pet.state === "sleep";
    const dizzy = pet.state === "dizzy";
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
    this.flight.style.transform = pet.tilt ? `rotate(${pet.tilt}deg)` : "";

    const neckAngle = sleeping ? 10 + breathing * 1.4
      : dizzy ? Math.sin(now * 0.022) * 8
      : Math.sin(now * 0.0038) * (pet.looking ? 12 : 3.6) + (walking ? 3 : 0);
    this.neck.style.transform = `rotate(${neckAngle}deg)`;
    this.feet.forEach((foot, i) => {
      const lift = walking ? Math.max(0, Math.sin(steps + i * Math.PI)) * 8 : 0;
      foot.style.transform = `translateY(${-lift}px)`;
    });

    const blink = now - this.nextBlink;
    if (blink > 160) this.nextBlink = now + this.blinkDelay();
    const eyeScale = sleeping ? 0.1 : blink > 0 && blink < 160
      ? 1 - 0.92 * Math.sin(Math.PI * blink / 160)
      : 1;
    this.eyes.forEach((eye) => { eye.style.transform = `scaleY(${eyeScale})`; });

    const flashEvery = Math.max(3_600, 11_000 - affection * 140);
    const flash = (now % flashEvery) / 420;
    this.glint.setAttribute("opacity", String(flash < 1 ? Math.sin(flash * Math.PI) : 0));
    this.drawEffects(now, pet.facing, dizzy, sleeping);
  }

  private drawEffects(now: number, facing: number, dizzy: boolean, sleeping: boolean): void {
    const x = this.headX(facing);
    this.stars.setAttribute("opacity", dizzy ? "1" : "0");
    if (dizzy) {
      Array.from(this.stars.children).forEach((star, i) => {
        const angle = now * 0.009 + i * Math.PI * 2 / 3;
        const size = 0.85 + Math.sin(angle) * 0.15;
        star.setAttribute("transform",
          `translate(${x + Math.cos(angle) * 67} ${58 + Math.sin(angle) * 15}) rotate(${angle * 35}) scale(${size})`);
      });
    }
    this.dreams.setAttribute("opacity", sleeping ? "1" : "0");
    if (sleeping) {
      Array.from(this.dreams.children).forEach((letter, i) => {
        const phase = (now / 2_500 + i / 3) % 1;
        letter.setAttribute("x", String(x + facing * (33 + phase * 34)));
        letter.setAttribute("y", String(89 - phase * 57));
        letter.setAttribute("opacity", String(Math.sin(phase * Math.PI)));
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
          `translate(${origin + offset * phase} ${58 - phase * 47}) scale(${0.55 + phase * 0.56})`);
      }
    }
  }

  private headX(facing: number): number {
    return 170 + facing * 57;
  }

  private blinkDelay(): number {
    return 2_400 + Math.random() * 2_600;
  }
}
