import { clamp } from '../math'
import type { LfoWaveformId, WaveformPoint } from './types'

export function sampleWaveform(
  waveform: LfoWaveformId,
  phase: number,
  customPoints: readonly WaveformPoint[] = [],
): number {
  const normalized = phase - Math.floor(phase)

  switch (waveform) {
    case 'sine':
      return Math.sin(normalized * Math.PI * 2)
    case 'triangle':
      return 1 - 4 * Math.abs(normalized - 0.5)
    case 'sawUp':
      return normalized * 2 - 1
    case 'sawDown':
      return 1 - normalized * 2
    case 'square':
      return normalized < 0.5 ? 1 : -1
    case 'custom':
      return sampleCurve(customPoints, normalized) * 2 - 1
  }
}

function cyclicPoint(
  points: readonly WaveformPoint[],
  index: number,
): { phase: number; value: number } {
  const count = points.length
  const wrapped = ((index % count) + count) % count
  const cycle = Math.floor(index / count)
  return { phase: points[wrapped]!.phase + cycle, value: points[wrapped]!.value }
}

export function sampleCurve(points: readonly WaveformPoint[], phase: number): number {
  const count = points.length
  if (count === 0) {
    return 0
  }
  if (count === 1) {
    return clamp(points[0]!.value, 0, 1)
  }

  const normalized = phase - Math.floor(phase)

  // Locate the segment and the unwrapped phase (which may cross the loop boundary).
  let segment = -1
  let local = normalized
  if (normalized < points[0]!.phase) {
    segment = count - 1
    local = normalized + 1
  } else {
    for (let index = 0; index < count - 1; index += 1) {
      if (normalized < points[index + 1]!.phase) {
        segment = index
        break
      }
    }
    if (segment < 0) {
      segment = count - 1
    }
  }

  const p0 = cyclicPoint(points, segment - 1)
  const p1 = cyclicPoint(points, segment)
  const p2 = cyclicPoint(points, segment + 1)
  const p3 = cyclicPoint(points, segment + 2)

  const width = p2.phase - p1.phase
  if (width <= 0) {
    return clamp(p1.value, 0, 1)
  }

  const t = clamp((local - p1.phase) / width, 0, 1)

  // Catmull-Rom tangents from the cyclic neighbours.
  const tangent1 = (p2.value - p0.value) / Math.max(1e-6, p2.phase - p0.phase)
  const tangent2 = (p3.value - p1.value) / Math.max(1e-6, p3.phase - p1.phase)

  const h00 = 2 * t * t * t - 3 * t * t + 1
  const h10 = t * t * t - 2 * t * t + t
  const h01 = -2 * t * t * t + 3 * t * t
  const h11 = t * t * t - t * t

  const value = h00 * p1.value + h10 * width * tangent1 + h01 * p2.value + h11 * width * tangent2

  return clamp(value, 0, 1)
}
