/**
 * Wilson 95% score interval for a success rate. Unlike the textbook
 * p ± 1.96·√(p(1−p)/n), it stays inside [0, 1] and doesn't collapse to zero
 * width at 100%, which is where a small eval set looks most convincing.
 */
export function wilsonInterval(successes: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 1];
  const p = successes / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}
