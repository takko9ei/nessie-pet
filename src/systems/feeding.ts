export interface FileFood {
  name: string;
  size: number;
  extension: string;
}

export const LARGE_FILE_BYTES = 100_000_000;

export function fileFood(name: string, size: number): FileFood {
  const dot = name.lastIndexOf(".");
  return { name, size, extension: dot > 0 ? name.slice(dot + 1).toLowerCase() : "" };
}

export function fileAffection(file: FileFood): number {
  return file.size > LARGE_FILE_BYTES ? 1 : 2;
}
