export type DayPeriod = "morning" | "noon" | "evening" | "night";

export function dayPeriod(date: Date): DayPeriod {
  const hour = date.getHours();
  if (hour < 6 || hour >= 23) return "night";
  if (hour < 11) return "morning";
  if (hour < 17) return "noon";
  return "evening";
}

export function dailyLaunch(date: Date, previous: string | null): { day: string; greet: boolean } {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
  const hour = date.getHours();
  return { day, greet: day !== previous && hour >= 6 && hour < 10 };
}

function lateNight(date: Date): boolean {
  const hour = date.getHours();
  return hour < 6 || (hour === 23 && date.getMinutes() >= 30);
}

export class NightRoutine {
  private interactions: number[] = [];

  interact(now: number, date: Date): void {
    if (lateNight(date)) {
      this.interactions = this.interactions.filter((time) => now - time <= 120_000).slice(-2);
      this.interactions.push(now);
    } else {
      this.reset();
    }
  }

  ready(now: number, date: Date): boolean {
    return lateNight(date) && this.interactions.length === 3 && now - this.interactions[0] <= 120_000;
  }

  reset(): void {
    this.interactions = [];
  }
}
