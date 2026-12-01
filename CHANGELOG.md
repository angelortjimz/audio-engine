# Changelog

All notable changes to this project are documented here. This project follows
[Conventional Commits](https://www.conventionalcommits.org/).

## [0.1.1] - 2026-12-01

### Added

- `AudioEngine.readTimeDomain(bytes)` for byte-domain waveform/RMS reads.

## [0.1.0] - 2026-12-01

### Added

- Unified `AudioEngine` with pluggable sources: decoded file playback and live
  `MediaStream` input, both feeding the same spectrum + stereo analysis graph.
- `AudioFeatureExtractor` (level, intensity, impact, balance, width).
- `SpectrumProcessor` and `createFrequencyBands` for logarithmic FFT bands.
- `EnvelopeFollower` and `BandEnvelopes` smoothing helpers.
- `ModulationEngine` with 4 LFOs, chaos, envelope follower, and a target-agnostic
  routing matrix.
- Playback, validation, and formatting helpers.
- Vitest coverage for all pure modules.
