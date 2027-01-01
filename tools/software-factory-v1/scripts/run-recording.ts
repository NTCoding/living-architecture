import type { DatabaseSync } from 'node:sqlite'

/** @riviere-role main */
export const RUN_DATABASE_SCHEMA = `
  create table mastra_workflow_snapshot (
    workflow_name text,
    run_id text,
    resourceId text,
    snapshot text,
    createdAt text,
    updatedAt text
  );
  create table mastra_ai_spans (
    traceId text not null,
    spanId text not null,
    parentSpanId text,
    name text not null,
    spanType text not null,
    isEvent integer not null,
    startedAt text not null,
    endedAt text,
    runId text,
    threadId text,
    errorPreview text,
    attributes blob,
    createdAt text not null
  );
  create table mastra_messages (
    id text not null primary key,
    thread_id text not null,
    content text not null,
    role text not null,
    type text not null,
    createdAt text not null,
    resourceId text
  );
`

/** @riviere-role main */
export interface RecordedStep {
  readonly name: string
  readonly startedAt: Date
  /** Null while the step works or waits. */
  readonly endedAt: Date | null
  readonly output?: Readonly<Record<string, unknown>> | undefined
  /** What the step waits for. Only the step that suspends the run has it. */
  readonly suspendPayload?: Readonly<Record<string, unknown>> | undefined
}

/** @riviere-role main */
export interface RunRecording {
  readonly workflowName: string
  readonly runId: string
  readonly status: 'running' | 'suspended' | 'success' | 'failed'
  readonly startedAt: Date
  readonly updatedAt: Date
  readonly input: Readonly<Record<string, unknown>>
  readonly steps: readonly RecordedStep[]
  readonly errorMessage?: string | undefined
}

function stepStatusOf(step: RecordedStep): string {
  if (step.suspendPayload !== undefined) {
    return 'suspended'
  }
  return step.endedAt === null ? 'running' : 'success'
}

function snapshotOf(run: RunRecording): string {
  return JSON.stringify({
    runId: run.runId,
    status: run.status,
    ...(run.errorMessage === undefined ? {} : { error: { message: run.errorMessage } }),
    context: {
      input: run.input,
      ...Object.fromEntries(
        run.steps.map((step) => [
          step.name,
          {
            status: stepStatusOf(step),
            ...(step.output === undefined ? {} : { output: step.output }),
            ...(step.suspendPayload === undefined ? {} : { suspendPayload: step.suspendPayload }),
          },
        ]),
      ),
    },
  })
}

function insertSpan(
  database: DatabaseSync,
  span: {
    readonly runId: string
    readonly spanId: string
    readonly name: string
    readonly spanType: 'workflow_run' | 'workflow_step'
    readonly startedAt: Date
    readonly endedAt: Date | null
  },
): void {
  database
    .prepare(
      'insert into mastra_ai_spans (traceId, spanId, name, spanType, isEvent, startedAt, endedAt, runId, createdAt) values (?, ?, ?, ?, 0, ?, ?, ?, ?)',
    )
    .run(
      `trace-${span.runId}`,
      span.spanId,
      span.name,
      span.spanType,
      span.startedAt.toISOString(),
      span.endedAt?.toISOString() ?? null,
      span.runId,
      span.startedAt.toISOString(),
    )
}

/**
 * Writes one run the way Mastra records it, in place of what was recorded about that run before.
 * @riviere-role main
 */
export function recordRun(database: DatabaseSync, run: RunRecording): void {
  database
    .prepare('delete from mastra_workflow_snapshot where workflow_name = ? and run_id = ?')
    .run(run.workflowName, run.runId)
  database.prepare('delete from mastra_ai_spans where runId = ?').run(run.runId)
  database
    .prepare(
      'insert into mastra_workflow_snapshot (workflow_name, run_id, resourceId, snapshot, createdAt, updatedAt) values (?, ?, ?, ?, ?, ?)',
    )
    .run(
      run.workflowName,
      run.runId,
      'factory',
      snapshotOf(run),
      run.startedAt.toISOString(),
      run.updatedAt.toISOString(),
    )
  insertSpan(database, {
    runId: run.runId,
    spanId: `${run.runId}-run`,
    name: `workflow run: '${run.workflowName}'`,
    spanType: 'workflow_run',
    startedAt: run.startedAt,
    endedAt: run.status === 'running' || run.status === 'suspended' ? null : run.updatedAt,
  })
  run.steps.forEach((step, index) => {
    insertSpan(database, {
      runId: run.runId,
      spanId: `${run.runId}-step-${String(index)}`,
      name: `workflow step: '${step.name}'`,
      spanType: 'workflow_step',
      startedAt: step.startedAt,
      endedAt: step.endedAt,
    })
  })
}

/** What each reviewer decided, under the name that the workflow uses for the reviewer.
 * @riviere-role main
 */
export type ReviewerResults = Readonly<Record<string, string>>

/**
 * Writes a review cycle that ran inside a run.
 * @riviere-role main
 */
export function recordReviewCycle(
  database: DatabaseSync,
  cycle: {
    readonly runId: string
    readonly cycleNumber: number
    readonly startedAt: Date
    readonly endedAt: Date | null
    readonly results: ReviewerResults
    /** Undefined while CodeRabbit still reviews. */
    readonly codeRabbitStatus: string | undefined
    /** Undefined while GitHub still checks the pull request, or before that. */
    readonly githubChecks?: 'passed' | undefined
  },
): void {
  const { startedAt, endedAt } = cycle
  recordRun(database, {
    workflowName: 'review-cycle',
    runId: `${cycle.runId}-review-${String(cycle.cycleNumber)}`,
    status: endedAt === null ? 'running' : 'success',
    startedAt,
    updatedAt: endedAt ?? startedAt,
    input: {},
    steps: [
      ...Object.keys(cycle.results).map((name) => ({ name, startedAt, endedAt: startedAt })),
      {
        name: 'collect-verdicts',
        startedAt,
        endedAt: startedAt,
        output: { reviewerStatuses: cycle.results },
      },
      {
        name: 'wait-for-coderabbit',
        startedAt,
        endedAt,
        ...(cycle.codeRabbitStatus === undefined
          ? {}
          : { output: { coderabbitStatus: cycle.codeRabbitStatus } }),
      },
      ...(cycle.githubChecks === undefined
        ? []
        : [
            {
              name: 'wait-for-github-checks',
              startedAt,
              endedAt,
              output: { githubChecks: cycle.githubChecks, failedChecks: [] },
            },
          ]),
    ],
  })
}
