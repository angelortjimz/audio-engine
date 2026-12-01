export type LfoId = 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4'
export type ModSourceId = LfoId | 'chaos' | 'env'
export type LfoWaveformId = 'sine' | 'triangle' | 'sawUp' | 'sawDown' | 'square' | 'custom'
export type LfoRateTargetId = 'lfo1Rate' | 'lfo2Rate' | 'lfo3Rate' | 'lfo4Rate'

export interface WaveformPoint {
  phase: number
  value: number
}

export interface LfoConfig {
  id: LfoId
  enabled: boolean
  waveform: LfoWaveformId
  rateHz: number
  phase: number
  customPoints: WaveformPoint[]
}

export interface ChaosLfoConfig {
  rate: number
  sampleHold: boolean
}

export interface EnvelopeFollowerConfig {
  attack: number
  release: number
}

export interface ModRoute {
  sourceId: ModSourceId
  targetId: string
  depth: number
}

export interface ModConfig {
  lfos: LfoConfig[]
  chaos: ChaosLfoConfig
  envelope: EnvelopeFollowerConfig
  routes: ModRoute[]
}

/**
 * Describes one modulatable target: how far a full-depth bipolar source can
 * move it (`offset`) and the clamp range applied after summing routes.
 */
export interface ModTargetSpec {
  offset: number
  min: number
  max: number
}

export type ModTargetSpecs = Record<string, ModTargetSpec>
export type ModTargetValues = Record<string, number>
export type SourceOutputs = Record<ModSourceId, number>
