import type { Point, WorkArea } from "../pet/geometry";
import type { FileFood } from "../systems/feeding";

interface BasePlatform {
  readonly canMove: boolean;
  getWorkArea(): WorkArea;
  setPosition(position: Point): void;
  setScale(scale: number): Promise<number>;
  onFileDrop(receive: (files: FileFood[]) => void): void;
  openRepo(): void;
  close(): Promise<void>;
}

export type Platform = BasePlatform & ({
  readonly isTauri: false;
} | {
  readonly isTauri: true;
  getPosition(): Promise<Point | null>;
  getAlwaysOnTop(): Promise<boolean>;
  setAlwaysOnTop(value: boolean): Promise<void>;
});
