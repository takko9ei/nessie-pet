import type { Point, WorkArea } from "../pet/geometry";

export interface Platform {
  readonly isTauri: boolean;
  readonly canMove: boolean;
  getWorkArea(): WorkArea;
  getPosition(): Promise<Point | null>;
  setPosition(position: Point): void;
  setScale(scale: number): Promise<number>;
  close(): Promise<void>;
}
