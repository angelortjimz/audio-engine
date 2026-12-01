"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  AUDIO_FEATURE_CONSTANTS: () => AUDIO_FEATURE_CONSTANTS,
  AudioEngine: () => AudioEngine,
  AudioFeatureExtractor: () => AudioFeatureExtractor,
  BandEnvelopes: () => BandEnvelopes,
  DEFAULT_CHAOS_CONFIG: () => DEFAULT_CHAOS_CONFIG,
  DEFAULT_ENGINE_CONFIG: () => DEFAULT_ENGINE_CONFIG,
  DEFAULT_ENVELOPE_CONFIG: () => DEFAULT_ENVELOPE_CONFIG,
  EnvelopeFollower: () => EnvelopeFollower,
  LFO_IDS: () => LFO_IDS,
  LFO_RATE_MOD_OFFSET: () => LFO_RATE_MOD_OFFSET,
  LFO_RATE_TARGETS: () => LFO_RATE_TARGETS,
  LFO_WAVEFORMS: () => LFO_WAVEFORMS,
  MAX_DELTA_SECONDS: () => MAX_DELTA_SECONDS,
  MOD_CONSTANTS: () => MOD_CONSTANTS,
  MOD_SOURCES: () => MOD_SOURCES,
  ModulationEngine: () => ModulationEngine,
  NEUTRAL_AUDIO_FEATURES: () => NEUTRAL_AUDIO_FEATURES,
  SOURCE_ORDER: () => SOURCE_ORDER,
  SPECTRUM_CONSTANTS: () => SPECTRUM_CONSTANTS,
  SpectrumProcessor: () => SpectrumProcessor,
  addRoute: () => addRoute,
  applyModulation: () => applyModulation,
  canModulateRate: () => canModulateRate,
  chaosOutput: () => chaosOutput,
  clamp: () => clamp,
  clampPlaybackTime: () => clampPlaybackTime,
  clampVolume: () => clampVolume,
  computeRmsLevel: () => computeRmsLevel,
  createDefaultModConfig: () => createDefaultModConfig,
  createEmptyLfo: () => createEmptyLfo,
  createFrequencyBands: () => createFrequencyBands,
  createNeutralAudioFeatures: () => createNeutralAudioFeatures,
  describeAudioFileIssue: () => describeAudioFileIssue,
  formatPlaybackTime: () => formatPlaybackTime,
  hashToUnit: () => hashToUnit,
  isLfoRateTarget: () => isLfoRateTarget,
  lfoOutput: () => lfoOutput,
  lfoPhase: () => lfoPhase,
  normalizeWaveformPoints: () => normalizeWaveformPoints,
  removeRoute: () => removeRoute,
  sampleCurve: () => sampleCurve,
  sampleWaveform: () => sampleWaveform,
  sanitizeModConfig: () => sanitizeModConfig
});
module.exports = __toCommonJS(index_exports);

// src/playback.ts
function clampPlaybackTime(value, duration) {
  if (!Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  const safeValue = Number.isFinite(value) ? value : 0;
  return Math.min(duration, Math.max(0, safeValue));
}
function clampVolume(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}
function formatPlaybackTime(seconds) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const totalSeconds = Math.floor(safeSeconds + 5e-4);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const remainingSeconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

// src/validation.ts
var AUDIO_EXTENSIONS = [
  ".aac",
  ".flac",
  ".m4a",
  ".mp3",
  ".oga",
  ".ogg",
  ".opus",
  ".wav",
  ".webm"
];
function hasAudioExtension(name) {
  const lowerName = name.toLowerCase();
  return AUDIO_EXTENSIONS.some((extension) => lowerName.endsWith(extension));
}
function describeAudioFileIssue(file) {
  if (!(file.size > 0)) {
    return {
      kind: "empty",
      message: "This file is empty. Choose an audio file that contains sound."
    };
  }
  if (file.type.startsWith("audio/") || hasAudioExtension(file.name)) {
    return null;
  }
  return {
    kind: "unsupported",
    message: "That file does not look like audio. Choose an MP3, WAV, or another audio file this browser can decode."
  };
}

// src/engine/types.ts
var DEFAULT_ENGINE_CONFIG = {
  fftSize: 2048,
  smoothingTimeConstant: 0.55,
  bandCount: 56,
  minFrequency: 40,
  maxFrequency: 16e3,
  sampleRate: 48e3,
  monitor: true
};

// src/engine/AudioEngine.ts
var DECODE_ERROR = "This file could not be decoded. Try an MP3, WAV, or another supported audio file.";
var EMPTY_AUDIO_ERROR = "This file contains no playable audio. Try another track.";
var AUDIO_CONTEXT_ERROR = "Web Audio is unavailable in this browser. Try a browser with audio support, such as Chromium.";
var PLAYBACK_BLOCKED_ERROR = "The browser blocked playback. Press Play again, and check that this site is allowed to play audio.";
var LIVE_INPUT_ERROR = "Live audio could not be started. Check that the microphone or input is available.";
var RESUME_TIMEOUT_MS = 1500;
var INITIAL_STATE = { source: { kind: "none" }, error: null };
function resumeAudioContext(context) {
  if (context.state !== "suspended") {
    return Promise.resolve(true);
  }
  return Promise.race([
    context.resume().then(
      () => true,
      () => false
    ),
    new Promise((resolve) => {
      globalThis.setTimeout(() => resolve(false), RESUME_TIMEOUT_MS);
    })
  ]).then((resumed) => resumed && context.state !== "suspended");
}
function stopAndDisconnectSource(source) {
  if (!source) {
    return;
  }
  source.onended = null;
  try {
    source.stop();
  } catch {
  }
  source.disconnect();
}
function toAudioFileLike(input) {
  if (input instanceof ArrayBuffer) {
    return null;
  }
  const name = typeof input.name === "string" ? input.name : "";
  return { name, size: input.size, type: input.type };
}
var AudioEngine = class {
  context = null;
  input = null;
  analyser = null;
  volumeNode = null;
  recordingDestination = null;
  channelSplitter = null;
  leftAnalyser = null;
  rightAnalyser = null;
  buffer = null;
  source = null;
  liveNode = null;
  liveTrack = null;
  state = INITIAL_STATE;
  listeners = /* @__PURE__ */ new Set();
  config;
  loadGeneration = 0;
  playbackGeneration = 0;
  analysisRevision = 0;
  startedAt = 0;
  offset = 0;
  volume = 1;
  trackName = "audio";
  monoSource = false;
  monitorEnabled;
  monitorConfigured = false;
  monitorConnected = false;
  constructor(config = {}) {
    this.config = {
      fftSize: config.fftSize ?? DEFAULT_ENGINE_CONFIG.fftSize,
      smoothingTimeConstant: config.smoothingTimeConstant ?? DEFAULT_ENGINE_CONFIG.smoothingTimeConstant,
      bandCount: config.bandCount ?? DEFAULT_ENGINE_CONFIG.bandCount,
      minFrequency: config.minFrequency ?? DEFAULT_ENGINE_CONFIG.minFrequency,
      maxFrequency: config.maxFrequency ?? DEFAULT_ENGINE_CONFIG.maxFrequency,
      sampleRate: config.sampleRate ?? DEFAULT_ENGINE_CONFIG.sampleRate,
      monitor: config.monitor ?? DEFAULT_ENGINE_CONFIG.monitor
    };
    this.monitorEnabled = this.config.monitor;
  }
  // ── state ────────────────────────────────────────────────────────────────
  getState = () => this.state;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  get sourceKind() {
    return this.state.source.kind;
  }
  // ── source ───────────────────────────────────────────────────────────────
  async loadFile(input) {
    const generation = ++this.loadGeneration;
    this.analysisRevision += 1;
    this.stopAllSources();
    this.buffer = null;
    this.offset = 0;
    this.monoSource = false;
    const fileLike = toAudioFileLike(input);
    this.trackName = fileLike?.name || "audio";
    const fileIssue = fileLike ? describeAudioFileIssue(fileLike) : null;
    if (fileIssue) {
      this.setState({
        source: this.fileSource("error"),
        error: fileIssue.message
      });
      return;
    }
    this.setState({ source: this.fileSource("loading"), error: null });
    let context;
    try {
      context = this.ensureGraph().context;
    } catch {
      if (generation !== this.loadGeneration) {
        return;
      }
      this.setState({ source: this.fileSource("error"), error: AUDIO_CONTEXT_ERROR });
      return;
    }
    try {
      const data = input instanceof ArrayBuffer ? input : await input.arrayBuffer();
      const buffer = await context.decodeAudioData(data);
      if (generation !== this.loadGeneration) {
        return;
      }
      if (!(buffer.duration > 0)) {
        this.buffer = null;
        this.setState({ source: this.fileSource("error"), error: EMPTY_AUDIO_ERROR });
        return;
      }
      this.buffer = buffer;
      this.offset = 0;
      this.monoSource = buffer.numberOfChannels === 1;
      this.setState({ source: this.fileSource("ready"), error: null });
    } catch {
      if (generation !== this.loadGeneration) {
        return;
      }
      this.buffer = null;
      this.setState({ source: this.fileSource("error"), error: DECODE_ERROR });
    }
  }
  setLiveInput(stream) {
    this.loadGeneration += 1;
    this.analysisRevision += 1;
    this.stopAllSources();
    if (!this.monitorConfigured) {
      this.monitorEnabled = false;
    }
    this.applyMonitorRouting();
    try {
      const { context, input } = this.ensureGraph();
      const node = context.createMediaStreamSource(stream);
      node.connect(input);
      this.liveNode = node;
      const track = stream.getAudioTracks()[0] ?? null;
      this.liveTrack = track;
      this.monoSource = node.channelCount === 1;
      if (track) {
        track.onended = () => {
          if (this.liveTrack !== track) {
            return;
          }
          this.liveTrack = null;
          if (this.state.source.kind === "live") {
            this.setState({ source: { kind: "live", status: "ended" }, error: null });
          }
        };
      }
      this.setState({ source: { kind: "live", status: "live" }, error: null });
    } catch {
      this.setState({ source: { kind: "live", status: "error" }, error: LIVE_INPUT_ERROR });
    }
  }
  clearSource() {
    this.loadGeneration += 1;
    this.analysisRevision += 1;
    this.stopAllSources();
    this.buffer = null;
    this.offset = 0;
    this.monoSource = false;
    this.setState({ source: { kind: "none" }, error: null });
  }
  // ── transport ────────────────────────────────────────────────────────────
  async play() {
    const buffer = this.buffer;
    const state = this.state.source;
    if (!buffer || state.kind !== "file" || state.status === "playing" || state.status === "loading") {
      return;
    }
    const loadGeneration = this.loadGeneration;
    const playbackGeneration = ++this.playbackGeneration;
    try {
      const { context, input } = this.ensureGraph();
      const resumed = await resumeAudioContext(context);
      if (!resumed) {
        if (playbackGeneration === this.playbackGeneration) {
          this.setState({ ...this.state, error: PLAYBACK_BLOCKED_ERROR });
        }
        return;
      }
      if (playbackGeneration !== this.playbackGeneration || loadGeneration !== this.loadGeneration || this.buffer !== buffer) {
        return;
      }
      if (state.status === "ended" || this.offset >= buffer.duration) {
        this.offset = 0;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(input);
      this.source = source;
      const startAt = context.currentTime;
      this.startedAt = startAt;
      source.onended = () => {
        if (playbackGeneration !== this.playbackGeneration) {
          return;
        }
        if (this.source === source) {
          this.source = null;
        }
        stopAndDisconnectSource(source);
        this.offset = buffer.duration;
        this.setState({ source: this.fileSource("ended"), error: null });
      };
      source.start(startAt, this.offset);
      this.setState({ source: this.fileSource("playing"), error: null });
    } catch {
      if (playbackGeneration !== this.playbackGeneration) {
        return;
      }
      this.stopSources();
      this.setState({
        source: this.fileSource("error"),
        error: "Playback could not start. Try selecting the audio file again."
      });
    }
  }
  pause() {
    if (this.state.source.kind !== "file" || this.state.source.status !== "playing") {
      return;
    }
    this.offset = this.getCurrentTime();
    this.stopSources();
    this.setState({ source: this.fileSource("paused"), error: null });
  }
  async toggle() {
    if (this.state.source.kind === "file" && this.state.source.status === "playing") {
      this.pause();
      return;
    }
    await this.play();
  }
  seek(seconds) {
    const buffer = this.buffer;
    if (!buffer || this.state.source.kind !== "file") {
      return;
    }
    const wasPlaying = this.state.source.status === "playing";
    const target = clampPlaybackTime(seconds, buffer.duration);
    this.stopSources();
    this.offset = target;
    this.analysisRevision += 1;
    if (wasPlaying && target < buffer.duration) {
      this.setState({ source: this.fileSource("paused"), error: null });
      void this.play();
      return;
    }
    const status = target >= buffer.duration ? "ended" : this.state.source.status === "ended" || this.state.source.status === "ready" ? "paused" : this.state.source.status;
    this.setState({ source: this.fileSource(status), error: null });
  }
  setVolume(value) {
    this.volume = clampVolume(value);
    const context = this.context;
    const volumeNode = this.volumeNode;
    if (!context || !volumeNode || context.state === "closed") {
      return;
    }
    const now = context.currentTime;
    volumeNode.gain.cancelScheduledValues(now);
    volumeNode.gain.setTargetAtTime(this.volume, now, 0.015);
  }
  getVolume() {
    return this.volume;
  }
  setMonitor(enabled) {
    this.monitorConfigured = true;
    this.monitorEnabled = enabled;
    this.applyMonitorRouting();
  }
  getCurrentTime() {
    if (!this.buffer || !this.context || this.state.source.kind !== "file" || this.state.source.status !== "playing") {
      return this.offset;
    }
    return Math.min(
      this.buffer.duration,
      this.offset + Math.max(0, this.context.currentTime - this.startedAt)
    );
  }
  getDuration() {
    return this.state.source.kind === "file" ? this.state.source.duration : 0;
  }
  isPlaying() {
    return this.state.source.kind === "file" && this.state.source.status === "playing";
  }
  // ── analysis ─────────────────────────────────────────────────────────────
  readSpectrum(target) {
    if (!this.analyser) {
      target.fill(0);
      return;
    }
    this.analyser.getByteFrequencyData(target);
  }
  readTimeDomain(target) {
    if (!this.analyser) {
      target.fill(128);
      return;
    }
    this.analyser.getByteTimeDomainData(target);
  }
  readStereoTimeDomain(left, right) {
    left.fill(0);
    right.fill(0);
    const leftAnalyser = this.leftAnalyser;
    const rightAnalyser = this.rightAnalyser;
    if (!this.isAnalysing() || !leftAnalyser || !rightAnalyser) {
      return;
    }
    if (left.length > 0) {
      leftAnalyser.getFloatTimeDomainData(left);
    }
    if (this.monoSource) {
      const length = Math.min(left.length, right.length);
      for (let index = 0; index < length; index += 1) {
        right[index] = left[index];
      }
      return;
    }
    if (right.length > 0) {
      rightAnalyser.getFloatTimeDomainData(right);
    }
  }
  getAnalysisFrameSize() {
    return this.leftAnalyser?.fftSize ?? this.config.fftSize;
  }
  getAnalysisRevision() {
    return this.analysisRevision;
  }
  getSampleRate() {
    return this.context?.sampleRate ?? this.config.sampleRate;
  }
  getFftSize() {
    return this.analyser?.fftSize ?? this.config.fftSize;
  }
  getFrequencyBinCount() {
    return this.analyser?.frequencyBinCount ?? Math.floor(this.config.fftSize / 2);
  }
  getSpectrumSettings() {
    const fftSize = this.getFftSize();
    return {
      sampleRate: this.getSampleRate(),
      fftSize,
      frequencyBinCount: this.getFrequencyBinCount(),
      bandCount: this.config.bandCount,
      minFrequency: this.config.minFrequency,
      maxFrequency: this.config.maxFrequency
    };
  }
  // ── taps ─────────────────────────────────────────────────────────────────
  createRecordingTap() {
    if (typeof MediaStream === "undefined") {
      return null;
    }
    this.disposeRecordingTap();
    const { context } = this.ensureGraph();
    const analyser = this.analyser;
    if (context.state === "closed" || !analyser) {
      return null;
    }
    const destination = context.createMediaStreamDestination();
    analyser.connect(destination);
    this.recordingDestination = destination;
    let disposed = false;
    return {
      stream: destination.stream,
      dispose: () => {
        if (disposed) {
          return;
        }
        disposed = true;
        if (this.recordingDestination === destination) {
          this.recordingDestination = null;
          try {
            analyser.disconnect(destination);
          } catch {
          }
        }
        destination.disconnect();
        for (const track of destination.stream.getTracks()) {
          track.stop();
        }
      }
    };
  }
  // ── lifecycle ────────────────────────────────────────────────────────────
  async dispose() {
    this.loadGeneration += 1;
    this.analysisRevision += 1;
    this.stopAllSources();
    this.disposeRecordingTap();
    this.buffer = null;
    this.offset = 0;
    this.analyser?.disconnect();
    this.volumeNode?.disconnect();
    this.channelSplitter?.disconnect();
    this.leftAnalyser?.disconnect();
    this.rightAnalyser?.disconnect();
    this.input?.disconnect();
    const context = this.context;
    this.context = null;
    this.input = null;
    this.analyser = null;
    this.volumeNode = null;
    this.channelSplitter = null;
    this.leftAnalyser = null;
    this.rightAnalyser = null;
    this.monitorConnected = false;
    this.setState(INITIAL_STATE);
    if (context && context.state !== "closed") {
      await context.close();
    }
  }
  // ── internals ────────────────────────────────────────────────────────────
  fileSource(status) {
    return {
      kind: "file",
      status,
      name: this.trackName,
      duration: this.buffer?.duration ?? 0
    };
  }
  isAnalysing() {
    const source = this.state.source;
    if (source.kind === "file") {
      return source.status === "playing" && this.buffer !== null;
    }
    if (source.kind === "live") {
      return source.status === "live" && this.liveNode !== null;
    }
    return false;
  }
  ensureGraph() {
    if (this.context && this.input && this.analyser && this.volumeNode && this.channelSplitter && this.leftAnalyser && this.rightAnalyser && this.context.state !== "closed") {
      return { context: this.context, input: this.input };
    }
    const context = new AudioContext();
    const input = context.createGain();
    input.gain.value = 1;
    const analyser = context.createAnalyser();
    analyser.fftSize = this.config.fftSize;
    analyser.smoothingTimeConstant = this.config.smoothingTimeConstant;
    const volumeNode = context.createGain();
    volumeNode.gain.value = this.volume;
    const channelSplitter = context.createChannelSplitter(2);
    const leftAnalyser = context.createAnalyser();
    const rightAnalyser = context.createAnalyser();
    leftAnalyser.fftSize = this.config.fftSize;
    rightAnalyser.fftSize = this.config.fftSize;
    input.connect(analyser);
    input.connect(channelSplitter);
    channelSplitter.connect(leftAnalyser, 0);
    channelSplitter.connect(rightAnalyser, 1);
    analyser.connect(volumeNode);
    if (this.monitorEnabled) {
      volumeNode.connect(context.destination);
      this.monitorConnected = true;
    }
    this.context = context;
    this.input = input;
    this.analyser = analyser;
    this.volumeNode = volumeNode;
    this.channelSplitter = channelSplitter;
    this.leftAnalyser = leftAnalyser;
    this.rightAnalyser = rightAnalyser;
    return { context, input };
  }
  applyMonitorRouting() {
    const context = this.context;
    const volumeNode = this.volumeNode;
    if (!context || !volumeNode || context.state === "closed") {
      return;
    }
    if (this.monitorEnabled && !this.monitorConnected) {
      volumeNode.connect(context.destination);
      this.monitorConnected = true;
    } else if (!this.monitorEnabled && this.monitorConnected) {
      volumeNode.disconnect(context.destination);
      this.monitorConnected = false;
    }
  }
  disposeRecordingTap() {
    const destination = this.recordingDestination;
    if (!destination) {
      return;
    }
    this.recordingDestination = null;
    try {
      this.analyser?.disconnect(destination);
    } catch {
    }
    destination.disconnect();
    for (const track of destination.stream.getTracks()) {
      track.stop();
    }
  }
  stopSources() {
    this.playbackGeneration += 1;
    const source = this.source;
    this.source = null;
    stopAndDisconnectSource(source);
  }
  stopLiveSource() {
    const node = this.liveNode;
    const track = this.liveTrack;
    this.liveNode = null;
    this.liveTrack = null;
    if (node) {
      try {
        node.disconnect();
      } catch {
      }
    }
    if (track) {
      track.onended = null;
    }
  }
  stopAllSources() {
    this.stopSources();
    this.stopLiveSource();
  }
  setState(state) {
    this.state = state;
    for (const listener of this.listeners) {
      listener();
    }
  }
};

// src/features.ts
var AUDIO_FEATURE_CONSTANTS = {
  silenceRms: 1e-4,
  zeroThreshold: 1e-6,
  levelAttackSeconds: 0.025,
  levelReleaseSeconds: 0.12,
  intensityAttackSeconds: 0.45,
  intensityReleaseSeconds: 0.9,
  impactBaselineAttackSeconds: 0.08,
  impactBaselineReleaseSeconds: 1.2,
  impactRefractorySeconds: 0.11,
  impactDecaySeconds: 0.16,
  impactMinimumRise: 0.055,
  impactRelativeRise: 0.65,
  impactStrengthReference: 0.35,
  impactMinimumStrength: 0.25
};
var NEUTRAL_AUDIO_FEATURES = Object.freeze({
  level: 0,
  intensity: 0,
  impact: 0,
  balance: 0,
  width: 0
});
function createNeutralAudioFeatures() {
  return { ...NEUTRAL_AUDIO_FEATURES };
}
function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}
function envelope(value, target, deltaSeconds, seconds) {
  const amount = 1 - Math.exp(-deltaSeconds / seconds);
  return value + (target - value) * amount;
}
function finiteSample(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(-1, value));
}
var AudioFeatureExtractor = class {
  result = createNeutralAudioFeatures();
  level = 0;
  intensity = 0;
  impact = 0;
  impactBaseline = 0;
  refractoryRemaining = 0;
  process(left, right, deltaSeconds) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return this.result;
    }
    const length = Math.min(left.length, right.length);
    let leftEnergy = 0;
    let rightEnergy = 0;
    let midEnergy = 0;
    let sideEnergy = 0;
    for (let index = 0; index < length; index += 1) {
      const leftSample = finiteSample(left[index]);
      const rightSample = finiteSample(right[index]);
      const mid = (leftSample + rightSample) * 0.5;
      const side = (leftSample - rightSample) * 0.5;
      leftEnergy += leftSample * leftSample;
      rightEnergy += rightSample * rightSample;
      midEnergy += mid * mid;
      sideEnergy += side * side;
    }
    const sampleDivisor = Math.max(1, length);
    leftEnergy /= sampleDivisor;
    rightEnergy /= sampleDivisor;
    midEnergy /= sampleDivisor;
    sideEnergy /= sampleDivisor;
    const rms = length > 0 ? Math.sqrt((leftEnergy + rightEnergy) * 0.5) : 0;
    const targetLevel = rms > AUDIO_FEATURE_CONSTANTS.silenceRms ? clamp01(rms) : 0;
    this.level = envelope(
      this.level,
      targetLevel,
      deltaSeconds,
      targetLevel > this.level ? AUDIO_FEATURE_CONSTANTS.levelAttackSeconds : AUDIO_FEATURE_CONSTANTS.levelReleaseSeconds
    );
    this.intensity = envelope(
      this.intensity,
      targetLevel,
      deltaSeconds,
      targetLevel > this.intensity ? AUDIO_FEATURE_CONSTANTS.intensityAttackSeconds : AUDIO_FEATURE_CONSTANTS.intensityReleaseSeconds
    );
    this.refractoryRemaining = Math.max(0, this.refractoryRemaining - deltaSeconds);
    this.impact *= Math.exp(-deltaSeconds / AUDIO_FEATURE_CONSTANTS.impactDecaySeconds);
    const rise = rms - this.impactBaseline;
    const threshold = Math.max(
      AUDIO_FEATURE_CONSTANTS.impactMinimumRise,
      this.impactBaseline * AUDIO_FEATURE_CONSTANTS.impactRelativeRise
    );
    let triggered = false;
    if (targetLevel > 0 && this.refractoryRemaining === 0 && rise >= threshold) {
      const strength = clamp01(
        Math.max(
          AUDIO_FEATURE_CONSTANTS.impactMinimumStrength,
          rise / AUDIO_FEATURE_CONSTANTS.impactStrengthReference
        )
      );
      this.impact = Math.max(this.impact, strength);
      this.refractoryRemaining = AUDIO_FEATURE_CONSTANTS.impactRefractorySeconds;
      triggered = true;
    }
    if (triggered) {
      this.impactBaseline = Math.max(this.impactBaseline, rms);
    } else {
      this.impactBaseline = envelope(
        this.impactBaseline,
        rms,
        deltaSeconds,
        rms > this.impactBaseline ? AUDIO_FEATURE_CONSTANTS.impactBaselineAttackSeconds : AUDIO_FEATURE_CONSTANTS.impactBaselineReleaseSeconds
      );
    }
    const stereoEnergy = Math.sqrt(leftEnergy) + Math.sqrt(rightEnergy);
    const balance = stereoEnergy > AUDIO_FEATURE_CONSTANTS.silenceRms * 2 ? (Math.sqrt(rightEnergy) - Math.sqrt(leftEnergy)) / stereoEnergy : 0;
    const midSideEnergy = midEnergy + sideEnergy;
    const width = midSideEnergy > AUDIO_FEATURE_CONSTANTS.silenceRms * AUDIO_FEATURE_CONSTANTS.silenceRms ? Math.sqrt(sideEnergy / midSideEnergy) : 0;
    if (targetLevel === 0 && this.level < AUDIO_FEATURE_CONSTANTS.zeroThreshold) {
      this.level = 0;
    }
    if (targetLevel === 0 && this.intensity < AUDIO_FEATURE_CONSTANTS.zeroThreshold) {
      this.intensity = 0;
    }
    if (this.impact < AUDIO_FEATURE_CONSTANTS.zeroThreshold) {
      this.impact = 0;
    }
    if (rms === 0 && this.impactBaseline < AUDIO_FEATURE_CONSTANTS.zeroThreshold) {
      this.impactBaseline = 0;
    }
    this.result.level = clamp01(this.level);
    this.result.intensity = clamp01(this.intensity);
    this.result.impact = clamp01(this.impact);
    this.result.balance = Math.min(1, Math.max(-1, balance));
    this.result.width = clamp01(width);
    return this.result;
  }
  reset() {
    this.level = 0;
    this.intensity = 0;
    this.impact = 0;
    this.impactBaseline = 0;
    this.refractoryRemaining = 0;
    this.result.level = 0;
    this.result.intensity = 0;
    this.result.impact = 0;
    this.result.balance = 0;
    this.result.width = 0;
  }
};

// src/math.ts
function clamp(value, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}
function hashToUnit(seed, index, slot, salt) {
  let value = (seed ^ Math.imul(index + 1, 2246822519) ^ Math.imul(slot + 1, 3266489917) ^ Math.imul(salt + 1, 2654435761)) >>> 0;
  value = Math.imul(value ^ value >>> 16, 2146121005);
  value = Math.imul(value ^ value >>> 15, 2221713035);
  value = (value ^ value >>> 16) >>> 0;
  return value / 4294967296;
}

// src/spectrum.ts
var SPECTRUM_CONSTANTS = {
  bandCount: 56,
  minFrequency: 40,
  maxFrequency: 16e3,
  noiseFloor: 0.035
};
function createFrequencyBands(settings) {
  const sampleRate = Math.max(1, settings.sampleRate);
  const fftSize = Math.max(2, settings.fftSize);
  const binCount = Math.max(1, Math.floor(settings.frequencyBinCount));
  const bandCount = Math.max(1, Math.floor(settings.bandCount ?? SPECTRUM_CONSTANTS.bandCount));
  const nyquist = sampleRate / 2;
  const minimum = clamp(settings.minFrequency ?? SPECTRUM_CONSTANTS.minFrequency, 1, nyquist);
  const maximum = clamp(settings.maxFrequency ?? SPECTRUM_CONSTANTS.maxFrequency, minimum, nyquist);
  const binWidth = sampleRate / fftSize;
  const bands = [];
  for (let index = 0; index < bandCount; index += 1) {
    const startFrequency = minimum * (maximum / minimum) ** (index / bandCount);
    const endFrequency = minimum * (maximum / minimum) ** ((index + 1) / bandCount);
    const firstBin = clamp(Math.floor(startFrequency / binWidth), 0, binCount - 1);
    const lastBin = clamp(
      Math.max(firstBin, Math.ceil(endFrequency / binWidth) - 1),
      0,
      binCount - 1
    );
    bands.push({ startBin: firstBin, endBin: lastBin });
  }
  return bands;
}
var SpectrumProcessor = class {
  bands;
  values;
  noiseFloor;
  constructor(settings) {
    this.bands = createFrequencyBands(settings);
    this.values = new Float32Array(this.bands.length);
    this.noiseFloor = settings.noiseFloor ?? SPECTRUM_CONSTANTS.noiseFloor;
  }
  process(data, gain) {
    if (data.length === 0) {
      this.values.fill(0);
      return this.values;
    }
    for (let bandIndex = 0; bandIndex < this.bands.length; bandIndex += 1) {
      const band = this.bands[bandIndex];
      const startBin = Math.min(band.startBin, data.length - 1);
      const endBin = Math.min(band.endBin, data.length - 1);
      let total = 0;
      let count = 0;
      for (let bin = startBin; bin <= endBin; bin += 1) {
        total += clamp(data[bin], 0, 255);
        count += 1;
      }
      const average = count > 0 ? total / count / 255 : 0;
      const withoutNoise = Math.max(0, average - this.noiseFloor);
      const normalized = withoutNoise / (1 - this.noiseFloor);
      this.values[bandIndex] = clamp(normalized * gain) ** 0.82;
    }
    return this.values;
  }
  get bandCount() {
    return this.bands.length;
  }
};

// src/envelope.ts
var MAX_DELTA_SECONDS = 0.1;
function computeRmsLevel(data) {
  if (data.length === 0) {
    return 0;
  }
  let sum = 0;
  for (let index = 0; index < data.length; index += 1) {
    const sample = (data[index] - 128) / 128;
    sum += sample * sample;
  }
  return Math.sqrt(sum / data.length);
}
var EnvelopeFollower = class {
  value = 0;
  update(level, deltaSeconds, attack, release) {
    const delta = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, MAX_DELTA_SECONDS);
    const target = clamp(Number.isFinite(level) ? level : 0, 0, 1);
    const timeConstant = Math.max(1e-3, target > this.value ? attack : release);
    const blend = 1 - Math.exp(-delta / timeConstant);
    this.value += (target - this.value) * blend;
    return this.value;
  }
  reset() {
    this.value = 0;
  }
};
var BandEnvelopes = class {
  values;
  constructor(bandCount) {
    this.values = new Float32Array(Math.max(0, bandCount));
  }
  update(input, deltaSeconds, attack, decay) {
    const delta = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, MAX_DELTA_SECONDS);
    const attackSeconds = Math.max(1e-3, attack);
    const decaySeconds = Math.max(1e-3, decay);
    for (let index = 0; index < this.values.length; index += 1) {
      const current = this.values[index];
      const target = clamp(Number.isFinite(input[index]) ? input[index] : 0);
      const timeConstant = target > current ? attackSeconds : decaySeconds;
      const blend = 1 - Math.exp(-delta / timeConstant);
      this.values[index] = current + (target - current) * blend;
    }
    return this.values;
  }
  reset() {
    this.values.fill(0);
  }
};

// src/modulation/chaos.ts
var CHAOS_SEED = 739982429;
function smoothstep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
function chaosOutput(config, trackTime) {
  const safeTime = Number.isFinite(trackTime) && trackTime >= 0 ? trackTime : 0;
  const rate = Number.isFinite(config.rate) && config.rate > 0 ? config.rate : 1;
  const interval = 1 / rate;
  const slot = Math.floor(safeTime / interval);
  const slotPhase = (safeTime - slot * interval) / interval;
  const current = hashToUnit(CHAOS_SEED, slot, 0, 0) * 2 - 1;
  if (config.sampleHold) {
    return current;
  }
  const next = hashToUnit(CHAOS_SEED, slot + 1, 0, 0) * 2 - 1;
  return current + (next - current) * smoothstep(slotPhase);
}

// src/modulation/constants.ts
var LFO_IDS = ["lfo1", "lfo2", "lfo3", "lfo4"];
var MOD_SOURCES = ["lfo1", "lfo2", "lfo3", "lfo4", "chaos", "env"];
var LFO_WAVEFORMS = [
  "sine",
  "triangle",
  "sawUp",
  "sawDown",
  "square",
  "custom"
];
var LFO_RATE_TARGETS = [
  "lfo1Rate",
  "lfo2Rate",
  "lfo3Rate",
  "lfo4Rate"
];
var MOD_CONSTANTS = {
  lfoRate: { min: 0.01, max: 30 },
  chaosRate: { min: 0.01, max: 30 },
  envelopeAttack: { min: 1e-3, max: 0.5 },
  envelopeRelease: { min: 0.01, max: 2 },
  maxWaveformPoints: 64
};
var LFO_RATE_MOD_OFFSET = 15;
var SOURCE_ORDER = {
  env: 0,
  chaos: 1,
  lfo1: 2,
  lfo2: 3,
  lfo3: 4,
  lfo4: 5
};
function isLfoRateTarget(target) {
  return LFO_RATE_TARGETS.includes(target);
}
function canModulateRate(sourceId, rateTarget) {
  const lfoId = rateTarget.slice(0, 4);
  return SOURCE_ORDER[sourceId] < SOURCE_ORDER[lfoId];
}
var DEFAULT_CHAOS_CONFIG = {
  rate: 1,
  sampleHold: false
};
var DEFAULT_ENVELOPE_CONFIG = {
  attack: 5e-3,
  release: 0.15
};
function createDefaultCustomPoints() {
  return [
    { phase: 0, value: 0 },
    { phase: 0.5, value: 1 }
  ];
}
function createEmptyLfo(id) {
  return {
    id,
    enabled: false,
    waveform: "sine",
    rateHz: 0.5,
    phase: 0,
    customPoints: createDefaultCustomPoints()
  };
}
function createDefaultModConfig() {
  return {
    lfos: LFO_IDS.map(createEmptyLfo),
    chaos: { ...DEFAULT_CHAOS_CONFIG },
    envelope: { ...DEFAULT_ENVELOPE_CONFIG },
    routes: []
  };
}

// src/modulation/waveform.ts
function sampleWaveform(waveform, phase, customPoints = []) {
  const normalized = phase - Math.floor(phase);
  switch (waveform) {
    case "sine":
      return Math.sin(normalized * Math.PI * 2);
    case "triangle":
      return 1 - 4 * Math.abs(normalized - 0.5);
    case "sawUp":
      return normalized * 2 - 1;
    case "sawDown":
      return 1 - normalized * 2;
    case "square":
      return normalized < 0.5 ? 1 : -1;
    case "custom":
      return sampleCurve(customPoints, normalized) * 2 - 1;
  }
}
function cyclicPoint(points, index) {
  const count = points.length;
  const wrapped = (index % count + count) % count;
  const cycle = Math.floor(index / count);
  return { phase: points[wrapped].phase + cycle, value: points[wrapped].value };
}
function sampleCurve(points, phase) {
  const count = points.length;
  if (count === 0) {
    return 0;
  }
  if (count === 1) {
    return clamp(points[0].value, 0, 1);
  }
  const normalized = phase - Math.floor(phase);
  let segment = -1;
  let local = normalized;
  if (normalized < points[0].phase) {
    segment = count - 1;
    local = normalized + 1;
  } else {
    for (let index = 0; index < count - 1; index += 1) {
      if (normalized < points[index + 1].phase) {
        segment = index;
        break;
      }
    }
    if (segment < 0) {
      segment = count - 1;
    }
  }
  const p0 = cyclicPoint(points, segment - 1);
  const p1 = cyclicPoint(points, segment);
  const p2 = cyclicPoint(points, segment + 1);
  const p3 = cyclicPoint(points, segment + 2);
  const width = p2.phase - p1.phase;
  if (width <= 0) {
    return clamp(p1.value, 0, 1);
  }
  const t = clamp((local - p1.phase) / width, 0, 1);
  const tangent1 = (p2.value - p0.value) / Math.max(1e-6, p2.phase - p0.phase);
  const tangent2 = (p3.value - p1.value) / Math.max(1e-6, p3.phase - p1.phase);
  const h00 = 2 * t * t * t - 3 * t * t + 1;
  const h10 = t * t * t - 2 * t * t + t;
  const h01 = -2 * t * t * t + 3 * t * t;
  const h11 = t * t * t - t * t;
  const value = h00 * p1.value + h10 * width * tangent1 + h01 * p2.value + h11 * width * tangent2;
  return clamp(value, 0, 1);
}

// src/modulation/lfo.ts
function lfoPhase(trackTime, rateHz, phase) {
  const safeTime = Number.isFinite(trackTime) && trackTime >= 0 ? trackTime : 0;
  const safeRate = Number.isFinite(rateHz) ? rateHz : 0;
  return (safeTime * safeRate + phase) % 1;
}
function lfoOutput(config, trackTime) {
  if (!config.enabled) {
    return 0;
  }
  const phase = lfoPhase(trackTime, config.rateHz, config.phase);
  return sampleWaveform(config.waveform, phase, config.customPoints);
}

// src/modulation/matrix.ts
function applyModulation(base, outputs, routes, specs) {
  const values = { ...base };
  for (const route of routes) {
    if (isLfoRateTarget(route.targetId)) {
      continue;
    }
    if (!(route.targetId in values)) {
      continue;
    }
    const spec = specs[route.targetId];
    if (!spec) {
      continue;
    }
    const source = outputs[route.sourceId];
    if (source === 0) {
      continue;
    }
    values[route.targetId] = clamp(
      values[route.targetId] + route.depth * source * spec.offset,
      spec.min,
      spec.max
    );
  }
  return values;
}

// src/modulation/engine.ts
var ModulationEngine = class {
  config;
  targets;
  follower = new EnvelopeFollower();
  outputs = {
    lfo1: 0,
    lfo2: 0,
    lfo3: 0,
    lfo4: 0,
    chaos: 0,
    env: 0
  };
  constructor(config, targets) {
    this.config = config;
    this.targets = targets;
  }
  setConfig(config) {
    this.config = config;
  }
  setTargets(targets) {
    this.targets = targets;
  }
  reset() {
    this.follower.reset();
  }
  resolve(base, trackTime, deltaSeconds, envelopeLevel) {
    this.outputs.env = this.follower.update(
      envelopeLevel,
      deltaSeconds,
      this.config.envelope.attack,
      this.config.envelope.release
    );
    this.outputs.chaos = chaosOutput(this.config.chaos, trackTime);
    for (const lfo of this.config.lfos) {
      this.outputs[lfo.id] = lfoOutput({ ...lfo, rateHz: this.resolveLfoRate(lfo) }, trackTime);
    }
    return applyModulation(base, this.outputs, this.config.routes, this.targets);
  }
  resolveLfoRate(lfo) {
    let rate = lfo.rateHz;
    const target = `${lfo.id}Rate`;
    for (const route of this.config.routes) {
      if (route.targetId !== target) {
        continue;
      }
      rate += this.outputs[route.sourceId] * route.depth * LFO_RATE_MOD_OFFSET;
    }
    return clamp(rate, MOD_CONSTANTS.lfoRate.min, MOD_CONSTANTS.lfoRate.max);
  }
};

// src/modulation/sanitize.ts
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function numberInRange(value, fallback, minimum, maximum) {
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, minimum, maximum) : fallback;
}
function isModSource(value) {
  return typeof value === "string" && MOD_SOURCES.includes(value);
}
function isLfoWaveform(value) {
  return typeof value === "string" && LFO_WAVEFORMS.includes(value);
}
function normalizeWaveformPoints(points) {
  const normalized = points.map((point) => ({
    phase: point.phase >= 1 ? 0 : clamp(point.phase, 0, 1),
    value: clamp(point.value, 0, 1)
  })).sort((a, b) => a.phase - b.phase);
  const deduped = [];
  for (const point of normalized) {
    const previous = deduped[deduped.length - 1];
    if (previous && previous.phase === point.phase) {
      previous.value = point.value;
    } else {
      deduped.push(point);
    }
  }
  if (deduped.length < 2) {
    return [
      { phase: 0, value: 0 },
      { phase: 0.5, value: 1 }
    ];
  }
  return deduped.slice(0, MOD_CONSTANTS.maxWaveformPoints);
}
function sanitizeCustomPoints(value) {
  if (!Array.isArray(value)) {
    return normalizeWaveformPoints([
      { phase: 0, value: 0 },
      { phase: 0.5, value: 1 }
    ]);
  }
  const points = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }
    if (typeof entry.phase === "number" && Number.isFinite(entry.phase) && typeof entry.value === "number" && Number.isFinite(entry.value)) {
      points.push({ phase: entry.phase, value: entry.value });
    }
  }
  return normalizeWaveformPoints(points);
}
function sanitizeLfo(value, id) {
  const record = isRecord(value) ? value : {};
  const rateHz = Math.round(
    numberInRange(record.rateHz, 0.5, MOD_CONSTANTS.lfoRate.min, MOD_CONSTANTS.lfoRate.max) * 100
  ) / 100;
  const phase = Math.round(numberInRange(record.phase, 0, 0, 1) * 1e3) / 1e3;
  return {
    id,
    enabled: typeof record.enabled === "boolean" ? record.enabled : false,
    waveform: isLfoWaveform(record.waveform) ? record.waveform : "sine",
    rateHz,
    phase,
    customPoints: sanitizeCustomPoints(record.customPoints)
  };
}
function sanitizeRoutes(value, validTargets) {
  if (!Array.isArray(value)) {
    return [];
  }
  const routes = [];
  for (const entry of value) {
    if (!isRecord(entry) || !isModSource(entry.sourceId)) {
      continue;
    }
    const targetValid = typeof entry.targetId === "string" && (validTargets.includes(entry.targetId) || isLfoRateTarget(entry.targetId));
    if (!targetValid) {
      continue;
    }
    const targetId = entry.targetId;
    if (isLfoRateTarget(targetId) && !canModulateRate(entry.sourceId, targetId)) {
      continue;
    }
    const depth = Math.round(numberInRange(entry.depth, 0, -1, 1) * 100) / 100;
    if (depth === 0) {
      continue;
    }
    const existingIndex = routes.findIndex(
      (route) => route.sourceId === entry.sourceId && route.targetId === targetId
    );
    if (existingIndex >= 0) {
      routes.splice(existingIndex, 1);
    }
    routes.push({ sourceId: entry.sourceId, targetId, depth });
  }
  return routes;
}
function sanitizeChaos(value) {
  const record = isRecord(value) ? value : {};
  const rate = Math.round(
    numberInRange(
      record.rate,
      DEFAULT_CHAOS_CONFIG.rate,
      MOD_CONSTANTS.chaosRate.min,
      MOD_CONSTANTS.chaosRate.max
    ) * 100
  ) / 100;
  return {
    rate,
    sampleHold: typeof record.sampleHold === "boolean" ? record.sampleHold : DEFAULT_CHAOS_CONFIG.sampleHold
  };
}
function sanitizeEnvelope(value) {
  const record = isRecord(value) ? value : {};
  const attack = Math.round(
    numberInRange(
      record.attack,
      DEFAULT_ENVELOPE_CONFIG.attack,
      MOD_CONSTANTS.envelopeAttack.min,
      MOD_CONSTANTS.envelopeAttack.max
    ) * 1e3
  ) / 1e3;
  const release = Math.round(
    numberInRange(
      record.release,
      DEFAULT_ENVELOPE_CONFIG.release,
      MOD_CONSTANTS.envelopeRelease.min,
      MOD_CONSTANTS.envelopeRelease.max
    ) * 1e3
  ) / 1e3;
  return { attack, release };
}
function sanitizeModConfig(value, validTargets) {
  const record = isRecord(value) ? value : {};
  const sources = Array.isArray(record.lfos) ? record.lfos : [];
  return {
    lfos: LFO_IDS.map((id, index) => sanitizeLfo(sources[index], id)),
    chaos: sanitizeChaos(record.chaos),
    envelope: sanitizeEnvelope(record.envelope),
    routes: sanitizeRoutes(record.routes, validTargets)
  };
}
function addRoute(routes, sourceId, targetId, depth) {
  return [
    ...routes.filter((entry) => !(entry.sourceId === sourceId && entry.targetId === targetId)),
    { sourceId, targetId, depth }
  ];
}
function removeRoute(routes, sourceId, targetId) {
  return routes.filter((entry) => !(entry.sourceId === sourceId && entry.targetId === targetId));
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AUDIO_FEATURE_CONSTANTS,
  AudioEngine,
  AudioFeatureExtractor,
  BandEnvelopes,
  DEFAULT_CHAOS_CONFIG,
  DEFAULT_ENGINE_CONFIG,
  DEFAULT_ENVELOPE_CONFIG,
  EnvelopeFollower,
  LFO_IDS,
  LFO_RATE_MOD_OFFSET,
  LFO_RATE_TARGETS,
  LFO_WAVEFORMS,
  MAX_DELTA_SECONDS,
  MOD_CONSTANTS,
  MOD_SOURCES,
  ModulationEngine,
  NEUTRAL_AUDIO_FEATURES,
  SOURCE_ORDER,
  SPECTRUM_CONSTANTS,
  SpectrumProcessor,
  addRoute,
  applyModulation,
  canModulateRate,
  chaosOutput,
  clamp,
  clampPlaybackTime,
  clampVolume,
  computeRmsLevel,
  createDefaultModConfig,
  createEmptyLfo,
  createFrequencyBands,
  createNeutralAudioFeatures,
  describeAudioFileIssue,
  formatPlaybackTime,
  hashToUnit,
  isLfoRateTarget,
  lfoOutput,
  lfoPhase,
  normalizeWaveformPoints,
  removeRoute,
  sampleCurve,
  sampleWaveform,
  sanitizeModConfig
});
//# sourceMappingURL=index.cjs.map