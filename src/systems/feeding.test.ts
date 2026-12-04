import { describe, expect, it } from "vitest";
import { fileAffection, fileFood, LARGE_FILE_BYTES } from "./feeding";

describe("file feeding", () => {
  it.each([
    ["readme.MD", "md"],
    ["src.tar.gz", "gz"],
    [".gitignore", ""],
  ])("keeps only the name, size and normalized extension of %s", (name, extension) => {
    expect(fileFood(name, 112)).toEqual({ name, size: 112, extension });
  });

  it("awards two affection through 100 MB, including empty files", () => {
    expect(fileAffection(fileFood("empty.png", 0))).toBe(2);
    expect(fileAffection(fileFood("exact.zip", LARGE_FILE_BYTES))).toBe(2);
    expect(fileAffection(fileFood("large.zip", LARGE_FILE_BYTES + 1))).toBe(1);
  });
});
