import {
  EXECUTION_BOARD_COLUMNS,
  parseExecutionRunSummary,
  type ExecutionBoardColumn,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import { z } from 'zod'
import { TICKET_READINESS, type TicketToBuild } from './ticket-to-build'

/** @riviere-role published-language-data-structure */
export interface ExecutionBoardColumnGroup {
  readonly column: ExecutionBoardColumn
  readonly label: string
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role published-language-schema */
export interface ExecutionBoard {
  readonly ticketsToBuild: readonly TicketToBuild[]
  readonly columns: readonly ExecutionBoardColumnGroup[]
}

const executionBoardSchema = z.object({
  ticketsToBuild: z.array(
    z.object({
      issueNumber: z.number().int().positive(),
      title: z.string().min(1),
      issueUrl: z.string().min(1),
      epicSlug: z.string().min(1).optional(),
      deliverableCode: z.string().min(1).optional(),
      kind: z.string().min(1).optional(),
      readiness: z.enum(TICKET_READINESS),
      waitsFor: z.array(z.string().min(1)),
      takenBy: z.array(z.string().min(1)),
      recommended: z.boolean(),
    }),
  ),
  columns: z.array(
    z.object({
      column: z.enum(EXECUTION_BOARD_COLUMNS),
      label: z.string().min(1),
      runs: z.array(z.unknown()),
    }),
  ),
})

/** @riviere-role published-language-parser */
export function parseExecutionBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: ExecutionBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = executionBoardSchema.safeParse(value)
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    }
  }
  const runIssues: string[] = []
  const columns = parsed.data.columns.map((group) => ({
    column: group.column,
    label: group.label,
    runs: group.runs.flatMap((run, index) => {
      const parsedRun = parseExecutionRunSummary(run)
      if (parsedRun.success) {
        return [parsedRun.data]
      }
      runIssues.push(`columns.${group.column}.runs.${String(index)}`)
      return []
    }),
  }))
  if (runIssues.length === 0) {
    return { success: true, data: { ticketsToBuild: parsed.data.ticketsToBuild, columns } }
  }
  return { success: false, issues: runIssues }
}
