import {
  ExecutionRunReading,
  type ExecutionRunSummary,
  type RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-state-hook */
export interface RunStatusSignal {
  readonly label: string
  readonly tone: SignalTone
}

/** @riviere-role ui-state-hook */
export function runStatusSignal(run: ExecutionRunSummary): RunStatusSignal {
  if (ExecutionRunReading.fromSummary(run).isReadyForReview()) {
    return { label: 'Ready for your review', tone: 'amber' }
  }
  switch (run.status) {
    case 'suspended':
      return { label: 'Waiting for you', tone: 'amber' }
    case 'failed':
      return { label: 'Failed', tone: 'crimson' }
    case 'completed':
      return { label: 'Finished', tone: 'teal' }
    case 'running':
      return run.hasAnomaly
        ? { label: 'Slow step', tone: 'amber' }
        : { label: 'Working', tone: 'cobalt' }
    case 'queued':
      return { label: 'Queued', tone: 'neutral' }
  }
}

/**
 * The settings that the person used last, so they don't type them again.
 * @riviere-role ui-state-hook
 */
export function newestRunSettings(runs: readonly ExecutionRunSummary[]): RunSettings | undefined {
  return runs
    .toSorted((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .find((run) => run.settings !== undefined)?.settings
}
