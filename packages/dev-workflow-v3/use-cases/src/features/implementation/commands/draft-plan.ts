import { z } from 'zod'
import { ImplementationPlan, Planner } from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'

const PLAN_SCHEMA = z.object({
  items: z.array(z.object({ name: z.string().min(1), description: z.string().min(1) })).min(1),
  needsInput: z.boolean(),
  question: z.string().nullable(),
  scopeChanges: z.array(z.string().min(1)),
})

const TIME_BUDGET_MS = 45 * 60 * 1000

/** @riviere-role command-use-case-input */
export interface DraftPlanInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly issueNumber: number
  readonly issueTitle: string
  readonly issueBody: string
  /** The plan that the person wants to change and everything they said about it. */
  readonly revision: { readonly plan: string; readonly words: readonly string[] } | null
}

/** @riviere-role command-use-case-result */
export interface DraftPlanResult {
  readonly outcome:
    | {
        readonly kind: 'drafted'
        readonly items: readonly { readonly name: string; readonly description: string }[]
        readonly markdown: string
        readonly question: string | null
        readonly scopeChanges: readonly string[]
      }
    | WaitingForPerson
}

/** @riviere-role command-use-case */
export class DraftPlan {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
  ) {}

  async execute(input: DraftPlanInput): Promise<DraftPlanResult> {
    const { outcome } = await this.runAgent({
      agentId: 'planner',
      model: input.model,
      thinking: input.thinking,
      subject: `issue-${String(input.issueNumber)}`,
      brief: Planner.singleton().brief(),
      prompt: planPrompt(input),
      worktreePath: input.worktreePath,
      writable: false,
      answerSchema: PLAN_SCHEMA,
      maxSteps: 200,
      timeBudgetMs: TIME_BUDGET_MS,
    })
    if (outcome.kind === 'waiting') return { outcome }
    const { items, needsInput, question, scopeChanges } = outcome.answer
    return {
      outcome: {
        kind: 'drafted',
        items,
        markdown: ImplementationPlan.from(items).markdown(),
        question: needsInput
          ? (question ?? 'The planner needs input before the work can start.')
          : null,
        scopeChanges,
      },
    }
  }
}

function planPrompt(input: DraftPlanInput): string {
  return [
    `Issue ${String(input.issueNumber)}: ${input.issueTitle}`,
    '',
    input.issueBody,
    '',
    ...revisionPrompt(input.revision),
    'Your response:',
    '- items: one per todo, in order. Each item has name, a short section title for the todo, and description, the instructions for that todo including the packages, files or checks it touches and how to verify it.',
    '- needsInput: true when a decision is needed before implementation, otherwise false.',
    '- question: the question for the developer when needsInput is true, otherwise null.',
    '- scopeChanges: one entry per difference between the plan and the issue, with its reason. Otherwise empty.',
  ].join('\n')
}

function revisionPrompt(revision: DraftPlanInput['revision']): readonly string[] {
  if (revision === null) return []
  return [
    'You already wrote this plan:',
    '<plan>',
    revision.plan,
    '</plan>',
    '',
    'The person did not approve it yet. This is everything they said about it, oldest first:',
    ...revision.words.map((words) => `<person>\n${words}\n</person>`),
    '',
    'Write the whole plan again. Follow the words of the person.',
    '',
  ]
}
