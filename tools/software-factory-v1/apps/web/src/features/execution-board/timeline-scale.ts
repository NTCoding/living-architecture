import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-state-hook */
export interface GanttSegment {
  readonly step: StepTiming
  readonly growFactor: number
  readonly tone: SignalTone
}

interface TickScale {
  readonly intervalSeconds: number
  readonly inSeconds: boolean
}

const ANOMALY_THRESHOLD_SECONDS = 1200
const PENDING_SHARE_PERCENT = 6
const MEASURED_SHARE_PERCENT = 100 - PENDING_SHARE_PERCENT

/** @riviere-role ui-state-hook */
export function formatDuration(totalSeconds: number): string {
  const wholeSeconds = Math.round(totalSeconds)
  const minutes = Math.floor(wholeSeconds / 60)
  const seconds = wholeSeconds % 60
  if (minutes === 0) {
    return `${String(seconds)}s`
  }
  return `${String(minutes)}m ${String(seconds).padStart(2, '0')}s`
}

function resolveTickScale(totalSeconds: number): TickScale {
  if (totalSeconds <= 120) {
    return { intervalSeconds: 30, inSeconds: true }
  }
  if (totalSeconds <= 600) {
    return { intervalSeconds: 120, inSeconds: false }
  }
  if (totalSeconds <= 1800) {
    return { intervalSeconds: 300, inSeconds: false }
  }
  return { intervalSeconds: 600, inSeconds: false }
}

function formatTickLabel(seconds: number, inSeconds: boolean): string {
  if (inSeconds) {
    return `${String(seconds).padStart(2, '0')}s`
  }
  return `${String(Math.round(seconds / 60)).padStart(2, '0')}m`
}

/** @riviere-role ui-state-hook */
export function buildTimeScaleTicks(totalSeconds: number): readonly string[] {
  const wholeSeconds = Math.round(totalSeconds)
  if (wholeSeconds <= 0) {
    return ['00m']
  }
  const scale = resolveTickScale(wholeSeconds)
  const tickCount = Math.floor(wholeSeconds / scale.intervalSeconds)
  const labels = Array.from({ length: tickCount + 1 }, (_unused, index) =>
    formatTickLabel(index * scale.intervalSeconds, scale.inSeconds),
  )
  const totalLabel = formatTickLabel(wholeSeconds, scale.inSeconds)
  if (labels.includes(totalLabel)) {
    return labels
  }
  return [...labels, totalLabel]
}

function resolveStepTone(step: StepTiming): SignalTone {
  if (step.isAnomaly || step.status === 'suspended') {
    return 'crimson'
  }
  if (step.durationSeconds > ANOMALY_THRESHOLD_SECONDS) {
    return 'amber'
  }
  if (step.status === 'running') {
    return 'cobalt'
  }
  if (step.status === 'completed') {
    return 'teal'
  }
  return 'neutral'
}

/** @riviere-role ui-state-hook */
export function buildGanttSegments(steps: readonly StepTiming[]): readonly GanttSegment[] {
  const measuredSeconds = steps.reduce((total, step) => total + step.durationSeconds, 0)
  const pendingStepCount = steps.filter((step) => step.durationSeconds === 0).length
  const pendingShare = pendingStepCount === 0 ? 0 : PENDING_SHARE_PERCENT / pendingStepCount
  const measuredShare = pendingStepCount === 0 ? 100 : MEASURED_SHARE_PERCENT
  return steps.map((step) => {
    const isMeasured = step.durationSeconds > 0 && measuredSeconds > 0
    return {
      step,
      growFactor: isMeasured
        ? (step.durationSeconds / measuredSeconds) * measuredShare
        : pendingShare,
      tone: resolveStepTone(step),
    }
  })
}
