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
    input blob,
    output blob,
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
  /** The reply that the step works on after it waited. */
  readonly resumed?: { readonly payload: Readonly<Record<string, unknown>>; readonly at: Date }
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
  if (step.endedAt !== null) {
    return 'success'
  }
  return step.suspendPayload === undefined || step.resumed !== undefined ? 'running' : 'suspended'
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
            ...(step.endedAt === null ? {} : { endedAt: step.endedAt.getTime() }),
            ...(step.output === undefined ? {} : { output: step.output }),
            ...(step.suspendPayload === undefined ? {} : { suspendPayload: step.suspendPayload }),
            ...(step.resumed === undefined
              ? {}
              : { resumePayload: step.resumed.payload, resumedAt: step.resumed.at.getTime() }),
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

/**
 * What a reviewer decided, or undefined while it still reads.
 * @riviere-role main
 */
export type ReviewerResult = 'APPROVED' | 'OPEN_FEEDBACK' | undefined

/**
 * A finding as the workflow writes it down.
 * @riviere-role main
 */
export interface RecordedFinding {
  readonly reviewer: string
  readonly file: string | null
  readonly line: number | null
  readonly summary: string
  readonly commentId: number
  readonly inThread: boolean
  /** Missing until the agents worked on it. */
  readonly fix?:
    | {
        readonly outcome: 'addressed' | 'partly-addressed' | 'not-addressed'
        readonly response: string
      }
    | undefined
}

/**
 * One round of a review that ran inside a run.
 * @riviere-role main
 */
export interface ReviewRoundRecording {
  readonly runId: string
  readonly round: number
  readonly startedAt: Date
  /** When all reviewers were done, or null while one of them still reads. */
  readonly reviewedAt: Date | null
  /** The names are the ones of the workflow. */
  readonly results: Readonly<Record<string, ReviewerResult>>
  readonly codeRabbitStatus?: string | undefined
  readonly githubChecks?: 'passed' | undefined
  readonly pullRequestUrl: string
  /** What the round found. Undefined while a reviewer still reads. */
  readonly findings?: readonly RecordedFinding[] | undefined
  /** When the agents fixed the findings. Its end is null while they still work on them. */
  readonly fix?: { readonly endedAt: Date | null } | undefined
  /** What the round waits for before the agents fix what it found. */
  readonly suspendPayload?: Readonly<Record<string, unknown>> | undefined
}

function reviewerStepsOf(round: ReviewRoundRecording): readonly RecordedStep[] {
  const { startedAt, reviewedAt } = round
  return Object.entries(round.results).map(([name, result]) => ({
    name,
    startedAt,
    endedAt: result === undefined ? null : (reviewedAt ?? startedAt),
    ...(result === undefined ? {} : { output: { verdicts: [{ status: result }] } }),
  }))
}

/** @riviere-role main */
export function findingsOutputOf(
  pullRequestUrl: string,
  findings: readonly RecordedFinding[],
): Readonly<Record<string, unknown>> {
  return {
    pullRequestUrl,
    findings: findings.map(({ reviewer, file, line, summary, commentId, inThread }) => ({
      reviewer,
      file,
      line,
      summary,
      commentId,
      inThread,
    })),
  }
}

/** @riviere-role main */
export function resolutionsOutputOf(
  findings: readonly RecordedFinding[],
): Readonly<Record<string, unknown>> {
  return {
    resolutions: findings.flatMap(({ commentId, fix }) =>
      fix === undefined ? [] : [{ commentId, ...fix }],
    ),
  }
}

function stepsAfterReviewOf(
  round: ReviewRoundRecording,
  reviewedAt: Date,
): readonly RecordedStep[] {
  const atOnce = { startedAt: reviewedAt, endedAt: reviewedAt }
  const { codeRabbitStatus, githubChecks, findings, fix, suspendPayload } = round
  return [
    { name: 'collect-verdicts', ...atOnce, output: { reviewerStatuses: round.results } },
    ...(codeRabbitStatus === undefined
      ? []
      : [
          {
            name: 'wait-for-coderabbit',
            ...atOnce,
            output: { coderabbitStatus: codeRabbitStatus },
          },
        ]),
    ...(githubChecks === undefined
      ? []
      : [
          { name: 'wait-for-github-checks', ...atOnce, output: { githubChecks, failedChecks: [] } },
        ]),
    ...(findings === undefined
      ? []
      : [
          {
            name: 'collect-feedback',
            ...atOnce,
            output: findingsOutputOf(round.pullRequestUrl, findings),
          },
        ]),
    ...(suspendPayload === undefined
      ? []
      : [
          {
            name: 'wait-for-responses-approval',
            startedAt: reviewedAt,
            endedAt: null,
            suspendPayload,
          },
        ]),
    ...(fix === undefined
      ? []
      : [
          {
            name: 'address-feedback',
            startedAt: reviewedAt,
            endedAt: fix.endedAt,
            ...(fix.endedAt === null ? {} : { output: resolutionsOutputOf(findings ?? []) }),
          },
        ]),
  ]
}

function statusOfRound(round: ReviewRoundRecording): RunRecording['status'] {
  if (round.suspendPayload !== undefined) {
    return 'suspended'
  }
  return round.reviewedAt === null || round.fix?.endedAt === null ? 'running' : 'success'
}

/** @riviere-role main */
export function recordReviewRound(database: DatabaseSync, round: ReviewRoundRecording): void {
  const { startedAt, reviewedAt } = round
  recordRun(database, {
    workflowName: 'review-cycle',
    runId: `${round.runId}-review-${String(round.round)}`,
    status: statusOfRound(round),
    startedAt,
    updatedAt: round.fix?.endedAt ?? reviewedAt ?? startedAt,
    input: { cyclesReview: true },
    steps: [
      ...reviewerStepsOf(round),
      ...(reviewedAt === null ? [] : stepsAfterReviewOf(round, reviewedAt)),
    ],
  })
}
