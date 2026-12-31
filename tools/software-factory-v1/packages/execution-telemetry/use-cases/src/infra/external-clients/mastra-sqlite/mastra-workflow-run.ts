import { z } from 'zod'
import { parseMastraRows } from './mastra-rows'

/** @riviere-role external-client-model */
export interface MastraWorkflowRunRecord {
  readonly runId: string
  readonly workflowName: string
  readonly startedAt: string
  readonly endedAt: string | null
  readonly updatedAt: string
}

const workflowRunRowSchema = z.object({
  runId: z.string().min(1),
  workflowName: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1).nullable(),
  updatedAt: z.string().min(1),
})

/** @riviere-role external-client-service */
export function parseMastraWorkflowRuns(
  rows: readonly unknown[],
): readonly MastraWorkflowRunRecord[] {
  return parseMastraRows(workflowRunRowSchema, 'mastra_workflow_snapshot', rows)
}
