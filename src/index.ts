export { AudioEngine } from './engine/AudioEngine'
export { DEFAULT_ENGINE_CONFIG } from './engine/types'
export type {
  AudioRecordingTap,
  EngineConfig,
  EngineState,
  FileSourceState,
  LiveSourceState,
  LiveStatus,
  PlaybackStatus,
  SourceState,
} from './engine/types'

export {
  AudioFeatureExtractor,
  AUDIO_FEATURE_CONSTANTS,
  createNeutralAudioFeatures,
  NEUTRAL_AUDIO_FEATURES,
} from './features'
export type { AudioFeatures } from './features'

export { SpectrumProcessor, SPECTRUM_CONSTANTS, createFrequencyBands } from './spectrum'
export type { FrequencyBand, SpectrumSettings } from './spectrum'

export { BandEnvelopes, EnvelopeFollower, MAX_DELTA_SECONDS, computeRmsLevel } from './envelope'

export {
  DEFAULT_CHAOS_CONFIG,
  DEFAULT_ENVELOPE_CONFIG,
  LFO_IDS,
  LFO_RATE_MOD_OFFSET,
  LFO_RATE_TARGETS,
  LFO_WAVEFORMS,
  MOD_CONSTANTS,
  MOD_SOURCES,
  SOURCE_ORDER,
  ModulationEngine,
  addRoute,
  applyModulation,
  canModulateRate,
  chaosOutput,
  createDefaultModConfig,
  createEmptyLfo,
  isLfoRateTarget,
  lfoOutput,
  lfoPhase,
  normalizeWaveformPoints,
  removeRoute,
  sampleCurve,
  sampleWaveform,
  sanitizeModConfig,
} from './modulation'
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
} from './modulation'

export { clampPlaybackTime, clampVolume, formatPlaybackTime } from './playback'
export { describeAudioFileIssue } from './validation'
export type { AudioFileIssue, AudioFileLike } from './validation'
export { clamp, hashToUnit } from './math'
