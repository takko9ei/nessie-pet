import type { LineCategory } from "../data/lines";

export interface FileFood {
  name: string;
  size: number;
  extension: string;
}

const extensions = {
  "feed-doc": ["md", "txt", "doc", "docx", "pdf", "rtf", "odt"],
  "feed-image": ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "bmp", "heic", "tif", "tiff", "ico"],
  "feed-audio": ["mp3", "wav", "flac", "aac", "ogg", "m4a", "opus", "aiff"],
  "feed-video": ["mp4", "mov", "mkv", "avi", "webm", "m4v", "wmv", "mpeg", "mpg"],
  "feed-archive": ["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "tgz"],
  "feed-code": ["js", "jsx", "ts", "tsx", "py", "rs", "json", "html", "css", "go", "java", "c", "cpp", "sh", "toml", "yaml", "yml"],
} satisfies Partial<Record<LineCategory, string[]>>;

export const LARGE_FILE_BYTES = 100_000_000;

export function fileFood(name: string, size: number): FileFood {
  const dot = name.lastIndexOf(".");
  return { name, size, extension: dot > 0 ? name.slice(dot + 1).toLowerCase() : "" };
}

export function feedingResult(file: FileFood): { category: LineCategory; affection: number } {
  if (file.size > LARGE_FILE_BYTES) return { category: "feed-big", affection: 1 };
  if (file.size === 0) return { category: "feed-empty", affection: 2 };
  const category = (Object.keys(extensions) as (keyof typeof extensions)[])
    .find((key) => extensions[key].includes(file.extension.toLowerCase()));
  return { category: category ?? "feed-other", affection: 2 };
}
