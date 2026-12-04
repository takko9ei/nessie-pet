const levels = [
  { name: "湖底挚友", minimum: 150 },
  { name: "亲近", minimum: 60 },
  { name: "熟络", minimum: 20 },
  { name: "初识", minimum: 0 },
] as const;

export const CLOSE_AFFECTION = levels[1].minimum;

export function affectionLevel(points: number): typeof levels[number] {
  return levels.find((level) => points >= level.minimum) ?? levels[3];
}
