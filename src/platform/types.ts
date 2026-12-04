import type { Point, WorkArea } from "../pet/geometry";
import type { FileFood } from "../systems/feeding";

export interface Platform {
  readonly isTauri: boolean;
  readonly canMove: boolean;
  getWorkArea(): WorkArea;
  getPosition(): Promise<Point | null>;
  setPosition(position: Point): void;
  setScale(scale: number): Promise<number>;
  setAlwaysOnTop(value: boolean): Promise<void>;
  onFileDrop(receive: (files: FileFood[]) => void): void;
  openRepo(): void;
  close(): Promise<void>;
}
