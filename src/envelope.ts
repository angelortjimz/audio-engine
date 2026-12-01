import { clamp } from './math'

export const MAX_DELTA_SECONDS = 0.1

/** RMS of byte-domain (0..255) time-domain data, mapped to 0..1. */
export function computeRmsLevel(data: ArrayLike<number>): number {
  if (data.length === 0) {
    return 0
  }

  let sum = 0
  for (let index = 0; index < data.length; index += 1) {
    const sample = (data[index]! - 128) / 128
    sum += sample * sample
  }

  return Math.sqrt(sum / data.length)
}

/** Single-value attack/release smoother. */
export class EnvelopeFollower {
  private value = 0

  update(level: number, deltaSeconds: number, attack: number, release: number): number {
    const delta = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, MAX_DELTA_SECONDS)
    const target = clamp(Number.isFinite(level) ? level : 0, 0, 1)
    const timeConstant = Math.max(0.001, target > this.value ? attack : release)
    const blend = 1 - Math.exp(-delta / timeConstant)
    this.value += (target - this.value) * blend
    return this.value
  }

  reset(): void {
    this.value = 0
  }
}

/** Per-band attack/decay smoothing, useful for smoothing a spectrum over time. */
export class BandEnvelopes {
  private readonly values: Float32Array

  constructor(bandCount: number) {
    this.values = new Float32Array(Math.max(0, bandCount))
  }

  update(
    input: ArrayLike<number>,
    deltaSeconds: number,
    attack: number,
    decay: number,
  ): Float32Array {
    const delta = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, MAX_DELTA_SECONDS)
    const attackSeconds = Math.max(0.001, attack)
    const decaySeconds = Math.max(0.001, decay)

    for (let index = 0; index < this.values.length; index += 1) {
      const current = this.values[index]!
      const target = clamp(Number.isFinite(input[index]!) ? input[index]! : 0)
      const timeConstant = target > current ? attackSeconds : decaySeconds
      const blend = 1 - Math.exp(-delta / timeConstant)
      this.values[index] = current + (target - current) * blend
    }

    return this.values
  }

  reset(): void {
    this.values.fill(0)
  }
}
