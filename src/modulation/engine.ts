import { EnvelopeFollower } from '../envelope'
import { clamp } from '../math'
import { chaosOutput } from './chaos'
import { LFO_RATE_MOD_OFFSET, MOD_CONSTANTS } from './constants'
import { lfoOutput } from './lfo'
import { applyModulation } from './matrix'
import type {
  LfoConfig,
  LfoRateTargetId,
  ModConfig,
  ModTargetSpecs,
  ModTargetValues,
  SourceOutputs,
} from './types'

/**
 * Evaluates LFOs, chaos, and an envelope follower, resolves LFO-rate
 * cross-modulation, and applies routes onto a base value set. Targets are
 * app-defined via `ModTargetSpecs`, keeping the engine source-agnostic.
 */
export class ModulationEngine {
  private config: ModConfig
  private targets: ModTargetSpecs
  private readonly follower = new EnvelopeFollower()
  private readonly outputs: SourceOutputs = {
    lfo1: 0,
    lfo2: 0,
    lfo3: 0,
    lfo4: 0,
    chaos: 0,
    env: 0,
  }

  constructor(config: ModConfig, targets: ModTargetSpecs) {
    this.config = config
    this.targets = targets
  }

  setConfig(config: ModConfig): void {
    this.config = config
  }

  setTargets(targets: ModTargetSpecs): void {
    this.targets = targets
  }

  reset(): void {
    this.follower.reset()
  }

  resolve(
    base: ModTargetValues,
    trackTime: number,
    deltaSeconds: number,
    envelopeLevel: number,
  ): ModTargetValues {
    this.outputs.env = this.follower.update(
      envelopeLevel,
      deltaSeconds,
      this.config.envelope.attack,
      this.config.envelope.release,
    )
    this.outputs.chaos = chaosOutput(this.config.chaos, trackTime)

    for (const lfo of this.config.lfos) {
      this.outputs[lfo.id] = lfoOutput({ ...lfo, rateHz: this.resolveLfoRate(lfo) }, trackTime)
    }

    return applyModulation(base, this.outputs, this.config.routes, this.targets)
  }

  private resolveLfoRate(lfo: LfoConfig): number {
    let rate = lfo.rateHz
    const target = `${lfo.id}Rate` as LfoRateTargetId

    for (const route of this.config.routes) {
      if (route.targetId !== target) {
        continue
      }
      rate += this.outputs[route.sourceId] * route.depth * LFO_RATE_MOD_OFFSET
    }

    return clamp(rate, MOD_CONSTANTS.lfoRate.min, MOD_CONSTANTS.lfoRate.max)
  }
}
