import type {
  ChaosLfoConfig,
  EnvelopeFollowerConfig,
  LfoConfig,
  LfoId,
  LfoRateTargetId,
  LfoWaveformId,
  ModConfig,
  ModSourceId,
  WaveformPoint,
} from './types'

export const LFO_IDS: readonly LfoId[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4']

export const MOD_SOURCES: readonly ModSourceId[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4', 'chaos', 'env']

export const LFO_WAVEFORMS: readonly LfoWaveformId[] = [
  'sine',
  'triangle',
  'sawUp',
  'sawDown',
  'square',
  'custom',
]

export const LFO_RATE_TARGETS: readonly LfoRateTargetId[] = [
  'lfo1Rate',
  'lfo2Rate',
  'lfo3Rate',
  'lfo4Rate',
]

export const MOD_CONSTANTS = {
  lfoRate: { min: 0.01, max: 30 },
  chaosRate: { min: 0.01, max: 30 },
  envelopeAttack: { min: 0.001, max: 0.5 },
  envelopeRelease: { min: 0.01, max: 2 },
  maxWaveformPoints: 64,
} as const

/** Maximum absolute change a full-depth bipolar route can apply to an LFO rate. */
export const LFO_RATE_MOD_OFFSET = 15

/**
 * Fixed acyclic evaluation order. A source may only modulate targets that are
 * evaluated later, so cross-modulation can never form a feedback loop.
 */
export const SOURCE_ORDER: Record<ModSourceId, number> = {
  env: 0,
  chaos: 1,
  lfo1: 2,
  lfo2: 3,
  lfo3: 4,
  lfo4: 5,
}

export function isLfoRateTarget(target: string): target is LfoRateTargetId {
  return (LFO_RATE_TARGETS as readonly string[]).includes(target)
}

export function canModulateRate(sourceId: ModSourceId, rateTarget: LfoRateTargetId): boolean {
  const lfoId = rateTarget.slice(0, 4) as LfoId
  return SOURCE_ORDER[sourceId] < SOURCE_ORDER[lfoId]
}

export const DEFAULT_CHAOS_CONFIG: ChaosLfoConfig = {
  rate: 1,
  sampleHold: false,
}

export const DEFAULT_ENVELOPE_CONFIG: EnvelopeFollowerConfig = {
  attack: 0.005,
  release: 0.15,
}

function createDefaultCustomPoints(): WaveformPoint[] {
  return [
    { phase: 0, value: 0 },
    { phase: 0.5, value: 1 },
  ]
}

export function createEmptyLfo(id: LfoId): LfoConfig {
  return {
    id,
    enabled: false,
    waveform: 'sine',
    rateHz: 0.5,
    phase: 0,
    customPoints: createDefaultCustomPoints(),
  }
}

export function createDefaultModConfig(): ModConfig {
  return {
    lfos: LFO_IDS.map(createEmptyLfo),
    chaos: { ...DEFAULT_CHAOS_CONFIG },
    envelope: { ...DEFAULT_ENVELOPE_CONFIG },
    routes: [],
  }
}
