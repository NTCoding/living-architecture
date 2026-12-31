import { z } from 'zod'
import { Reviewer } from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult } from './run-agent'

const TIME_BUDGET_MS = 45 * 60 * 1000

const VERDICT_SCHEMA = z.object({
  status: z.enum(['APPROVED', 'OPEN_FEEDBACK']),
  findings: z.array(
    z.object({
      file: z.string().nullable(),
      line: z.number().int().min(1).nullable(),
      rule: z.string().nullable(),
      summary: z.string().min(1),
    }),
  ),
})

/** @riviere-role command-use-case-input */
export interface ReviewChangeInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly subject: string
  readonly reviewer: string
  readonly pullRequestNumber: number
  readonly pullRequestTitle: string
  readonly pullRequestBody: string
  readonly linkedIssues: readonly {
    readonly number: number
    readonly title: string
    readonly body: string
  }[]
  /** What was settled with a person before this review, oldest first. */
  readonly decisions: readonly string[]
  readonly raisedFindingsBefore: boolean
  readonly diff: string
  /** The commit that was reviewed before, or null when the diff is the whole pull request. */
  readonly changesSince: string | null
}

/** @riviere-role command-use-case-result */
export interface ReviewChangeResult {
  readonly status: 'APPROVED' | 'OPEN_FEEDBACK'
  readonly findings: readonly {
    readonly file: string | null
    readonly line: number | null
    readonly rule: string | null
    readonly summary: string
  }[]
}

/** @riviere-role domain-error */
class ReviewNotFinished extends Error {
  constructor(reviewer: string) {
    super(`The ${reviewer} stopped before it returned a verdict.`)
    this.name = 'ReviewNotFinished'
  }
}

/** @riviere-role command-use-case */
export class ReviewChange {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
  ) {}

  async execute(input: ReviewChangeInput): Promise<ReviewChangeResult> {
    const reviewer = Reviewer.fromName(input.reviewer)
    const { outcome } = await this.runAgent({
      agentId: reviewer.name(),
      model: input.model,
      thinking: input.thinking,
      subject: input.subject,
      brief: reviewer.brief(),
      prompt: reviewPrompt(input),
      worktreePath: input.worktreePath,
      writable: false,
      answerSchema: VERDICT_SCHEMA,
      maxSteps: 200,
      timeBudgetMs: TIME_BUDGET_MS,
    })
    if (outcome.kind === 'waiting') throw new ReviewNotFinished(input.reviewer)
    return outcome.answer
  }
}

function reviewPrompt(input: ReviewChangeInput): string {
  return [
    `Review pull request ${String(input.pullRequestNumber)} as the ${input.reviewer}.`,
    input.raisedFindingsBefore
      ? 'You raised findings before. Say whether they are fixed.'
      : 'This is your first review of this change.',
    '',
    `<pull-request title="${input.pullRequestTitle}">`,
    input.pullRequestBody,
    '</pull-request>',
    '',
    ...linkedIssuesPrompt(input.linkedIssues),
    'Decision history, oldest first. These decisions are binding:',
    input.decisions.length === 0
      ? 'No decisions were made yet.'
      : input.decisions.map((decision) => `<decision>\n${decision}\n</decision>`).join('\n'),
    '',
    input.changesSince === null
      ? 'Diff of the whole pull request:'
      : `The changes since commit ${input.changesSince}, which was reviewed before. Raise new findings only on these changes:`,
    input.diff,
    '',
    'Your response:',
    '- status: APPROVED when you have no findings, OPEN_FEEDBACK when you do.',
    '- findings: one per problem, each with file, line, rule and summary.',
    '  rule is the rule you applied, or null. summary says what is wrong and what good looks like.',
    '  file and line are null when no line of the diff shows the problem.',
  ].join('\n')
}

function linkedIssuesPrompt(issues: ReviewChangeInput['linkedIssues']): readonly string[] {
  if (issues.length === 0) return ['No issue is linked to this pull request.', '']
  return issues.flatMap((issue) => [
    `<linked-issue number="${String(issue.number)}" title="${issue.title}">`,
    issue.body,
    '</linked-issue>',
    '',
  ])
}
