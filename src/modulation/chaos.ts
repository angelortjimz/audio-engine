import { hashToUnit } from '../math'
import type { ChaosLfoConfig } from './types'

const CHAOS_SEED = 0x2c1b3c5d

function smoothstep(value: number): number {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

export function chaosOutput(config: ChaosLfoConfig, trackTime: number): number {
  const safeTime = Number.isFinite(trackTime) && trackTime >= 0 ? trackTime : 0
  const rate = Number.isFinite(config.rate) && config.rate > 0 ? config.rate : 1
  const interval = 1 / rate
  const slot = Math.floor(safeTime / interval)
  const slotPhase = (safeTime - slot * interval) / interval
  const current = hashToUnit(CHAOS_SEED, slot, 0, 0) * 2 - 1

  if (config.sampleHold) {
    return current
  }

  const next = hashToUnit(CHAOS_SEED, slot + 1, 0, 0) * 2 - 1
  return current + (next - current) * smoothstep(slotPhase)
}
