import { DatabaseSync } from 'node:sqlite'
import { recordRun, type RecordedStep, type RunRecording } from './run-recording'

/**
 * The workflow that each command of the factory runs.
 * @riviere-role main
 */
export const WORKFLOWS = {
  'start-implementation': 'start-implementation',
  'review-pull-request': 'review-pull-request',
  'address-feedback': 'address-pull-request-feedback',
} as const

/** @riviere-role main */
export type Workflow = (typeof WORKFLOWS)[keyof typeof WORKFLOWS]

/** @riviere-role main */
export interface StandInRun {
  readonly workflow: Workflow
  readonly runId: string
  readonly number: number
  readonly input: Readonly<Record<string, unknown>>
  readonly startedAt: Date
  readonly steps: readonly RecordedStep[]
}

/** @riviere-role main */
export interface SavedStandInRun extends StandInRun {
  readonly status: string
}

/** @riviere-role cli-error */
export class StandInFactoryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StandInFactoryError'
  }
}

/** @riviere-role main */
export function openStep(name: string): RecordedStep {
  return { name, startedAt: new Date(), endedAt: null }
}

/** @riviere-role main */
export function endedStep(name: string, output?: Readonly<Record<string, unknown>>): RecordedStep {
  return { name, startedAt: new Date(), endedAt: new Date(), output }
}

/** The step that stopped the run, because a person has to reply first. */
function waitingStepOf(steps: readonly RecordedStep[]): RecordedStep | undefined {
  return steps.find((step) => step.endedAt === null && step.suspendPayload !== undefined)
}

/**
 * Takes the run apart into the step that waits for a person and the steps before that one.
 * @riviere-role main
 */
export function splitAtWait(run: StandInRun): {
  readonly waiting: RecordedStep
  readonly before: readonly RecordedStep[]
} {
  const waiting = waitingStepOf(run.steps)
  if (waiting === undefined) {
    throw new StandInFactoryError(`The run ${run.runId} waits for nothing.`)
  }
  return { waiting, before: run.steps.filter((step) => step !== waiting) }
}

/** @riviere-role main */
export function saveRun(
  databasePath: string,
  run: StandInRun,
  status: RunRecording['status'],
): void {
  inDatabase(databasePath, (database) => {
    recordRun(database, {
      workflowName: run.workflow,
      runId: run.runId,
      status,
      startedAt: run.startedAt,
      updatedAt: new Date(),
      input: run.input,
      steps: run.steps,
    })
  })
}

/** @riviere-role main */
export function inDatabase<Result>(
  databasePath: string,
  useDatabase: (database: DatabaseSync) => Result,
): Result {
  const database = new DatabaseSync(databasePath)
  try {
    database.exec('pragma busy_timeout = 5000; begin immediate')
    const result = useDatabase(database)
    database.exec('commit')
    return result
  } finally {
    database.close()
  }
}

/**
 * The runs that worked on an issue or a pull request, with the oldest one first.
 * @riviere-role main
 */
export function savedRunsOf(databasePath: string, number: number): readonly SavedStandInRun[] {
  return inDatabase(databasePath, (database) =>
    Object.values(WORKFLOWS).flatMap((workflow) =>
      database
        .prepare(
          `select
             run_id,
             createdAt,
             json_extract(snapshot, '$.status') as status
           from mastra_workflow_snapshot
           where workflow_name = ? and (run_id in (?, ?) or run_id glob ? or run_id glob ?)
           order by createdAt`,
        )
        .all(
          workflow,
          `issue-${String(number)}`,
          `pull-request-${String(number)}`,
          `issue-${String(number)}-*`,
          `pull-request-${String(number)}-*`,
        )
        .map((row) => {
          const runId = String(row['run_id'])
          return {
            workflow,
            runId,
            number,
            input: inputOf(database, runId),
            startedAt: new Date(String(row['createdAt'])),
            steps: stepsOf(database, runId),
            status: String(row['status']),
          }
        }),
    ),
  )
}

function inputOf(database: DatabaseSync, runId: string): Readonly<Record<string, unknown>> {
  const row = database
    .prepare(
      `select json_extract(snapshot, '$.context.input') as input
       from mastra_workflow_snapshot where run_id = ?`,
    )
    .get(runId)
  return recordIn(row?.['input'])
}

/** The times of a step are only in its span, and everything else only in the snapshot. */
function stepsOf(database: DatabaseSync, runId: string): readonly RecordedStep[] {
  return database
    .prepare(
      `with spans as (
         select rowid as position, replace(replace(name, 'workflow step: ', ''), '''', '') as step,
           startedAt, endedAt
         from mastra_ai_spans where runId = ? and spanType = 'workflow_step'
       )
       select
         spans.step, spans.startedAt, spans.endedAt,
         snapshot -> '$.context' -> spans.step -> '$.output' as output,
         snapshot -> '$.context' -> spans.step -> '$.suspendPayload' as suspendPayload
       from spans, mastra_workflow_snapshot
       where run_id = ?
       order by spans.position`,
    )
    .all(runId, runId)
    .map((row) => ({
      name: String(row['step']),
      startedAt: new Date(String(row['startedAt'])),
      endedAt: row['endedAt'] === null ? null : new Date(String(row['endedAt'])),
      ...fieldIn('output', row['output']),
      ...fieldIn('suspendPayload', row['suspendPayload']),
    }))
}

function fieldIn(
  field: 'output' | 'suspendPayload',
  json: unknown,
): Pick<RecordedStep, 'output' | 'suspendPayload'> {
  return typeof json === 'string' ? { [field]: recordIn(json) } : {}
}

function recordIn(json: unknown): Readonly<Record<string, unknown>> {
  const value: unknown = typeof json === 'string' ? JSON.parse(json) : undefined
  return typeof value === 'object' && value !== null ? { ...value } : {}
}
