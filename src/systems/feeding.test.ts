import { describe, expect, it } from "vitest";
import { Dialogue } from "./dialogue";
import { feedingResult, fileFood, LARGE_FILE_BYTES } from "./feeding";

describe("file feeding", () => {
  it.each([
    ["readme.MD", "feed-doc"],
    ["letter.docx", "feed-doc"],
    ["invoice.PDF", "feed-doc"],
    ["portrait.png", "feed-image"],
    ["bird.FLAC", "feed-audio"],
    ["lake.mp4", "feed-video"],
    ["bundle.7Z", "feed-archive"],
    ["src.tar.gz", "feed-archive"],
    ["dialogue.json", "feed-code"],
    ["main.rs", "feed-code"],
    ["notes", "feed-other"],
    [".gitignore", "feed-other"],
  ])("classifies %s by the last extension", (name, category) => {
    expect(feedingResult(fileFood(name, 112))).toEqual({ category, affection: 2 });
  });

  it("uses size first for empty and oversized files", () => {
    expect(feedingResult(fileFood("empty.png", 0))).toEqual({ category: "feed-empty", affection: 2 });
    expect(new Dialogue(() => 0).pick("feed-empty")).toBe("这是……空气？");
    expect(feedingResult(fileFood("exact.zip", LARGE_FILE_BYTES))).toEqual({ category: "feed-archive", affection: 2 });
    expect(feedingResult(fileFood("large.zip", LARGE_FILE_BYTES + 1))).toEqual({ category: "feed-big", affection: 1 });
  });
});
