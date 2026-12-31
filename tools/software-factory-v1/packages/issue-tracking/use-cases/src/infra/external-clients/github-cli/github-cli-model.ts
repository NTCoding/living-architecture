import { z } from 'zod'

/** @riviere-role external-client-model */
export interface GitHubCommandOutput {
  readonly exitCode: number
  readonly stdout: string
  readonly stderr: string
}

/** @riviere-role external-client-model */
export interface GitHubCommandRunner {
  /** The input is what the command reads from stdin. */
  runGhCommand(args: readonly string[], input?: string): Promise<GitHubCommandOutput>
}

/** @riviere-role external-client-model */
export type GitHubIssueState = 'OPEN' | 'CLOSED'

/** @riviere-role external-client-model */
export type GitHubPullRequestState = 'OPEN' | 'MERGED' | 'CLOSED'

/** @riviere-role external-client-model */
export type GitHubReviewDecision = '' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED'

/** @riviere-role external-client-model */
export interface GitHubIssueLabelRecord {
  readonly name: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueMilestoneRecord {
  readonly title: string
}

/** @riviere-role external-client-model */
export interface GitHubIssueAssigneeRecord {
  readonly login: string
}

/** @riviere-role external-client-model */
export interface GitHubLabelCreateRequest {
  readonly name: string
  readonly description: string
  readonly color: string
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
  readonly labels: readonly GitHubIssueLabelRecord[]
  readonly assignees: readonly GitHubIssueAssigneeRecord[]
  readonly milestone: GitHubIssueMilestoneRecord | null
  readonly updatedAt: string
}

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

const issueLabelSchema = z.object({ name: z.string().min(1) })

const issueMilestoneSchema = z.object({ title: z.string().min(1) })

const issueBodyRecordSchema: z.ZodType<GitHubIssueBodyRecord> = z.object({
  number: z.number().int().positive(),
  body: z.string(),
})

const issueRecordSchema: z.ZodType<GitHubIssueRecord> = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(['OPEN', 'CLOSED']),
  url: z.string().min(1),
  labels: z.array(issueLabelSchema),
  assignees: z.array(z.object({ login: z.string().min(1) })),
  milestone: issueMilestoneSchema.nullable(),
  updatedAt: z.string().min(1),
})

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

/** @riviere-role external-client-model */
export type GitHubParseResult<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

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
export function parseGitHubLabelRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubIssueLabelRecord[]> {
  return readWithSchema(z.array(issueLabelSchema), value)
}

/** @riviere-role external-client-service */
export function parseGitHubIssueRecord(value: unknown): GitHubParseResult<GitHubIssueRecord> {
  return readWithSchema(issueRecordSchema, value)
}

/** @riviere-role external-client-service */
export function parseGitHubPullRequestRecords(
  value: unknown,
): GitHubParseResult<readonly GitHubPullRequestRecord[]> {
  return readWithSchema(z.array(pullRequestRecordSchema), value)
}

function readWithSchema<T>(schema: z.ZodType<T>, value: unknown): GitHubParseResult<T> {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
