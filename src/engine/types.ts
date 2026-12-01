export type PlaybackStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'error'

export type LiveStatus = 'connecting' | 'live' | 'ended' | 'error'

export type FileSourceState = {
  kind: 'file'
  status: PlaybackStatus
  name: string
  duration: number
}

export type LiveSourceState = {
  kind: 'live'
  status: LiveStatus
}

export type SourceState = { kind: 'none' } | FileSourceState | LiveSourceState

export interface EngineState {
  source: SourceState
  error: string | null
}

export interface EngineConfig {
  /** FFT size for the spectrum and stereo analysers. Default 2048. */
  fftSize?: number
  /** Smoothing applied to the mono spectrum analyser. Default 0.55. */
  smoothingTimeConstant?: number
  /** Number of logarithmic spectrum bands. Default 56. */
  bandCount?: number
  /** Lowest band frequency in Hz. Default 40. */
  minFrequency?: number
  /** Highest band frequency in Hz. Default 16000. */
  maxFrequency?: number
  /** Fallback sample rate before an AudioContext exists. Default 48000. */
  sampleRate?: number
  /**
   * Route the analysed signal to the speakers. Default true. Set false (or use
   * `setMonitor(false)`) for live inputs to avoid feeding the house audio back
   * through the speakers.
   */
  monitor?: boolean
}

export interface AudioRecordingTap {
  stream: MediaStream
  dispose: () => void
}

export const DEFAULT_ENGINE_CONFIG = {
  fftSize: 2048,
  smoothingTimeConstant: 0.55,
  bandCount: 56,
  minFrequency: 40,
  maxFrequency: 16_000,
  sampleRate: 48_000,
  monitor: true,
} as const
