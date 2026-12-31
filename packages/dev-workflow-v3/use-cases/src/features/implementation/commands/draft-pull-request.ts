import { z } from 'zod'
import {
  PullRequestTitle,
  PullRequestWriter,
  ScopeAmendment,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult } from './run-agent'

const TIME_BUDGET_MS = 10 * 60 * 1000

/** The code repairs the title, so the schema accepts every title that the writer returns. */
const DRAFT_SCHEMA = z.object({
  commitType: z.string(),
  commitScope: z.string(),
  subject: z.string(),
  description: z.string().min(1),
  problem: z.string().min(1),
  acceptanceCriteria: z.string().min(1),
  keyChanges: z.string().min(1),
  architectureImpact: z.string(),
  validation: z.string().min(1),
  notes: z.string(),
})

type Draft = z.infer<typeof DRAFT_SCHEMA>

/** @riviere-role command-use-case-input */
export interface DraftPullRequestInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly issueNumber: number
  readonly issueTitle: string
  readonly issueBody: string
  readonly changedFiles: readonly string[]
  readonly commitSha: string
  /** What the person approved beyond the issue. */
  readonly scopeChanges: readonly string[]
}

/** @riviere-role command-use-case-result */
export interface DraftPullRequestResult {
  readonly title: string
  readonly body: string
}

/** @riviere-role domain-error */
class PullRequestNotDrafted extends Error {
  constructor() {
    super('The pull request writer stopped before it returned a draft.')
    this.name = 'PullRequestNotDrafted'
  }
}

/** @riviere-role command-use-case */
export class DraftPullRequest {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
  ) {}

  async execute(input: DraftPullRequestInput): Promise<DraftPullRequestResult> {
    const { outcome } = await this.runAgent({
      agentId: 'pull-request-writer',
      model: input.model,
      thinking: input.thinking,
      subject: `issue-${String(input.issueNumber)}`,
      brief: PullRequestWriter.singleton().brief(),
      prompt: pullRequestPrompt(input),
      worktreePath: input.worktreePath,
      writable: false,
      answerSchema: DRAFT_SCHEMA,
      maxSteps: 50,
      timeBudgetMs: TIME_BUDGET_MS,
    })
    if (outcome.kind === 'waiting') throw new PullRequestNotDrafted()
    return {
      title: PullRequestTitle.from({ ...input, ...outcome.answer }).value(),
      body: ScopeAmendment.parse(input.scopeChanges).recordedIn(bodyOf(input, outcome.answer)),
    }
  }
}

function bodyOf(input: DraftPullRequestInput, draft: Draft): string {
  const sections = [
    ['Description', draft.description],
    ['Linked Issue', `Closes #${String(input.issueNumber)}`],
    ['What Problem Does This PR Solve?', draft.problem],
    ['Acceptance Criteria', draft.acceptanceCriteria],
    ['Key Changes', draft.keyChanges],
    ['Notable Architectural Changes / Impact', draft.architectureImpact],
    ['Validation', draft.validation],
    ['Notes', draft.notes],
  ] as const
  return sections.map(([heading, content]) => `## ${heading}\n\n${content}`).join('\n\n')
}

function pullRequestPrompt(input: DraftPullRequestInput): string {
  return [
    `Write the pull request for issue ${String(input.issueNumber)}: ${input.issueTitle}`,
    '',
    'The issue:',
    input.issueBody,
    '',
    'The files this branch changes:',
    input.changedFiles.map((file) => `- ${file}`).join('\n'),
    '',
    'The repository checks ran when the work was committed, and the commit exists.',
    `The commit on the branch is ${input.commitSha}.`,
    '',
    'Your response:',
    '- commitType: one of build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test.',
    '- commitScope: one lower case word naming the area, 1 to 20 characters.',
    '- subject: what the change does, on one line. Start in lower case and end without a full stop.',
    '  The whole title is "commitType(commitScope): subject". It may have 100 characters at most.',
    '- description: one short paragraph.',
    '- problem: why the change is needed, in the words of the issue.',
    '- acceptanceCriteria: the criteria from the issue, as a list.',
    '- keyChanges: the files and what changed in them.',
    '- architectureImpact: what a reviewer should know, or "None".',
    '- validation: what was run and what it reported.',
    '- notes: anything else the reviewer needs, or "None".',
  ].join('\n')
}
