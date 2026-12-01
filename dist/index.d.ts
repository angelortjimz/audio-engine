interface FrequencyBand {
    startBin: number;
    endBin: number;
}
interface SpectrumSettings {
    sampleRate: number;
    fftSize: number;
    frequencyBinCount: number;
    bandCount?: number;
    minFrequency?: number;
    maxFrequency?: number;
    noiseFloor?: number;
}
declare const SPECTRUM_CONSTANTS: {
    readonly bandCount: 56;
    readonly minFrequency: 40;
    readonly maxFrequency: 16000;
    readonly noiseFloor: 0.035;
};
/**
 * Builds logarithmically spaced FFT bins, low to high frequency. Bins are
 * clamped to the available frequency data so callers can use them directly.
 */
declare function createFrequencyBands(settings: SpectrumSettings): FrequencyBand[];
/**
 * Collapses raw FFT byte data into a fixed set of logarithmic bands, applies a
 * noise floor and a perceptual response curve, and returns a reusable buffer.
 */
declare class SpectrumProcessor {
    private readonly bands;
    private readonly values;
    private readonly noiseFloor;
    constructor(settings: SpectrumSettings);
    process(data: ArrayLike<number>, gain: number): Float32Array;
    get bandCount(): number;
}

type PlaybackStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'error';
type LiveStatus = 'connecting' | 'live' | 'ended' | 'error';
type FileSourceState = {
    kind: 'file';
    status: PlaybackStatus;
    name: string;
    duration: number;
};
type LiveSourceState = {
    kind: 'live';
    status: LiveStatus;
};
type SourceState = {
    kind: 'none';
} | FileSourceState | LiveSourceState;
interface EngineState {
    source: SourceState;
    error: string | null;
}
interface EngineConfig {
    /** FFT size for the spectrum and stereo analysers. Default 2048. */
    fftSize?: number;
    /** Smoothing applied to the mono spectrum analyser. Default 0.55. */
    smoothingTimeConstant?: number;
    /** Number of logarithmic spectrum bands. Default 56. */
    bandCount?: number;
    /** Lowest band frequency in Hz. Default 40. */
    minFrequency?: number;
    /** Highest band frequency in Hz. Default 16000. */
    maxFrequency?: number;
    /** Fallback sample rate before an AudioContext exists. Default 48000. */
    sampleRate?: number;
    /**
     * Route the analysed signal to the speakers. Default true. Set false (or use
     * `setMonitor(false)`) for live inputs to avoid feeding the house audio back
     * through the speakers.
     */
    monitor?: boolean;
}
interface AudioRecordingTap {
    stream: MediaStream;
    dispose: () => void;
}
declare const DEFAULT_ENGINE_CONFIG: {
    readonly fftSize: 2048;
    readonly smoothingTimeConstant: 0.55;
    readonly bandCount: 56;
    readonly minFrequency: 40;
    readonly maxFrequency: 16000;
    readonly sampleRate: 48000;
    readonly monitor: true;
};

/**
 * A framework-agnostic Web Audio engine. Owns the context and analysis graph,
 * and hosts either a decoded file or a live input as its source. Both sources
 * feed the same downstream analysis (spectrum + stereo time-domain), so the
 * consumer's per-frame code is identical whether the audio is a file or a mic.
 */
declare class AudioEngine {
    private context;
    private input;
    private analyser;
    private volumeNode;
    private recordingDestination;
    private channelSplitter;
    private leftAnalyser;
    private rightAnalyser;
    private buffer;
    private source;
    private liveNode;
    private liveTrack;
    private state;
    private readonly listeners;
    private readonly config;
    private loadGeneration;
    private playbackGeneration;
    private analysisRevision;
    private startedAt;
    private offset;
    private volume;
    private trackName;
    private monoSource;
    private monitorEnabled;
    private monitorConfigured;
    private monitorConnected;
    constructor(config?: EngineConfig);
    getState: () => EngineState;
    subscribe: (listener: () => void) => (() => void);
    get sourceKind(): 'none' | 'file' | 'live';
    loadFile(input: File | Blob | ArrayBuffer): Promise<void>;
    setLiveInput(stream: MediaStream): void;
    clearSource(): void;
    play(): Promise<void>;
    pause(): void;
    toggle(): Promise<void>;
    seek(seconds: number): void;
    setVolume(value: number): void;
    getVolume(): number;
    setMonitor(enabled: boolean): void;
    getCurrentTime(): number;
    getDuration(): number;
    isPlaying(): boolean;
    readSpectrum(target: Uint8Array<ArrayBuffer>): void;
    readTimeDomain(target: Uint8Array<ArrayBuffer>): void;
    readStereoTimeDomain(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>): void;
    getAnalysisFrameSize(): number;
    getAnalysisRevision(): number;
    getSampleRate(): number;
    getFftSize(): number;
    getFrequencyBinCount(): number;
    getSpectrumSettings(): SpectrumSettings;
    createRecordingTap(): AudioRecordingTap | null;
    dispose(): Promise<void>;
    private fileSource;
    private isAnalysing;
    private ensureGraph;
    private applyMonitorRouting;
    private disposeRecordingTap;
    private stopSources;
    private stopLiveSource;
    private stopAllSources;
    private setState;
}

interface AudioFeatures {
    level: number;
    intensity: number;
    impact: number;
    balance: number;
    width: number;
}
declare const AUDIO_FEATURE_CONSTANTS: {
    readonly silenceRms: 0.0001;
    readonly zeroThreshold: 0.000001;
    readonly levelAttackSeconds: 0.025;
    readonly levelReleaseSeconds: 0.12;
    readonly intensityAttackSeconds: 0.45;
    readonly intensityReleaseSeconds: 0.9;
    readonly impactBaselineAttackSeconds: 0.08;
    readonly impactBaselineReleaseSeconds: 1.2;
    readonly impactRefractorySeconds: 0.11;
    readonly impactDecaySeconds: 0.16;
    readonly impactMinimumRise: 0.055;
    readonly impactRelativeRise: 0.65;
    readonly impactStrengthReference: 0.35;
    readonly impactMinimumStrength: 0.25;
};
declare const NEUTRAL_AUDIO_FEATURES: Readonly<AudioFeatures>;
declare function createNeutralAudioFeatures(): AudioFeatures;
/**
 * Turns a frame of stereo time-domain samples into bounded, smoothed features
 * (`level`, `intensity`, `impact`, `balance`, `width`). Pure and source-agnostic:
 * feed it the left/right buffers from either a decoded file or a live input.
 */
declare class AudioFeatureExtractor {
    private readonly result;
    private level;
    private intensity;
    private impact;
    private impactBaseline;
    private refractoryRemaining;
    process(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>, deltaSeconds: number): Readonly<AudioFeatures>;
    reset(): void;
}

declare const MAX_DELTA_SECONDS = 0.1;
/** RMS of byte-domain (0..255) time-domain data, mapped to 0..1. */
declare function computeRmsLevel(data: ArrayLike<number>): number;
/** Single-value attack/release smoother. */
declare class EnvelopeFollower {
    private value;
    update(level: number, deltaSeconds: number, attack: number, release: number): number;
    reset(): void;
}
/** Per-band attack/decay smoothing, useful for smoothing a spectrum over time. */
declare class BandEnvelopes {
    private readonly values;
    constructor(bandCount: number);
    update(input: ArrayLike<number>, deltaSeconds: number, attack: number, decay: number): Float32Array;
    reset(): void;
}

type LfoId = 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4';
type ModSourceId = LfoId | 'chaos' | 'env';
type LfoWaveformId = 'sine' | 'triangle' | 'sawUp' | 'sawDown' | 'square' | 'custom';
type LfoRateTargetId = 'lfo1Rate' | 'lfo2Rate' | 'lfo3Rate' | 'lfo4Rate';
interface WaveformPoint {
    phase: number;
    value: number;
}
interface LfoConfig {
    id: LfoId;
    enabled: boolean;
    waveform: LfoWaveformId;
    rateHz: number;
    phase: number;
    customPoints: WaveformPoint[];
}
interface ChaosLfoConfig {
    rate: number;
    sampleHold: boolean;
}
interface EnvelopeFollowerConfig {
    attack: number;
    release: number;
}
interface ModRoute {
    sourceId: ModSourceId;
    targetId: string;
    depth: number;
}
interface ModConfig {
    lfos: LfoConfig[];
    chaos: ChaosLfoConfig;
    envelope: EnvelopeFollowerConfig;
    routes: ModRoute[];
}
/**
 * Describes one modulatable target: how far a full-depth bipolar source can
 * move it (`offset`) and the clamp range applied after summing routes.
 */
interface ModTargetSpec {
    offset: number;
    min: number;
    max: number;
}
type ModTargetSpecs = Record<string, ModTargetSpec>;
type ModTargetValues = Record<string, number>;
type SourceOutputs = Record<ModSourceId, number>;

/**
 * Evaluates LFOs, chaos, and an envelope follower, resolves LFO-rate
 * cross-modulation, and applies routes onto a base value set. Targets are
 * app-defined via `ModTargetSpecs`, keeping the engine source-agnostic.
 */
declare class ModulationEngine {
    private config;
    private targets;
    private readonly follower;
    private readonly outputs;
    constructor(config: ModConfig, targets: ModTargetSpecs);
    setConfig(config: ModConfig): void;
    setTargets(targets: ModTargetSpecs): void;
    reset(): void;
    resolve(base: ModTargetValues, trackTime: number, deltaSeconds: number, envelopeLevel: number): ModTargetValues;
    private resolveLfoRate;
}

declare const LFO_IDS: readonly LfoId[];
declare const MOD_SOURCES: readonly ModSourceId[];
declare const LFO_WAVEFORMS: readonly LfoWaveformId[];
declare const LFO_RATE_TARGETS: readonly LfoRateTargetId[];
declare const MOD_CONSTANTS: {
    readonly lfoRate: {
        readonly min: 0.01;
        readonly max: 30;
    };
    readonly chaosRate: {
        readonly min: 0.01;
        readonly max: 30;
    };
    readonly envelopeAttack: {
        readonly min: 0.001;
        readonly max: 0.5;
    };
    readonly envelopeRelease: {
        readonly min: 0.01;
        readonly max: 2;
    };
    readonly maxWaveformPoints: 64;
};
/** Maximum absolute change a full-depth bipolar route can apply to an LFO rate. */
declare const LFO_RATE_MOD_OFFSET = 15;
/**
 * Fixed acyclic evaluation order. A source may only modulate targets that are
 * evaluated later, so cross-modulation can never form a feedback loop.
 */
declare const SOURCE_ORDER: Record<ModSourceId, number>;
declare function isLfoRateTarget(target: string): target is LfoRateTargetId;
declare function canModulateRate(sourceId: ModSourceId, rateTarget: LfoRateTargetId): boolean;
declare const DEFAULT_CHAOS_CONFIG: ChaosLfoConfig;
declare const DEFAULT_ENVELOPE_CONFIG: EnvelopeFollowerConfig;
declare function createEmptyLfo(id: LfoId): LfoConfig;
declare function createDefaultModConfig(): ModConfig;

declare function chaosOutput(config: ChaosLfoConfig, trackTime: number): number;

declare function lfoPhase(trackTime: number, rateHz: number, phase: number): number;
declare function lfoOutput(config: LfoConfig, trackTime: number): number;

/**
 * Sums route contributions onto a base value set, then clamps each modulated
 * target to its spec. LFO-rate routes are resolved during source evaluation
 * (see `ModulationEngine`), not here.
 */
declare function applyModulation(base: ModTargetValues, outputs: SourceOutputs, routes: readonly ModRoute[], specs: ModTargetSpecs): ModTargetValues;

declare function normalizeWaveformPoints(points: readonly WaveformPoint[]): WaveformPoint[];
/**
 * Normalizes arbitrary input into a valid `ModConfig`. `validTargets` is the
 * app's own set of modulatable target keys; LFO-rate targets are always allowed.
 */
declare function sanitizeModConfig(value: unknown, validTargets: readonly string[]): ModConfig;
declare function addRoute(routes: readonly ModRoute[], sourceId: ModSourceId, targetId: string, depth: number): ModRoute[];
declare function removeRoute(routes: readonly ModRoute[], sourceId: ModSourceId, targetId: string): ModRoute[];

declare function sampleWaveform(waveform: LfoWaveformId, phase: number, customPoints?: readonly WaveformPoint[]): number;
declare function sampleCurve(points: readonly WaveformPoint[], phase: number): number;

declare function clampPlaybackTime(value: number, duration: number): number;
declare function clampVolume(value: number): number;
declare function formatPlaybackTime(seconds: number): string;

interface AudioFileLike {
    name: string;
    size: number;
    type: string;
}
interface AudioFileIssue {
    kind: 'empty' | 'unsupported';
    message: string;
}
/**
 * Rejects obviously unusable files before they reach Web Audio. Browsers report
 * inconsistent MIME types for local files, so a known audio extension is also
 * accepted when the type is missing.
 */
declare function describeAudioFileIssue(file: AudioFileLike): AudioFileIssue | null;

declare function clamp(value: number, minimum?: number, maximum?: number): number;
/**
 * Deterministic unit-interval hash. Kept as its own function so the chaos LFO
 * and any consumer-side seeded randomness stay stable across releases.
 */
declare function hashToUnit(seed: number, index: number, slot: number, salt: number): number;

export { AUDIO_FEATURE_CONSTANTS, AudioEngine, AudioFeatureExtractor, type AudioFeatures, type AudioFileIssue, type AudioFileLike, type AudioRecordingTap, BandEnvelopes, type ChaosLfoConfig, DEFAULT_CHAOS_CONFIG, DEFAULT_ENGINE_CONFIG, DEFAULT_ENVELOPE_CONFIG, type EngineConfig, type EngineState, EnvelopeFollower, type EnvelopeFollowerConfig, type FileSourceState, type FrequencyBand, LFO_IDS, LFO_RATE_MOD_OFFSET, LFO_RATE_TARGETS, LFO_WAVEFORMS, type LfoConfig, type LfoId, type LfoRateTargetId, type LfoWaveformId, type LiveSourceState, type LiveStatus, MAX_DELTA_SECONDS, MOD_CONSTANTS, MOD_SOURCES, type ModConfig, type ModRoute, type ModSourceId, type ModTargetSpec, type ModTargetSpecs, type ModTargetValues, ModulationEngine, NEUTRAL_AUDIO_FEATURES, type PlaybackStatus, SOURCE_ORDER, SPECTRUM_CONSTANTS, type SourceOutputs, type SourceState, SpectrumProcessor, type SpectrumSettings, type WaveformPoint, addRoute, applyModulation, canModulateRate, chaosOutput, clamp, clampPlaybackTime, clampVolume, computeRmsLevel, createDefaultModConfig, createEmptyLfo, createFrequencyBands, createNeutralAudioFeatures, describeAudioFileIssue, formatPlaybackTime, hashToUnit, isLfoRateTarget, lfoOutput, lfoPhase, normalizeWaveformPoints, removeRoute, sampleCurve, sampleWaveform, sanitizeModConfig };
