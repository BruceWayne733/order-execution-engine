export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function nowMs(): number {
  return Date.now();
}

export function asNonNegativeNumber(n: number): number {
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid number: ${n}`);
  return n;
}
