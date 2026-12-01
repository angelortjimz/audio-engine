import { describe, expect, it } from 'vitest'
import { clampPlaybackTime, clampVolume, formatPlaybackTime } from '../src/playback'

describe('clampPlaybackTime', () => {
  it('clamps to the duration', () => {
    expect(clampPlaybackTime(-1, 10)).toBe(0)
    expect(clampPlaybackTime(5, 10)).toBe(5)
    expect(clampPlaybackTime(50, 10)).toBe(10)
  })

  it('returns 0 for an invalid duration', () => {
    expect(clampPlaybackTime(5, 0)).toBe(0)
    expect(clampPlaybackTime(5, Number.NaN)).toBe(0)
  })

  it('treats non-finite values as 0', () => {
    expect(clampPlaybackTime(Number.NaN, 10)).toBe(0)
    expect(clampPlaybackTime(Number.POSITIVE_INFINITY, 10)).toBe(0)
  })
})

describe('clampVolume', () => {
  it('clamps to 0..1', () => {
    expect(clampVolume(-0.5)).toBe(0)
    expect(clampVolume(0.5)).toBe(0.5)
    expect(clampVolume(1.5)).toBe(1)
  })

  it('returns 0 for non-finite values', () => {
    expect(clampVolume(Number.NaN)).toBe(0)
  })
})

describe('formatPlaybackTime', () => {
  it('formats minutes:seconds', () => {
    expect(formatPlaybackTime(0)).toBe('0:00')
    expect(formatPlaybackTime(61)).toBe('1:01')
    expect(formatPlaybackTime(599)).toBe('9:59')
  })

  it('formats hours when present', () => {
    expect(formatPlaybackTime(3600)).toBe('1:00:00')
    expect(formatPlaybackTime(3661)).toBe('1:01:01')
  })
})
