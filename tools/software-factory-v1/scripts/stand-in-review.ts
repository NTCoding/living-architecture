import { setTimeout as pause } from 'node:timers/promises'
import { recordReviewRound, type RecordedStep, type ReviewRoundRecording } from './run-recording'
import { inDatabase, saveRun, type StandInRun } from './stand-in-factory-runs'

/** @riviere-role main */
export interface StandInFactoryOptions {
  readonly databasePath: string
  readonly issuesFilePath: string
  readonly stepMilliseconds: number
  readonly print: (line: string) => void
}

const EVERYBODY_READS = {
  'architecture-review': undefined,
  'code-review': undefined,
  'bug-scanner': undefined,
  'task-check': undefined,
}

/** @riviere-role main */
export const EVERYBODY_APPROVES = {
  'architecture-review': 'APPROVED',
  'code-review': 'APPROVED',
  'bug-scanner': 'APPROVED',
  'task-check': 'APPROVED',
} as const

/** @riviere-role main */
export const FINDINGS = 2
/**
 * The reviewers read first and decide afterwards.
 * @riviere-role main
 */
export async function reviewRound(
  options: StandInFactoryOptions,
  run: StandInRun,
  review: RecordedStep,
  round: Omit<ReviewRoundRecording, 'reviewedAt'>,
): Promise<void> {
  const { runId, startedAt } = round
  saveRun(options.databasePath, { ...run, steps: [...run.steps, review] }, 'running')
  saveRound(options, {
    runId,
    round: round.round,
    startedAt,
    reviewedAt: null,
    results: EVERYBODY_READS,
  })
  await pause(options.stepMilliseconds)
  saveRound(options, { ...round, reviewedAt: new Date() })
}

/** @riviere-role main */
export function saveRound(options: StandInFactoryOptions, round: ReviewRoundRecording): void {
  inDatabase(options.databasePath, (database) => {
    recordReviewRound(database, round)
  })
}
