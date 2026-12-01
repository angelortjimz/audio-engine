import { clampPlaybackTime, clampVolume } from '../playback'
import type { SpectrumSettings } from '../spectrum'
import { describeAudioFileIssue, type AudioFileLike } from '../validation'
import {
  DEFAULT_ENGINE_CONFIG,
  type AudioRecordingTap,
  type EngineConfig,
  type EngineState,
  type PlaybackStatus,
} from './types'

const DECODE_ERROR =
  'This file could not be decoded. Try an MP3, WAV, or another supported audio file.'
const EMPTY_AUDIO_ERROR = 'This file contains no playable audio. Try another track.'
const AUDIO_CONTEXT_ERROR =
  'Web Audio is unavailable in this browser. Try a browser with audio support, such as Chromium.'
const PLAYBACK_BLOCKED_ERROR =
  'The browser blocked playback. Press Play again, and check that this site is allowed to play audio.'
const LIVE_INPUT_ERROR =
  'Live audio could not be started. Check that the microphone or input is available.'
const RESUME_TIMEOUT_MS = 1_500

const INITIAL_STATE: EngineState = { source: { kind: 'none' }, error: null }

function resumeAudioContext(context: AudioContext): Promise<boolean> {
  if (context.state !== 'suspended') {
    return Promise.resolve(true)
  }

  return Promise.race([
    context.resume().then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((resolve) => {
      globalThis.setTimeout(() => resolve(false), RESUME_TIMEOUT_MS)
    }),
  ]).then((resumed) => resumed && context.state !== 'suspended')
}

function stopAndDisconnectSource(source: AudioBufferSourceNode | null): void {
  if (!source) {
    return
  }

  source.onended = null
  try {
    source.stop()
  } catch {
    // A source that already ended can be disconnected safely.
  }
  source.disconnect()
}

function toAudioFileLike(input: File | Blob | ArrayBuffer): AudioFileLike | null {
  if (input instanceof ArrayBuffer) {
    return null
  }

  const name = typeof (input as File).name === 'string' ? (input as File).name : ''
  return { name, size: input.size, type: input.type }
}

interface ResolvedConfig {
  fftSize: number
  smoothingTimeConstant: number
  bandCount: number
  minFrequency: number
  maxFrequency: number
  sampleRate: number
  monitor: boolean
}

interface AudioGraph {
  context: AudioContext
  input: GainNode
}

/**
 * A framework-agnostic Web Audio engine. Owns the context and analysis graph,
 * and hosts either a decoded file or a live input as its source. Both sources
 * feed the same downstream analysis (spectrum + stereo time-domain), so the
 * consumer's per-frame code is identical whether the audio is a file or a mic.
 */
export class AudioEngine {
  private context: AudioContext | null = null
  private input: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private volumeNode: GainNode | null = null
  private recordingDestination: MediaStreamAudioDestinationNode | null = null
  private channelSplitter: ChannelSplitterNode | null = null
  private leftAnalyser: AnalyserNode | null = null
  private rightAnalyser: AnalyserNode | null = null

  private buffer: AudioBuffer | null = null
  private source: AudioBufferSourceNode | null = null
  private liveNode: MediaStreamAudioSourceNode | null = null
  private liveTrack: MediaStreamTrack | null = null

  private state: EngineState = INITIAL_STATE
  private readonly listeners = new Set<() => void>()

  private readonly config: ResolvedConfig
  private loadGeneration = 0
  private playbackGeneration = 0
  private analysisRevision = 0
  private startedAt = 0
  private offset = 0
  private volume = 1
  private trackName = 'audio'
  private monoSource = false
  private monitorEnabled: boolean
  private monitorConfigured = false
  private monitorConnected = false

  constructor(config: EngineConfig = {}) {
    this.config = {
      fftSize: config.fftSize ?? DEFAULT_ENGINE_CONFIG.fftSize,
      smoothingTimeConstant:
        config.smoothingTimeConstant ?? DEFAULT_ENGINE_CONFIG.smoothingTimeConstant,
      bandCount: config.bandCount ?? DEFAULT_ENGINE_CONFIG.bandCount,
      minFrequency: config.minFrequency ?? DEFAULT_ENGINE_CONFIG.minFrequency,
      maxFrequency: config.maxFrequency ?? DEFAULT_ENGINE_CONFIG.maxFrequency,
      sampleRate: config.sampleRate ?? DEFAULT_ENGINE_CONFIG.sampleRate,
      monitor: config.monitor ?? DEFAULT_ENGINE_CONFIG.monitor,
    }
    this.monitorEnabled = this.config.monitor
  }

  // ── state ────────────────────────────────────────────────────────────────

  getState = (): EngineState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get sourceKind(): 'none' | 'file' | 'live' {
    return this.state.source.kind
  }

  // ── source ───────────────────────────────────────────────────────────────

  async loadFile(input: File | Blob | ArrayBuffer): Promise<void> {
    const generation = ++this.loadGeneration
    this.analysisRevision += 1
    this.stopAllSources()
    this.buffer = null
    this.offset = 0
    this.monoSource = false

    const fileLike = toAudioFileLike(input)
    this.trackName = fileLike?.name || 'audio'
    const fileIssue = fileLike ? describeAudioFileIssue(fileLike) : null
    if (fileIssue) {
      this.setState({
        source: this.fileSource('error'),
        error: fileIssue.message,
      })
      return
    }

    this.setState({ source: this.fileSource('loading'), error: null })

    let context: AudioContext
    try {
      // Decoding works while the context is suspended, so loading never depends
      // on the browser granting audio playback from a gesture.
      context = this.ensureGraph().context
    } catch {
      if (generation !== this.loadGeneration) {
        return
      }

      this.setState({ source: this.fileSource('error'), error: AUDIO_CONTEXT_ERROR })
      return
    }

    try {
      const data = input instanceof ArrayBuffer ? input : await input.arrayBuffer()
      const buffer = await context.decodeAudioData(data)
      if (generation !== this.loadGeneration) {
        return
      }

      if (!(buffer.duration > 0)) {
        this.buffer = null
        this.setState({ source: this.fileSource('error'), error: EMPTY_AUDIO_ERROR })
        return
      }

      this.buffer = buffer
      this.offset = 0
      this.monoSource = buffer.numberOfChannels === 1
      this.setState({ source: this.fileSource('ready'), error: null })
    } catch {
      if (generation !== this.loadGeneration) {
        return
      }

      this.buffer = null
      this.setState({ source: this.fileSource('error'), error: DECODE_ERROR })
    }
  }

  setLiveInput(stream: MediaStream): void {
    this.loadGeneration += 1
    this.analysisRevision += 1
    this.stopAllSources()

    // Live inputs (mic/interface) would feed the house audio back through the
    // speakers. Unless monitoring was explicitly requested, keep it off.
    if (!this.monitorConfigured) {
      this.monitorEnabled = false
    }
    this.applyMonitorRouting()

    try {
      const { context, input } = this.ensureGraph()
      const node = context.createMediaStreamSource(stream)
      node.connect(input)
      this.liveNode = node

      const track = stream.getAudioTracks()[0] ?? null
      this.liveTrack = track
      this.monoSource = node.channelCount === 1

      if (track) {
        track.onended = () => {
          if (this.liveTrack !== track) {
            return
          }
          this.liveTrack = null
          if (this.state.source.kind === 'live') {
            this.setState({ source: { kind: 'live', status: 'ended' }, error: null })
          }
        }
      }

      this.setState({ source: { kind: 'live', status: 'live' }, error: null })
    } catch {
      this.setState({ source: { kind: 'live', status: 'error' }, error: LIVE_INPUT_ERROR })
    }
  }

  clearSource(): void {
    this.loadGeneration += 1
    this.analysisRevision += 1
    this.stopAllSources()
    this.buffer = null
    this.offset = 0
    this.monoSource = false
    this.setState({ source: { kind: 'none' }, error: null })
  }

  // ── transport ────────────────────────────────────────────────────────────

  async play(): Promise<void> {
    const buffer = this.buffer
    const state = this.state.source
    if (
      !buffer ||
      state.kind !== 'file' ||
      state.status === 'playing' ||
      state.status === 'loading'
    ) {
      return
    }

    const loadGeneration = this.loadGeneration
    const playbackGeneration = ++this.playbackGeneration

    try {
      const { context, input } = this.ensureGraph()
      const resumed = await resumeAudioContext(context)
      if (!resumed) {
        if (playbackGeneration === this.playbackGeneration) {
          this.setState({ ...this.state, error: PLAYBACK_BLOCKED_ERROR })
        }
        return
      }

      if (
        playbackGeneration !== this.playbackGeneration ||
        loadGeneration !== this.loadGeneration ||
        this.buffer !== buffer
      ) {
        return
      }

      if (state.status === 'ended' || this.offset >= buffer.duration) {
        this.offset = 0
      }

      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(input)
      this.source = source

      const startAt = context.currentTime
      this.startedAt = startAt
      source.onended = () => {
        if (playbackGeneration !== this.playbackGeneration) {
          return
        }

        if (this.source === source) {
          this.source = null
        }
        stopAndDisconnectSource(source)
        this.offset = buffer.duration
        this.setState({ source: this.fileSource('ended'), error: null })
      }

      source.start(startAt, this.offset)
      this.setState({ source: this.fileSource('playing'), error: null })
    } catch {
      if (playbackGeneration !== this.playbackGeneration) {
        return
      }

      this.stopSources()
      this.setState({
        source: this.fileSource('error'),
        error: 'Playback could not start. Try selecting the audio file again.',
      })
    }
  }

  pause(): void {
    if (this.state.source.kind !== 'file' || this.state.source.status !== 'playing') {
      return
    }

    this.offset = this.getCurrentTime()
    this.stopSources()
    this.setState({ source: this.fileSource('paused'), error: null })
  }

  async toggle(): Promise<void> {
    if (this.state.source.kind === 'file' && this.state.source.status === 'playing') {
      this.pause()
      return
    }

    await this.play()
  }

  seek(seconds: number): void {
    const buffer = this.buffer
    if (!buffer || this.state.source.kind !== 'file') {
      return
    }

    const wasPlaying = this.state.source.status === 'playing'
    const target = clampPlaybackTime(seconds, buffer.duration)
    this.stopSources()
    this.offset = target
    this.analysisRevision += 1

    if (wasPlaying && target < buffer.duration) {
      this.setState({ source: this.fileSource('paused'), error: null })
      void this.play()
      return
    }

    const status: PlaybackStatus =
      target >= buffer.duration
        ? 'ended'
        : this.state.source.status === 'ended' || this.state.source.status === 'ready'
          ? 'paused'
          : this.state.source.status
    this.setState({ source: this.fileSource(status), error: null })
  }

  setVolume(value: number): void {
    this.volume = clampVolume(value)
    const context = this.context
    const volumeNode = this.volumeNode
    if (!context || !volumeNode || context.state === 'closed') {
      return
    }

    const now = context.currentTime
    volumeNode.gain.cancelScheduledValues(now)
    volumeNode.gain.setTargetAtTime(this.volume, now, 0.015)
  }

  getVolume(): number {
    return this.volume
  }

  setMonitor(enabled: boolean): void {
    this.monitorConfigured = true
    this.monitorEnabled = enabled
    this.applyMonitorRouting()
  }

  getCurrentTime(): number {
    if (
      !this.buffer ||
      !this.context ||
      this.state.source.kind !== 'file' ||
      this.state.source.status !== 'playing'
    ) {
      return this.offset
    }

    return Math.min(
      this.buffer.duration,
      this.offset + Math.max(0, this.context.currentTime - this.startedAt),
    )
  }

  getDuration(): number {
    return this.state.source.kind === 'file' ? this.state.source.duration : 0
  }

  isPlaying(): boolean {
    return this.state.source.kind === 'file' && this.state.source.status === 'playing'
  }

  // ── analysis ─────────────────────────────────────────────────────────────

  readSpectrum(target: Uint8Array<ArrayBuffer>): void {
    if (!this.analyser) {
      target.fill(0)
      return
    }

    this.analyser.getByteFrequencyData(target)
  }

  readTimeDomain(target: Uint8Array<ArrayBuffer>): void {
    if (!this.analyser) {
      target.fill(128)
      return
    }

    this.analyser.getByteTimeDomainData(target)
  }

  readStereoTimeDomain(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>): void {
    left.fill(0)
    right.fill(0)

    const leftAnalyser = this.leftAnalyser
    const rightAnalyser = this.rightAnalyser
    if (!this.isAnalysing() || !leftAnalyser || !rightAnalyser) {
      return
    }

    if (left.length > 0) {
      leftAnalyser.getFloatTimeDomainData(left)
    }

    if (this.monoSource) {
      const length = Math.min(left.length, right.length)
      for (let index = 0; index < length; index += 1) {
        right[index] = left[index]!
      }
      return
    }

    if (right.length > 0) {
      rightAnalyser.getFloatTimeDomainData(right)
    }
  }

  getAnalysisFrameSize(): number {
    return this.leftAnalyser?.fftSize ?? this.config.fftSize
  }

  getAnalysisRevision(): number {
    return this.analysisRevision
  }

  getSampleRate(): number {
    return this.context?.sampleRate ?? this.config.sampleRate
  }

  getFftSize(): number {
    return this.analyser?.fftSize ?? this.config.fftSize
  }

  getFrequencyBinCount(): number {
    return this.analyser?.frequencyBinCount ?? Math.floor(this.config.fftSize / 2)
  }

  getSpectrumSettings(): SpectrumSettings {
    const fftSize = this.getFftSize()
    return {
      sampleRate: this.getSampleRate(),
      fftSize,
      frequencyBinCount: this.getFrequencyBinCount(),
      bandCount: this.config.bandCount,
      minFrequency: this.config.minFrequency,
      maxFrequency: this.config.maxFrequency,
    }
  }

  // ── taps ─────────────────────────────────────────────────────────────────

  createRecordingTap(): AudioRecordingTap | null {
    if (typeof MediaStream === 'undefined') {
      return null
    }

    this.disposeRecordingTap()
    const { context } = this.ensureGraph()
    const analyser = this.analyser
    if (context.state === 'closed' || !analyser) {
      return null
    }

    const destination = context.createMediaStreamDestination()
    analyser.connect(destination)
    this.recordingDestination = destination
    let disposed = false

    return {
      stream: destination.stream,
      dispose: () => {
        if (disposed) {
          return
        }

        disposed = true
        if (this.recordingDestination === destination) {
          this.recordingDestination = null
          try {
            analyser.disconnect(destination)
          } catch {
            // The export tap may already have been disconnected during teardown.
          }
        }
        destination.disconnect()
        for (const track of destination.stream.getTracks()) {
          track.stop()
        }
      },
    }
  }

  // ── lifecycle ────────────────────────────────────────────────────────────

  async dispose(): Promise<void> {
    this.loadGeneration += 1
    this.analysisRevision += 1
    this.stopAllSources()
    this.disposeRecordingTap()
    this.buffer = null
    this.offset = 0
    this.analyser?.disconnect()
    this.volumeNode?.disconnect()
    this.channelSplitter?.disconnect()
    this.leftAnalyser?.disconnect()
    this.rightAnalyser?.disconnect()
    this.input?.disconnect()

    const context = this.context
    this.context = null
    this.input = null
    this.analyser = null
    this.volumeNode = null
    this.channelSplitter = null
    this.leftAnalyser = null
    this.rightAnalyser = null
    this.monitorConnected = false
    this.setState(INITIAL_STATE)

    if (context && context.state !== 'closed') {
      await context.close()
    }
  }

  // ── internals ────────────────────────────────────────────────────────────

  private fileSource(status: PlaybackStatus): EngineState['source'] {
    return {
      kind: 'file',
      status,
      name: this.trackName,
      duration: this.buffer?.duration ?? 0,
    }
  }

  private isAnalysing(): boolean {
    const source = this.state.source
    if (source.kind === 'file') {
      return source.status === 'playing' && this.buffer !== null
    }
    if (source.kind === 'live') {
      return source.status === 'live' && this.liveNode !== null
    }
    return false
  }

  private ensureGraph(): AudioGraph {
    if (
      this.context &&
      this.input &&
      this.analyser &&
      this.volumeNode &&
      this.channelSplitter &&
      this.leftAnalyser &&
      this.rightAnalyser &&
      this.context.state !== 'closed'
    ) {
      return { context: this.context, input: this.input }
    }

    const context = new AudioContext()
    const input = context.createGain()
    input.gain.value = 1

    const analyser = context.createAnalyser()
    analyser.fftSize = this.config.fftSize
    analyser.smoothingTimeConstant = this.config.smoothingTimeConstant

    const volumeNode = context.createGain()
    volumeNode.gain.value = this.volume

    const channelSplitter = context.createChannelSplitter(2)
    const leftAnalyser = context.createAnalyser()
    const rightAnalyser = context.createAnalyser()
    leftAnalyser.fftSize = this.config.fftSize
    rightAnalyser.fftSize = this.config.fftSize

    input.connect(analyser)
    input.connect(channelSplitter)
    channelSplitter.connect(leftAnalyser, 0)
    channelSplitter.connect(rightAnalyser, 1)
    analyser.connect(volumeNode)

    if (this.monitorEnabled) {
      volumeNode.connect(context.destination)
      this.monitorConnected = true
    }

    this.context = context
    this.input = input
    this.analyser = analyser
    this.volumeNode = volumeNode
    this.channelSplitter = channelSplitter
    this.leftAnalyser = leftAnalyser
    this.rightAnalyser = rightAnalyser

    return { context, input }
  }

  private applyMonitorRouting(): void {
    const context = this.context
    const volumeNode = this.volumeNode
    if (!context || !volumeNode || context.state === 'closed') {
      return
    }

    if (this.monitorEnabled && !this.monitorConnected) {
      volumeNode.connect(context.destination)
      this.monitorConnected = true
    } else if (!this.monitorEnabled && this.monitorConnected) {
      volumeNode.disconnect(context.destination)
      this.monitorConnected = false
    }
  }

  private disposeRecordingTap(): void {
    const destination = this.recordingDestination
    if (!destination) {
      return
    }

    this.recordingDestination = null
    try {
      this.analyser?.disconnect(destination)
    } catch {
      // The analyser may already have been disconnected during disposal.
    }
    destination.disconnect()
    for (const track of destination.stream.getTracks()) {
      track.stop()
    }
  }

  private stopSources(): void {
    this.playbackGeneration += 1
    const source = this.source
    this.source = null
    stopAndDisconnectSource(source)
  }

  private stopLiveSource(): void {
    const node = this.liveNode
    const track = this.liveTrack
    this.liveNode = null
    this.liveTrack = null

    if (node) {
      try {
        node.disconnect()
      } catch {
        // The node may already have been disconnected.
      }
    }
    if (track) {
      track.onended = null
    }
    // The caller owns the MediaStream, so the track itself is never stopped here.
  }

  private stopAllSources(): void {
    this.stopSources()
    this.stopLiveSource()
  }

  private setState(state: EngineState): void {
    this.state = state
    for (const listener of this.listeners) {
      listener()
    }
  }
}
