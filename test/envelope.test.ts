import { describe, expect, it } from 'vitest'
import { BandEnvelopes, EnvelopeFollower, computeRmsLevel } from '../src/envelope'

describe('computeRmsLevel', () => {
  it('returns 0 for empty input', () => {
    expect(computeRmsLevel([])).toBe(0)
  })

  it('returns 0 for centred byte data', () => {
    expect(computeRmsLevel([128, 128, 128, 128])).toBe(0)
  })

  it('returns non-zero for loud byte data', () => {
    expect(computeRmsLevel([255, 255, 255, 255])).toBeGreaterThan(0.9)
  })
})

describe('EnvelopeFollower', () => {
  it('rises toward the target', () => {
    const follower = new EnvelopeFollower()
    const value = follower.update(1, 0.1, 0.01, 0.5)
    expect(value).toBeGreaterThan(0)
    expect(value).toBeLessThanOrEqual(1)
  })

  it('resets to zero', () => {
    const follower = new EnvelopeFollower()
    follower.update(1, 0.1, 0.01, 0.5)
    follower.reset()
    expect(follower.update(0, 0.1, 0.01, 0.5)).toBe(0)
  })
})

describe('BandEnvelopes', () => {
  it('returns a buffer matching the band count', () => {
    const envelopes = new BandEnvelopes(4)
    expect(envelopes.update([1, 1, 1, 1], 0.1, 0.01, 0.5)).toHaveLength(4)
  })

  it('stays at zero after a reset', () => {
    const envelopes = new BandEnvelopes(2)
    envelopes.update([1, 1], 0.1, 0.01, 0.5)
    envelopes.reset()
    expect(Array.from(envelopes.update([0, 0], 0.1, 0.01, 0.5))).toEqual([0, 0])
  })
})
