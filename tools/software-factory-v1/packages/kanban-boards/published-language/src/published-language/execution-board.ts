import {
  EXECUTION_BOARD_COLUMNS,
  parseExecutionRunSummary,
  type ExecutionBoardColumn,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import { z } from 'zod'

/** @riviere-role published-language-data-structure */
export interface ExecutionBoardColumnGroup {
  readonly column: ExecutionBoardColumn
  readonly label: string
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role published-language-schema */
export interface ExecutionBoard {
  readonly columns: readonly ExecutionBoardColumnGroup[]
}

const executionBoardSchema = z.object({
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
    return { success: true, data: { columns } }
  }
  return { success: false, issues: runIssues }
}
