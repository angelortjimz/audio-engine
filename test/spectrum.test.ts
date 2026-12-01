import { describe, expect, it } from 'vitest'
import { SpectrumProcessor, createFrequencyBands } from '../src/spectrum'

const settings = { sampleRate: 48_000, fftSize: 2048, frequencyBinCount: 1024 }

describe('createFrequencyBands', () => {
  it('produces the requested band count', () => {
    expect(createFrequencyBands({ ...settings, bandCount: 56 })).toHaveLength(56)
  })

  it('produces non-decreasing, in-range bins', () => {
    const bands = createFrequencyBands({ ...settings, bandCount: 32 })
    let previousStart = -1

    for (const band of bands) {
      expect(band.startBin).toBeGreaterThanOrEqual(previousStart)
      expect(band.endBin).toBeGreaterThanOrEqual(band.startBin)
      expect(band.endBin).toBeLessThan(1024)
      previousStart = band.startBin
    }
  })
})

describe('SpectrumProcessor', () => {
  it('reports its band count', () => {
    const processor = new SpectrumProcessor({ ...settings, bandCount: 10 })
    expect(processor.bandCount).toBe(10)
  })

  it('returns zeros for empty input', () => {
    const processor = new SpectrumProcessor({ ...settings, bandCount: 4 })
    expect(Array.from(processor.process([], 1))).toEqual([0, 0, 0, 0])
  })

  it('produces bounded values for full input', () => {
    const processor = new SpectrumProcessor({ ...settings, bandCount: 4 })
    const data = new Uint8Array(1024).fill(128)
    const output = processor.process(data, 1)

    for (const value of output) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})
