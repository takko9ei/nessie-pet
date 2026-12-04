import { closeLines, lines, type LineCategory } from "../data/lines";

export class Dialogue {
  private readonly recent = new Map<LineCategory, string[]>();

  constructor(private readonly random = Math.random) {}

  pick(category: LineCategory, close = false): string {
    const history = this.recent.get(category) ?? [];
    const pool = close ? [...lines[category], ...closeLines[category]] : lines[category];
    const candidates = pool.filter((line) => !history.includes(line));
    const line = candidates[Math.floor(this.random() * candidates.length)];
    this.recent.set(category, [...history, line].slice(-3));
    return line;
  }
}
