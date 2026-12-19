/** Smallest "clean" axis maximum (1, 2, 5 or 10 times a power of ten) that covers `value`. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => value <= s * magnitude) ?? 10;
  return step * magnitude;
}
