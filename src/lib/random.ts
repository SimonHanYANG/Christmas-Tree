/** 确定性随机数（mulberry32），保证每次加载的"混沌"分布一致、可复现。 */
export function createRng(seed = 20251225): () => number {
  let a = seed >>> 0;
  return function rng(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng: () => number, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** 球形空间内的均匀随机点（用于 CHAOS 坐标）。 */
export function randomInSphere(
  rng: () => number,
  radius: number,
  minRadius = 0,
): [number, number, number] {
  const u = rng();
  const v = rng();
  const theta = u * Math.PI * 2;
  const phi = Math.acos(2 * v - 1);
  const r = minRadius + (radius - minRadius) * Math.cbrt(rng());
  return [
    r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  ];
}
