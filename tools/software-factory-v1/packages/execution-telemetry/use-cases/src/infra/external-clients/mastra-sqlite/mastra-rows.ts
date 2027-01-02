import type { z } from 'zod'

/** @riviere-role external-client-error */
export class MastraRowParseError extends Error {
  constructor(
    readonly operation: string,
    readonly issues: string,
  ) {
    super(`Mastra SQLite returned a row that does not match ${operation}: ${issues}`)
    this.name = 'MastraRowParseError'
  }
}

/** @riviere-role external-client-service */
export function parseMastraJson(text: string | null): unknown {
  return text === null ? null : JSON.parse(text)
}

/** @riviere-role external-client-service */
export function parseMastraRows<T>(
  schema: z.ZodType<T>,
  operation: string,
  rows: readonly unknown[],
): readonly T[] {
  return rows.map((row) => {
    const parsed = schema.safeParse(row)
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')
      throw new MastraRowParseError(operation, issues)
    }
    return parsed.data
  })
}
