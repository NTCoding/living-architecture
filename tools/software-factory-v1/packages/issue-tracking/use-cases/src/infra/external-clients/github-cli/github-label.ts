import { z } from 'zod'
import { readWithSchema, type GitHubParseResult } from './github-parse-result'

/** @riviere-role external-client-model */
export interface GitHubLabelRecord {
  readonly name: string
}

/** @riviere-role external-client-model */
export interface GitHubLabelCreateRequest {
  readonly name: string
  readonly description: string
  readonly color: string
}

const labelRecordSchema: z.ZodType<GitHubLabelRecord> = z.object({ name: z.string().min(1) })

/** @riviere-role external-client-service */
export function parseGitHubLabelRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubLabelRecord[]> {
  return readWithSchema(z.array(labelRecordSchema), value)
}
