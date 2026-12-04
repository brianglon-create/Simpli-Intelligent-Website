const lastSent = new Map<string, number>();

/** Drops a repeat of the same key inside the window. Strict-mode remounts land here. */
export function shouldSend(key: string, now: number, windowMs: number): boolean {
  const previous = lastSent.get(key);
  if (previous != null && now - previous < windowMs) return false;
  lastSent.set(key, now);
  return true;
}

export function resetDedupe(): void {
  lastSent.clear();
}

export function dedupeWindow(event: string): number {
  return event === "lead" ? 2000 : 1000;
}
