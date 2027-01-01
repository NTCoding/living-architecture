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
  /** Tells what the run waits for apart from what it waited for earlier. */
  readonly waitVersion: string | null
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
             json_extract(snapshot, '$.status') as status,
             (
               select json_extract(step.value, '$.suspendPayload.version')
               from json_each(snapshot, '$.context') as step
               where json_extract(step.value, '$.status') = 'suspended'
             ) as waitVersion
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
            waitVersion: row['waitVersion'] === null ? null : String(row['waitVersion']),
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

function stepsOf(database: DatabaseSync, runId: string): readonly RecordedStep[] {
  return database
    .prepare(
      `select step.key as name, json_extract(step.value, '$.output') as output
       from mastra_workflow_snapshot, json_each(snapshot, '$.context') as step
       where run_id = ? and step.key <> 'input'`,
    )
    .all(runId)
    .map((row) => endedStep(String(row['name']), recordIn(row['output'])))
}

function recordIn(json: unknown): Readonly<Record<string, unknown>> {
  const value: unknown = typeof json === 'string' ? JSON.parse(json) : undefined
  return typeof value === 'object' && value !== null ? { ...value } : {}
}
