const retryDelays = [250, 1_000, 2_000];

export function ipcRetryDelay(attempt: number): number {
  return retryDelays[attempt] ?? 15_000;
}
