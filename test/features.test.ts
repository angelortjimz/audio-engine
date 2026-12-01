import { describe, expect, it } from 'vitest'
import { AudioFeatureExtractor } from '../src/features'

function frames(leftValue: number, rightValue: number, length = 2048) {
  const left = new Float32Array(length)
  const right = new Float32Array(length)
  left.fill(leftValue)
  right.fill(rightValue)
  return { left, right }
}

describe('AudioFeatureExtractor', () => {
  it('reports neutral features for silence', () => {
    const extractor = new AudioFeatureExtractor()
    const { left, right } = frames(0, 0)
    const features = extractor.process(left, right, 1 / 60)

    expect(features.level).toBe(0)
    expect(features.intensity).toBe(0)
    expect(features.impact).toBe(0)
    expect(features.balance).toBe(0)
    expect(features.width).toBe(0)
  })

  it('rises toward a loud centred signal', () => {
    const extractor = new AudioFeatureExtractor()
    const { left, right } = frames(0.5, 0.5)
    const features = extractor.process(left, right, 1 / 60)

    expect(features.level).toBeGreaterThan(0)
    expect(features.level).toBeLessThan(0.5)
    expect(features.balance).toBeCloseTo(0, 5)
    expect(features.width).toBeCloseTo(0, 5)
  })

  it('reports hard-left balance with width', () => {
    const extractor = new AudioFeatureExtractor()
    const { left, right } = frames(0.5, 0)
    const features = extractor.process(left, right, 1 / 60)

    expect(features.balance).toBeCloseTo(-1, 5)
    expect(features.width).toBeGreaterThan(0)
  })

  it('triggers impact on a loud onset', () => {
    const extractor = new AudioFeatureExtractor()
    const silence = frames(0, 0)
    extractor.process(silence.left, silence.right, 1 / 60)

    const loud = frames(0.8, 0.8)
    const features = extractor.process(loud.left, loud.right, 1 / 60)
    expect(features.impact).toBeGreaterThan(0.9)
  })
})
