import type {
  ExecutionRunSummary,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { formatDuration } from './format-time'

/** @riviere-role ui-state-hook */
export type TimelineStopState = 'done' | 'feedback' | 'active' | 'stopped' | 'pending'

/** @riviere-role ui-state-hook */
export interface TimelineStop {
  readonly label: string
  readonly state: TimelineStopState
  readonly time?: string | undefined
  /** How the step ended, such as "3 findings". */
  readonly note?: string | undefined
  /** What happens in the step, for a ticket that hasn't started. */
  readonly does?: string | undefined
}

const PLANNED_STOPS = [
  { label: 'Setup', does: 'Creates a branch' },
  { label: 'Plan', does: 'An agent writes the plan' },
  { label: 'Implement', does: 'An agent writes the code and opens a pull request' },
  { label: 'AI review', does: '4 agents review the code' },
  { label: 'Your review', does: 'You review the pull request' },
] as const

const PLANNED_STOPS_REACHED: Readonly<Record<StepTiming['step'], number>> = {
  setup: 1,
  plan: 2,
  implement: 3,
  'ai-review': 4,
  fix: 4,
  'github-checks': 4,
  'human-review': 5,
}

/**
 * The timeline of a ticket that hasn't started.
 * @riviere-role ui-state-hook
 */
export function plannedStops(): readonly TimelineStop[] {
  return PLANNED_STOPS.map((stop) => ({ ...stop, state: 'pending' }))
}

function findingsNote({ step, findings }: StepTiming): string | undefined {
  if (findings === undefined) {
    return undefined
  }
  if (step === 'github-checks') {
    return findings === 0 ? 'passed' : `${String(findings)} failed`
  }
  if (findings === 0) {
    return 'approved'
  }
  return findings === 1 ? '1 finding' : `${String(findings)} findings`
}

function completedStop(step: StepTiming): TimelineStop {
  if (step.step === 'human-review') {
    return { label: step.label, state: 'active' }
  }
  return {
    label: step.label,
    state: step.findings === undefined || step.findings === 0 ? 'done' : 'feedback',
    time: formatDuration(step.durationSeconds),
    note: step.fixed === undefined ? findingsNote(step) : `${String(step.fixed)} fixed`,
  }
}

function stopOf(step: StepTiming): TimelineStop {
  const time = formatDuration(step.durationSeconds)
  switch (step.status) {
    case 'completed':
      return completedStop(step)
    case 'running':
      return { label: step.label, state: 'active', time }
    case 'suspended':
      return {
        label: step.label,
        state: 'stopped',
        time: `stopped at ${time}`,
        note: 'requires attention',
      }
    case 'failed':
      return {
        label: step.label,
        state: 'stopped',
        time: `failed at ${time}`,
        note: 'requires attention',
      }
    case 'pending':
      return { label: step.label, state: 'pending' }
  }
}

/**
 * The timeline of a run: every step that it reached, then the steps that are always ahead.
 * @riviere-role ui-state-hook
 */
export function stopsOfRun(run: ExecutionRunSummary): readonly TimelineStop[] {
  const newest = run.steps.at(-1)
  const reached = newest === undefined ? 0 : PLANNED_STOPS_REACHED[newest.step]
  const stops = run.steps.map(stopOf)
  const ahead = PLANNED_STOPS.slice(reached).map(({ label }) => ({
    label,
    state: 'pending' as const,
  }))
  return run.issueClosed === true
    ? stops.map((stop) => (stop.state === 'active' ? { ...stop, state: 'done' } : stop))
    : [...stops, ...ahead]
}
