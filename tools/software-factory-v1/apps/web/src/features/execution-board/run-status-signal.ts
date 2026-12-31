import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-state-hook */
export interface RunStatusSignal {
  readonly label: string
  readonly tone: SignalTone
}

/** @riviere-role ui-state-hook */
export function runStatusSignal(run: ExecutionRunSummary): RunStatusSignal {
  if (run.status === 'suspended') {
    return { label: 'WAITS FOR YOU', tone: 'amber' }
  }
  if (run.status === 'failed') {
    return { label: 'FAILED', tone: 'crimson' }
  }
  if (run.hasAnomaly) {
    return { label: 'ANOMALY', tone: 'crimson' }
  }
  switch (run.status) {
    case 'completed':
      return { label: 'COMPLETED', tone: 'teal' }
    case 'running':
      return { label: 'RUNNING', tone: 'cobalt' }
    case 'queued':
      return { label: 'QUEUED', tone: 'neutral' }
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
