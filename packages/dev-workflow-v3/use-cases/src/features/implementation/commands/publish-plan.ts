import type { CommentOnIssue } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-issue'

/** @riviere-role command-use-case-input */
export interface PublishPlanInput {
  readonly issueNumber: number
  readonly plan: string
  readonly scopeChanges: readonly string[]
  readonly waitsForApproval: boolean
}

/** @riviere-role command-use-case-result */
export interface PublishPlanResult {
  readonly createdAt: string
  /** Where a person can read the plan. */
  readonly url: string
}

/**
 * Posts the plan on the issue, with the commands a person needs to decide about it.
 *
 * @riviere-role command-use-case
 */
export class PublishPlan {
  constructor(private readonly commentOnIssue: CommentOnIssue) {}

  async execute(input: PublishPlanInput): Promise<PublishPlanResult> {
    const { createdAt, url } = await this.commentOnIssue({
      issueNumber: input.issueNumber,
      body: planComment(input),
    })
    return { createdAt, url }
  }
}

function planComment(input: PublishPlanInput): string {
  return [
    "[dev-workflow-v3] Implementer's plan",
    '',
    input.plan,
    ...(input.scopeChanges.length === 0
      ? []
      : [
          '',
          '### Differs from the issue',
          '',
          ...input.scopeChanges.map((change) => `- ${change}`),
        ]),
    '',
    '---',
    '',
    `Run \`issue-${String(input.issueNumber)}\`.`,
    ...nextStep(input),
  ].join('\n')
}

function nextStep(input: PublishPlanInput): readonly string[] {
  const resume = `pnpm factory resume ${String(input.issueNumber)}`
  if (!input.waitsForApproval) return []
  return [
    '',
    'The run needs your decision:',
    '',
    `- \`${resume} --approve\` starts the implementation.`,
    `- \`${resume} --answer "<what to change, or a question>"\` talks with the planner about it.`,
  ]
}
