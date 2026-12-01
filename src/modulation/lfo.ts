import type { LfoConfig } from './types'
import { sampleWaveform } from './waveform'

export function lfoPhase(trackTime: number, rateHz: number, phase: number): number {
  const safeTime = Number.isFinite(trackTime) && trackTime >= 0 ? trackTime : 0
  const safeRate = Number.isFinite(rateHz) ? rateHz : 0
  return (safeTime * safeRate + phase) % 1
}

export function lfoOutput(config: LfoConfig, trackTime: number): number {
  if (!config.enabled) {
    return 0
  }

  const phase = lfoPhase(trackTime, config.rateHz, config.phase)
  return sampleWaveform(config.waveform, phase, config.customPoints)
}
