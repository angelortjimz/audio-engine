export function clamp(value: number, minimum = 0, maximum = 1): number {
  return Math.min(maximum, Math.max(minimum, value))
}

/**
 * Deterministic unit-interval hash. Kept as its own function so the chaos LFO
 * and any consumer-side seeded randomness stay stable across releases.
 */
export function hashToUnit(seed: number, index: number, slot: number, salt: number): number {
  let value =
    (seed ^
      Math.imul(index + 1, 0x85ebca77) ^
      Math.imul(slot + 1, 0xc2b2ae3d) ^
      Math.imul(salt + 1, 0x9e3779b1)) >>>
    0

  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  value = (value ^ (value >>> 16)) >>> 0

  return value / 4_294_967_296
}
