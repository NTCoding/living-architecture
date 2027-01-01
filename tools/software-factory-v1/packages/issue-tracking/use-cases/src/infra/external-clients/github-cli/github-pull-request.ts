import { z } from 'zod'
import { readWithSchema, type GitHubParseResult } from './github-parse-result'

/** @riviere-role external-client-model */
export type GitHubPullRequestState = 'OPEN' | 'MERGED' | 'CLOSED'

/** @riviere-role external-client-model */
export type GitHubReviewDecision = '' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED'

/** @riviere-role external-client-model */
export interface GitHubPullRequestRecord {
  readonly number: number
  readonly title: string
  readonly state: GitHubPullRequestState
  readonly isDraft: boolean
  readonly url: string
  readonly reviewDecision: GitHubReviewDecision
  readonly closingIssuesReferences: readonly { readonly number: number }[]
  readonly updatedAt: string
}

const pullRequestRecordSchema: z.ZodType<GitHubPullRequestRecord> = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(['OPEN', 'MERGED', 'CLOSED']),
  isDraft: z.boolean(),
  url: z.string().min(1),
  reviewDecision: z.enum(['', 'APPROVED', 'CHANGES_REQUESTED', 'REVIEW_REQUIRED']),
  closingIssuesReferences: z.array(z.object({ number: z.number().int().positive() })),
  updatedAt: z.string().min(1),
})

/** @riviere-role external-client-service */
export function parseGitHubPullRequestRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubPullRequestRecord[]> {
  return readWithSchema(z.array(pullRequestRecordSchema), value)
}
