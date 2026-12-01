import { clamp } from '../math'
import {
  DEFAULT_CHAOS_CONFIG,
  DEFAULT_ENVELOPE_CONFIG,
  LFO_IDS,
  LFO_WAVEFORMS,
  MOD_CONSTANTS,
  MOD_SOURCES,
  canModulateRate,
  createEmptyLfo,
  isLfoRateTarget,
} from './constants'
import type {
  ChaosLfoConfig,
  EnvelopeFollowerConfig,
  LfoConfig,
  LfoId,
  LfoWaveformId,
  ModConfig,
  ModRoute,
  ModSourceId,
  WaveformPoint,
} from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberInRange(value: unknown, fallback: number, minimum: number, maximum: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? clamp(value, minimum, maximum)
    : fallback
}

function isModSource(value: unknown): value is ModSourceId {
  return typeof value === 'string' && (MOD_SOURCES as readonly string[]).includes(value)
}

function isLfoWaveform(value: unknown): value is LfoWaveformId {
  return typeof value === 'string' && (LFO_WAVEFORMS as readonly string[]).includes(value)
}

export function normalizeWaveformPoints(points: readonly WaveformPoint[]): WaveformPoint[] {
  const normalized = points
    .map((point) => ({
      phase: point.phase >= 1 ? 0 : clamp(point.phase, 0, 1),
      value: clamp(point.value, 0, 1),
    }))
    .sort((a, b) => a.phase - b.phase)

  const deduped: WaveformPoint[] = []
  for (const point of normalized) {
    const previous = deduped[deduped.length - 1]
    if (previous && previous.phase === point.phase) {
      previous.value = point.value
    } else {
      deduped.push(point)
    }
  }

  if (deduped.length < 2) {
    return [
      { phase: 0, value: 0 },
      { phase: 0.5, value: 1 },
    ]
  }

  return deduped.slice(0, MOD_CONSTANTS.maxWaveformPoints)
}

function sanitizeCustomPoints(value: unknown): WaveformPoint[] {
  if (!Array.isArray(value)) {
    return normalizeWaveformPoints([
      { phase: 0, value: 0 },
      { phase: 0.5, value: 1 },
    ])
  }

  const points: WaveformPoint[] = []
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue
    }
    if (
      typeof entry.phase === 'number' &&
      Number.isFinite(entry.phase) &&
      typeof entry.value === 'number' &&
      Number.isFinite(entry.value)
    ) {
      points.push({ phase: entry.phase, value: entry.value })
    }
  }

  return normalizeWaveformPoints(points)
}

function sanitizeLfo(value: unknown, id: LfoId): LfoConfig {
  const record = isRecord(value) ? value : {}
  const rateHz =
    Math.round(
      numberInRange(record.rateHz, 0.5, MOD_CONSTANTS.lfoRate.min, MOD_CONSTANTS.lfoRate.max) * 100,
    ) / 100
  const phase = Math.round(numberInRange(record.phase, 0, 0, 1) * 1_000) / 1_000

  return {
    id,
    enabled: typeof record.enabled === 'boolean' ? record.enabled : false,
    waveform: isLfoWaveform(record.waveform) ? record.waveform : 'sine',
    rateHz,
    phase,
    customPoints: sanitizeCustomPoints(record.customPoints),
  }
}

function sanitizeRoutes(value: unknown, validTargets: readonly string[]): ModRoute[] {
  if (!Array.isArray(value)) {
    return []
  }

  const routes: ModRoute[] = []
  for (const entry of value) {
    if (!isRecord(entry) || !isModSource(entry.sourceId)) {
      continue
    }
    const targetValid =
      typeof entry.targetId === 'string' &&
      (validTargets.includes(entry.targetId) || isLfoRateTarget(entry.targetId))
    if (!targetValid) {
      continue
    }
    const targetId = entry.targetId as string
    if (isLfoRateTarget(targetId) && !canModulateRate(entry.sourceId, targetId)) {
      continue
    }

    const depth = Math.round(numberInRange(entry.depth, 0, -1, 1) * 100) / 100
    if (depth === 0) {
      continue
    }

    const existingIndex = routes.findIndex(
      (route) => route.sourceId === entry.sourceId && route.targetId === targetId,
    )
    if (existingIndex >= 0) {
      routes.splice(existingIndex, 1)
    }
    routes.push({ sourceId: entry.sourceId, targetId, depth })
  }

  return routes
}

function sanitizeChaos(value: unknown): ChaosLfoConfig {
  const record = isRecord(value) ? value : {}
  const rate =
    Math.round(
      numberInRange(
        record.rate,
        DEFAULT_CHAOS_CONFIG.rate,
        MOD_CONSTANTS.chaosRate.min,
        MOD_CONSTANTS.chaosRate.max,
      ) * 100,
    ) / 100

  return {
    rate,
    sampleHold:
      typeof record.sampleHold === 'boolean' ? record.sampleHold : DEFAULT_CHAOS_CONFIG.sampleHold,
  }
}

function sanitizeEnvelope(value: unknown): EnvelopeFollowerConfig {
  const record = isRecord(value) ? value : {}
  const attack =
    Math.round(
      numberInRange(
        record.attack,
        DEFAULT_ENVELOPE_CONFIG.attack,
        MOD_CONSTANTS.envelopeAttack.min,
        MOD_CONSTANTS.envelopeAttack.max,
      ) * 1_000,
    ) / 1_000
  const release =
    Math.round(
      numberInRange(
        record.release,
        DEFAULT_ENVELOPE_CONFIG.release,
        MOD_CONSTANTS.envelopeRelease.min,
        MOD_CONSTANTS.envelopeRelease.max,
      ) * 1_000,
    ) / 1_000

  return { attack, release }
}

/**
 * Normalizes arbitrary input into a valid `ModConfig`. `validTargets` is the
 * app's own set of modulatable target keys; LFO-rate targets are always allowed.
 */
export function sanitizeModConfig(value: unknown, validTargets: readonly string[]): ModConfig {
  const record = isRecord(value) ? value : {}
  const sources = Array.isArray(record.lfos) ? record.lfos : []

  return {
    lfos: LFO_IDS.map((id, index) => sanitizeLfo(sources[index], id)),
    chaos: sanitizeChaos(record.chaos),
    envelope: sanitizeEnvelope(record.envelope),
    routes: sanitizeRoutes(record.routes, validTargets),
  }
}

export function addRoute(
  routes: readonly ModRoute[],
  sourceId: ModSourceId,
  targetId: string,
  depth: number,
): ModRoute[] {
  return [
    ...routes.filter((entry) => !(entry.sourceId === sourceId && entry.targetId === targetId)),
    { sourceId, targetId, depth },
  ]
}

export function removeRoute(
  routes: readonly ModRoute[],
  sourceId: ModSourceId,
  targetId: string,
): ModRoute[] {
  return routes.filter((entry) => !(entry.sourceId === sourceId && entry.targetId === targetId))
}
