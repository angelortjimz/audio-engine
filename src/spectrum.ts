import { clamp } from './math'

export interface FrequencyBand {
  startBin: number
  endBin: number
}

export interface SpectrumSettings {
  sampleRate: number
  fftSize: number
  frequencyBinCount: number
  bandCount?: number
  minFrequency?: number
  maxFrequency?: number
  noiseFloor?: number
}

export const SPECTRUM_CONSTANTS = {
  bandCount: 56,
  minFrequency: 40,
  maxFrequency: 16_000,
  noiseFloor: 0.035,
} as const

/**
 * Builds logarithmically spaced FFT bins, low to high frequency. Bins are
 * clamped to the available frequency data so callers can use them directly.
 */
export function createFrequencyBands(settings: SpectrumSettings): FrequencyBand[] {
  const sampleRate = Math.max(1, settings.sampleRate)
  const fftSize = Math.max(2, settings.fftSize)
  const binCount = Math.max(1, Math.floor(settings.frequencyBinCount))
  const bandCount = Math.max(1, Math.floor(settings.bandCount ?? SPECTRUM_CONSTANTS.bandCount))
  const nyquist = sampleRate / 2
  const minimum = clamp(settings.minFrequency ?? SPECTRUM_CONSTANTS.minFrequency, 1, nyquist)
  const maximum = clamp(settings.maxFrequency ?? SPECTRUM_CONSTANTS.maxFrequency, minimum, nyquist)
  const binWidth = sampleRate / fftSize
  const bands: FrequencyBand[] = []

  for (let index = 0; index < bandCount; index += 1) {
    const startFrequency = minimum * (maximum / minimum) ** (index / bandCount)
    const endFrequency = minimum * (maximum / minimum) ** ((index + 1) / bandCount)
    const firstBin = clamp(Math.floor(startFrequency / binWidth), 0, binCount - 1)
    const lastBin = clamp(
      Math.max(firstBin, Math.ceil(endFrequency / binWidth) - 1),
      0,
      binCount - 1,
    )

    bands.push({ startBin: firstBin, endBin: lastBin })
  }

  return bands
}

/**
 * Collapses raw FFT byte data into a fixed set of logarithmic bands, applies a
 * noise floor and a perceptual response curve, and returns a reusable buffer.
 */
export class SpectrumProcessor {
  private readonly bands: FrequencyBand[]
  private readonly values: Float32Array
  private readonly noiseFloor: number

  constructor(settings: SpectrumSettings) {
    this.bands = createFrequencyBands(settings)
    this.values = new Float32Array(this.bands.length)
    this.noiseFloor = settings.noiseFloor ?? SPECTRUM_CONSTANTS.noiseFloor
  }

  process(data: ArrayLike<number>, gain: number): Float32Array {
    if (data.length === 0) {
      this.values.fill(0)
      return this.values
    }

    for (let bandIndex = 0; bandIndex < this.bands.length; bandIndex += 1) {
      const band = this.bands[bandIndex]!
      const startBin = Math.min(band.startBin, data.length - 1)
      const endBin = Math.min(band.endBin, data.length - 1)
      let total = 0
      let count = 0

      for (let bin = startBin; bin <= endBin; bin += 1) {
        total += clamp(data[bin]!, 0, 255)
        count += 1
      }

      const average = count > 0 ? total / count / 255 : 0
      const withoutNoise = Math.max(0, average - this.noiseFloor)
      const normalized = withoutNoise / (1 - this.noiseFloor)
      this.values[bandIndex] = clamp(normalized * gain) ** 0.82
    }

    return this.values
  }

  get bandCount(): number {
    return this.bands.length
  }
}
