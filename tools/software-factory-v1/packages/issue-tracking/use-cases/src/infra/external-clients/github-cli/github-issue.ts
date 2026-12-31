import { z } from 'zod'
import type { GitHubLabelRecord } from './github-label'
import { readWithSchema, type GitHubParseResult } from './github-parse-result'

/** @riviere-role external-client-model */
export type GitHubIssueState = 'OPEN' | 'CLOSED'

/** @riviere-role external-client-model */
export interface GitHubIssueMilestoneRecord {
  readonly title: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueAssigneeRecord {
  readonly login: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueCreateRequest {
  readonly title: string
  readonly body: string
  readonly milestoneTitle: string
  readonly labels: readonly string[]
}

/** @riviere-role external-client-model */
export interface GitHubIssueEnsureRequest extends GitHubIssueCreateRequest {
  /** The line of the body that no other issue of the milestone has. */
  readonly identifyingLine: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueBodyRecord {
  readonly number: number
  readonly body: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueRecord {
  readonly number: number
  readonly title: string
  readonly state: GitHubIssueState
  readonly url: string
  readonly labels: readonly GitHubLabelRecord[]
  readonly assignees: readonly GitHubIssueAssigneeRecord[]
  readonly milestone: GitHubIssueMilestoneRecord | null
  readonly updatedAt: string
}

const issueBodyRecordSchema: z.ZodType<GitHubIssueBodyRecord> = z.object({
  number: z.number().int().positive(),
  body: z.string(),
})

const issueRecordSchema: z.ZodType<GitHubIssueRecord> = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(['OPEN', 'CLOSED']),
  url: z.string().min(1),
  labels: z.array(z.object({ name: z.string().min(1) })),
  assignees: z.array(z.object({ login: z.string().min(1) })),
  milestone: z.object({ title: z.string().min(1) }).nullable(),
  updatedAt: z.string().min(1),
})

/** @riviere-role external-client-service */
export function parseGitHubIssueRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubIssueRecord[]> {
  return readWithSchema(z.array(issueRecordSchema), value)
}

/** @riviere-role external-client-service */
export function parseGitHubIssueBodyRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubIssueBodyRecord[]> {
  return readWithSchema(z.array(issueBodyRecordSchema), value)
}

/** @riviere-role external-client-service */
export function parseGitHubIssueRecord(value: unknown): GitHubParseResult<GitHubIssueRecord> {
  return readWithSchema(issueRecordSchema, value)
}
