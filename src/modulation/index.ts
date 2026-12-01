export { ModulationEngine } from './engine'
export {
  DEFAULT_CHAOS_CONFIG,
  DEFAULT_ENVELOPE_CONFIG,
  LFO_IDS,
  LFO_RATE_TARGETS,
  LFO_WAVEFORMS,
  LFO_RATE_MOD_OFFSET,
  MOD_CONSTANTS,
  MOD_SOURCES,
  SOURCE_ORDER,
  canModulateRate,
  createDefaultModConfig,
  createEmptyLfo,
  isLfoRateTarget,
} from './constants'
export { chaosOutput } from './chaos'
export { lfoOutput, lfoPhase } from './lfo'
export { applyModulation } from './matrix'
export { addRoute, normalizeWaveformPoints, removeRoute, sanitizeModConfig } from './sanitize'
export { sampleCurve, sampleWaveform } from './waveform'
export type {
  ChaosLfoConfig,
  EnvelopeFollowerConfig,
  LfoConfig,
  LfoId,
  LfoRateTargetId,
  LfoWaveformId,
  ModConfig,
  ModRoute,
  ModSourceId,
  ModTargetSpec,
  ModTargetSpecs,
  ModTargetValues,
  SourceOutputs,
  WaveformPoint,
} from './types'
