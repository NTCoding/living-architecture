import type { Workflow } from '@mastra/core/workflows'
import { z } from 'zod'

const stepSchema = z.object({
  status: z.string(),
  startedAt: z.number().nullable().default(null),
  endedAt: z.number().nullable().default(null),
  output: z.unknown(),
  suspendPayload: z.unknown(),
})

const snapshotSchema = z.object({
  status: z.string(),
  context: z.object({ input: z.unknown() }).catchall(z.unknown()),
})

const savedRunSchema = z.object({
  runId: z.string(),
  createdAt: z.coerce.date(),
  snapshot: snapshotSchema,
})

/** @riviere-role external-client-model */
export type MastraRunOutcome =
  | { readonly kind: 'finished'; readonly result: unknown }
  | { readonly kind: 'suspended'; readonly payload: unknown }
  | { readonly kind: 'stopped'; readonly reason: string }

/** @riviere-role external-client-model */
export interface MastraRunStep {
  readonly id: string
  readonly status: string
  readonly startedAt: number | null
  readonly endedAt: number | null
  readonly output: unknown
  readonly suspendPayload: unknown
}

/** @riviere-role external-client-model */
export interface MastraRunRecord {
  readonly workflowId: string
  readonly runId: string
  readonly status: string
  readonly createdAt: string
  readonly input: unknown
  readonly steps: readonly MastraRunStep[]
  /** What the run said when it suspended, or null when it isn't suspended. */
  readonly suspendPayload: unknown
}

/** @riviere-role external-client-service */
export async function startMastraRun(
  workflow: Workflow,
  request: { readonly runId: string; readonly input: unknown },
): Promise<MastraRunOutcome> {
  const run = await workflow.createRun({ runId: request.runId })
  return outcomeOf(await run.start({ inputData: request.input }))
}

/** @riviere-role external-client-service */
export async function resumeMastraRun(
  workflow: Workflow,
  request: { readonly runId: string; readonly resumeData: unknown },
): Promise<MastraRunOutcome> {
  const run = await workflow.createRun({ runId: request.runId })
  return outcomeOf(await run.resume({ resumeData: request.resumeData }))
}

/** @riviere-role external-client-service */
export async function listMastraRuns(workflow: Workflow): Promise<readonly MastraRunRecord[]> {
  const { runs } = await workflow.listWorkflowRuns()
  return runs.map((saved) => {
    const { runId, createdAt, snapshot } = savedRunSchema.parse(saved)
    const { input, ...context } = snapshot.context
    const steps = Object.entries(context).map(([id, step]) => stepFrom(id, step))
    return {
      workflowId: workflow.id,
      runId,
      status: snapshot.status,
      createdAt: createdAt.toISOString(),
      input,
      steps,
      suspendPayload: steps.find((step) => step.status === 'suspended')?.suspendPayload ?? null,
    }
  })
}

/**
 * The steps that a run has taken so far, or none when the run doesn't exist yet.
 *
 * @riviere-role external-client-service
 */
export async function readMastraRunSteps(
  workflow: Workflow,
  runId: string,
): Promise<readonly MastraRunStep[]> {
  const run = await workflow.getWorkflowRunById(runId, {
    withNestedWorkflows: false,
    fields: ['steps'],
  })
  return Object.entries(run?.steps ?? {}).map(([id, step]) => stepFrom(id, step))
}

function stepFrom(id: string, saved: unknown): MastraRunStep {
  const { status, startedAt, endedAt, output, suspendPayload } = stepSchema.parse(saved)
  return { id, status, startedAt, endedAt, output, suspendPayload }
}

type RunResult = Awaited<ReturnType<Awaited<ReturnType<Workflow['createRun']>>['start']>>

function outcomeOf(result: RunResult): MastraRunOutcome {
  if (result.status === 'success') return { kind: 'finished', result: result.result }
  if (result.status === 'suspended') {
    const waiting = Object.values(result.steps).find((step) => step.status === 'suspended')
    return { kind: 'suspended', payload: waiting?.suspendPayload }
  }
  if (result.status === 'failed') return { kind: 'stopped', reason: result.error.message }
  return { kind: 'stopped', reason: `The run ended as ${result.status}.` }
}
