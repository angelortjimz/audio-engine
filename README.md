# @angelortjimz/audio-engine

A dependency-free, framework-agnostic Web Audio engine for playback, live input,
real-time analysis, and modulation. Extracted and unified from the audio layers
of [`typo`](https://github.com/angelortjimz/typo) and
[`geo`](https://github.com/angelortjimz/geo).

The same analysis graph drives a decoded file and a live microphone/interface,
so the per-frame code you write is identical for both.

- **Zero runtime dependencies** — pure Web Audio API.
- **Framework-agnostic** — no React/Vue/Svelte. A vanilla `subscribe`/`getState`
  API works from a `requestAnimationFrame` loop or any event system.
- **ESM + CJS** with TypeScript declarations, no build step for consumers
  (committed `dist/`).

## Install

Consume directly from GitHub — no npm registry required:

```bash
pnpm add github:angelortjimz/audio-engine        # latest
pnpm add github:angelortjimz/audio-engine#v0.1.0 # pinned tag
```

## Quick start

### File playback + reactive analysis

```ts
import { AudioEngine, AudioFeatureExtractor, SpectrumProcessor } from '@angelortjimz/audio-engine'

const engine = new AudioEngine()
const features = new AudioFeatureExtractor()
const spectrum = new SpectrumProcessor(engine.getSpectrumSettings())

engine.subscribe(render)

await engine.loadFile(file) // File | Blob | ArrayBuffer
await engine.play()

const left = new Float32Array(engine.getAnalysisFrameSize())
const right = new Float32Array(engine.getAnalysisFrameSize())
const fft = new Uint8Array(engine.getFrequencyBinCount())

function render(deltaSeconds) {
  engine.readSpectrum(fft)
  engine.readStereoTimeDomain(left, right)

  const bands = spectrum.process(fft, gain)              // log-band spectrum
  const { level, impact, balance, width } = features.process(left, right, deltaSeconds)

  // ...drive your visuals
}
```

### Live input (mic / interface / line-in)

```ts
const engine = new AudioEngine({ monitor: false }) // do NOT feed the house audio back

engine.setLiveInput(await navigator.mediaDevices.getUserMedia({ audio: true }))

// the same render() body as above works unchanged
```

`monitor: false` (or `engine.setMonitor(false)`) disconnects the analysis signal
from the speakers, which is essential for live inputs to avoid feedback.

## API

### `AudioEngine`

| Area | Members |
| --- | --- |
| Source | `loadFile(input)`, `setLiveInput(stream)`, `clearSource()`, `sourceKind` |
| Transport | `play()`, `pause()`, `toggle()`, `seek(s)`, `setVolume(v)`, `getVolume()`, `setMonitor(b)`, `getCurrentTime()`, `getDuration()`, `isPlaying()` |
| Analysis | `readSpectrum(fft)`, `readTimeDomain(bytes)`, `readStereoTimeDomain(left, right)`, `getAnalysisFrameSize()`, `getAnalysisRevision()`, `getSampleRate()`, `getFftSize()`, `getFrequencyBinCount()`, `getSpectrumSettings()` |
| Taps | `createRecordingTap()` |
| Lifecycle | `subscribe(listener)`, `getState()`, `dispose()` |

### Pure, source-agnostic modules

- `AudioFeatureExtractor` — `level`, `intensity`, `impact`, `balance`, `width`.
- `SpectrumProcessor` + `createFrequencyBands` — logarithmic FFT bands.
- `EnvelopeFollower` + `BandEnvelopes` — attack/release smoothing.
- `ModulationEngine` — 4 LFOs, chaos, envelope follower, and a routing matrix
  over app-defined targets. See `src/modulation`.

## Development

Requires Node ≥ 20 and pnpm (pinned by `packageManager`).

```bash
pnpm install
pnpm test        # Vitest
pnpm typecheck   # strict tsc
pnpm build       # tsup → dist/ (ESM + CJS + .d.ts)
```

`dist/` is committed so consumers installing via a `github:` URL need no toolchain.

## Commit convention

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
`chore:`, `docs:`, `test:`, `refactor:`. One logical change per commit.

## License

No license has been chosen yet.
