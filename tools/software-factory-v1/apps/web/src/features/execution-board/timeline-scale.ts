import {
  ExecutionRunReading,
  type ExecutionRunSummary,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-state-hook */
export interface StepBar {
  readonly step: StepTiming
  /** Where the bar starts, in percent of the time of all steps. */
  readonly startPercent: number
  readonly widthPercent: number
  readonly tone: SignalTone
  /** What the length of the bar doesn't say. */
  readonly note: string | undefined
}

const SECONDS_IN_AN_HOUR = 3600

/** @riviere-role ui-state-hook */
export function formatDuration(totalSeconds: number): string {
  const wholeSeconds = Math.round(totalSeconds)
  const hours = Math.floor(wholeSeconds / SECONDS_IN_AN_HOUR)
  const minutes = Math.floor((wholeSeconds % SECONDS_IN_AN_HOUR) / 60)
  const seconds = wholeSeconds % 60
  if (hours > 0) {
    return `${String(hours)}h ${String(minutes)}m`
  }
  return minutes === 0 ? `${String(seconds)}s` : `${String(minutes)}m ${String(seconds)}s`
}

const WAITING = { tone: 'amber', note: 'Waiting for you' } as const
const DONE = { tone: 'teal', note: undefined } as const

/** The factory is done with the last step when it opens the pull request for review. */
function toneAndNoteOf(step: StepTiming, readyForReview: boolean): Pick<StepBar, 'tone' | 'note'> {
  const reviewByPerson = readyForReview ? WAITING : DONE
  switch (step.status) {
    case 'suspended':
      return WAITING
    case 'failed':
      return { tone: 'crimson', note: 'Failed' }
    case 'anomaly':
      return step.step === 'human-review' ? reviewByPerson : { tone: 'amber', note: 'Slow' }
    case 'running':
      return step.step === 'human-review' ? reviewByPerson : { tone: 'cobalt', note: 'Working' }
    case 'completed':
      return step.step === 'human-review' ? reviewByPerson : DONE
    case 'pending':
      return { tone: 'neutral', note: 'Not started' }
  }
}

/** @riviere-role ui-state-hook */
export function stepBarsOf(run: ExecutionRunSummary): readonly StepBar[] {
  const { steps } = run
  const readyForReview = ExecutionRunReading.fromSummary(run).isReadyForReview()
  const totalSeconds = Math.max(
    steps.reduce((total, step) => total + step.durationSeconds, 0),
    1,
  )
  return steps.map((step, index) => {
    const secondsBefore = steps
      .slice(0, index)
      .reduce((total, earlier) => total + earlier.durationSeconds, 0)
    return {
      step,
      startPercent: (secondsBefore / totalSeconds) * 100,
      widthPercent: (step.durationSeconds / totalSeconds) * 100,
      ...toneAndNoteOf(step, readyForReview),
    }
  })
}
