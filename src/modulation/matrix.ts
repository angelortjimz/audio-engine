import { clamp } from '../math'
import { isLfoRateTarget } from './constants'
import type { ModRoute, ModTargetSpecs, ModTargetValues, SourceOutputs } from './types'

/**
 * Sums route contributions onto a base value set, then clamps each modulated
 * target to its spec. LFO-rate routes are resolved during source evaluation
 * (see `ModulationEngine`), not here.
 */
export function applyModulation(
  base: ModTargetValues,
  outputs: SourceOutputs,
  routes: readonly ModRoute[],
  specs: ModTargetSpecs,
): ModTargetValues {
  const values: ModTargetValues = { ...base }

  for (const route of routes) {
    if (isLfoRateTarget(route.targetId)) {
      continue
    }
    if (!(route.targetId in values)) {
      continue
    }

    const spec = specs[route.targetId]
    if (!spec) {
      continue
    }
    const source = outputs[route.sourceId]
    if (source === 0) {
      continue
    }

    values[route.targetId] = clamp(
      values[route.targetId]! + route.depth * source * spec.offset,
      spec.min,
      spec.max,
    )
  }

  return values
}
