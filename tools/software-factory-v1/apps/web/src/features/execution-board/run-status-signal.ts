import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-state-hook */
export interface RunStatusSignal {
  readonly label: string
  /** The label for a card on the board, which is narrow and has the heading of its column above it. */
  readonly shortLabel: string
  readonly tone: SignalTone
  readonly needsAttention: boolean
}

function signalOf(
  tone: SignalTone,
  label: string,
  { shortLabel = label, needsAttention = false }: Partial<RunStatusSignal> = {},
): RunStatusSignal {
  return { label, shortLabel, tone, needsAttention }
}

function completedRunSignal(prNumber: number | undefined): RunStatusSignal {
  if (prNumber === undefined) {
    return signalOf('teal', 'DONE')
  }
  return signalOf('teal', `REVIEW PR #${String(prNumber)}`, {
    shortLabel: `PR #${String(prNumber)}`,
  })
}

/** @riviere-role ui-state-hook */
export function runStatusSignal(run: ExecutionRunSummary): RunStatusSignal {
  switch (run.status) {
    case 'suspended':
      return signalOf('crimson', 'REQUIRES ATTENTION', {
        shortLabel: 'ATTENTION',
        needsAttention: true,
      })
    case 'failed':
      return signalOf('crimson', 'FAILED')
    case 'completed':
      return completedRunSignal(run.prNumber)
    case 'running':
      return signalOf(
        'cobalt',
        `${String(Math.max(1, Math.round(run.totalDurationSeconds / 60)))}m`,
      )
    case 'queued':
      return signalOf('neutral', 'QUEUED')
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
