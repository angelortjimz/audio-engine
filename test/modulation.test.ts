import { describe, expect, it } from 'vitest'
import {
  ModulationEngine,
  addRoute,
  applyModulation,
  chaosOutput,
  createDefaultModConfig,
  lfoPhase,
  removeRoute,
  sampleWaveform,
  sanitizeModConfig,
} from '../src/modulation'

describe('sampleWaveform', () => {
  it('samples sine', () => {
    expect(sampleWaveform('sine', 0)).toBeCloseTo(0, 5)
    expect(sampleWaveform('sine', 0.25)).toBeCloseTo(1, 5)
    expect(sampleWaveform('sine', 0.75)).toBeCloseTo(-1, 5)
  })

  it('samples square', () => {
    expect(sampleWaveform('square', 0.25)).toBe(1)
    expect(sampleWaveform('square', 0.75)).toBe(-1)
  })

  it('samples sawUp', () => {
    expect(sampleWaveform('sawUp', 0)).toBe(-1)
    expect(sampleWaveform('sawUp', 0.5)).toBeCloseTo(0, 5)
  })
})

describe('lfoPhase', () => {
  it('wraps to [0, 1)', () => {
    expect(lfoPhase(1, 0.5, 0)).toBeCloseTo(0.5, 5)
    expect(lfoPhase(2, 0.5, 0)).toBeCloseTo(0, 5)
    expect(lfoPhase(0, 0, 0.25)).toBeCloseTo(0.25, 5)
  })
})

describe('chaosOutput', () => {
  it('stays within [-1, 1]', () => {
    const config = { rate: 1, sampleHold: false }
    for (let time = 0; time < 10; time += 0.3) {
      const value = chaosOutput(config, time)
      expect(value).toBeGreaterThanOrEqual(-1)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})

describe('applyModulation', () => {
  const specs = { gain: { offset: 1.5, min: 0, max: 4 } }
  const outputs = { lfo1: 1, lfo2: 0, lfo3: 0, lfo4: 0, chaos: 0, env: 0 }

  it('adds a scaled route contribution', () => {
    const result = applyModulation(
      { gain: 1 },
      outputs,
      [{ sourceId: 'lfo1', targetId: 'gain', depth: 0.5 }],
      specs,
    )
    expect(result.gain).toBeCloseTo(1.75, 5)
  })

  it('clamps to the target range', () => {
    const result = applyModulation(
      { gain: 1 },
      outputs,
      [{ sourceId: 'lfo1', targetId: 'gain', depth: 1 }],
      { gain: { offset: 10, min: 0, max: 4 } },
    )
    expect(result.gain).toBe(4)
  })
})

describe('ModulationEngine', () => {
  it('resolves an LFO route against a target', () => {
    const specs = { gain: { offset: 1.5, min: 0, max: 4 } }
    const config = createDefaultModConfig()
    config.lfos[0] = {
      ...config.lfos[0]!,
      enabled: true,
      waveform: 'sine',
      rateHz: 1,
      phase: 0,
    }
    config.routes = [{ sourceId: 'lfo1', targetId: 'gain', depth: 1 }]

    const engine = new ModulationEngine(config, specs)
    // trackTime 0.25 → sine phase 0.25 → sin(pi/2) = 1
    const result = engine.resolve({ gain: 1 }, 0.25, 1 / 60, 0)
    expect(result.gain).toBeCloseTo(2.5, 5)
  })
})

describe('sanitizeModConfig', () => {
  it('produces a valid default config', () => {
    const config = sanitizeModConfig({}, ['gain'])
    expect(config.lfos).toHaveLength(4)
    expect(config.routes).toHaveLength(0)
  })

  it('drops routes to unknown targets', () => {
    const config = sanitizeModConfig(
      { routes: [{ sourceId: 'lfo1', targetId: 'nope', depth: 1 }] },
      ['gain'],
    )
    expect(config.routes).toHaveLength(0)
  })

  it('keeps routes to valid targets', () => {
    const config = sanitizeModConfig(
      { routes: [{ sourceId: 'lfo1', targetId: 'gain', depth: 1 }] },
      ['gain'],
    )
    expect(config.routes).toHaveLength(1)
  })
})

describe('addRoute / removeRoute', () => {
  it('replaces an existing route and removes it', () => {
    const first = addRoute([], 'lfo1', 'gain', 0.5)
    const second = addRoute(first, 'lfo1', 'gain', 1)

    expect(second).toHaveLength(1)
    expect(second[0]!.depth).toBe(1)
    expect(removeRoute(second, 'lfo1', 'gain')).toHaveLength(0)
  })
})
