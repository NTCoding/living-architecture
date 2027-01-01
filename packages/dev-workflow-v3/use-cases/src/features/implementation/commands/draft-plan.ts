import { z } from 'zod'
import {
  ImplementationPlan,
  PersonWords,
  Planner,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'

const PLAN_SCHEMA = z.object({
  summary: z.string().trim().min(1),
  items: z.array(z.object({ name: z.string().min(1), description: z.string().min(1) })).min(1),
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
  /**
   * The newest plan and everything that the person said, or null when the planner starts. The plan
   * is null when the planner asked or stopped before it had one.
   */
  readonly revision: { readonly plan: string | null; readonly words: readonly string[] } | null
}

/** @riviere-role command-use-case-result */
export interface DraftPlanResult {
  readonly outcome:
    | {
        readonly kind: 'drafted'
        readonly items: readonly { readonly name: string; readonly description: string }[]
        readonly markdown: string
        /** The plan for the person who approves it, in a few lines. */
        readonly summary: string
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
      access: 'read',
      answerSchema: PLAN_SCHEMA,
      maxSteps: 200,
      timeBudgetMs: TIME_BUDGET_MS,
    })
    if (outcome.kind === 'waiting') return { outcome }
    const { items, scopeChanges, summary } = outcome.answer
    return {
      outcome: {
        kind: 'drafted',
        items,
        markdown: ImplementationPlan.from(items).markdown(),
        summary,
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
    '- summary: what the person who approves the plan has to know, in at most five short sentences.',
    '- items: one per todo, in order. Each item has name, a short section title for the todo, and description, the instructions for that todo including the packages, files or checks it touches and how to verify it.',
    '- scopeChanges: one short sentence per difference between the plan and the issue, with its reason. Otherwise empty.',
  ].join('\n')
}

function revisionPrompt(revision: DraftPlanInput['revision']): readonly string[] {
  if (revision === null) return []
  return [
    ...(revision.plan === null
      ? ['You started before, but you did not finish a plan.', '']
      : [
          'You already wrote this plan. The person did not approve it yet:',
          '<plan>',
          revision.plan,
          '</plan>',
          '',
        ]),
    ...PersonWords.from(revision.words).reminder(),
    'Write the whole plan. Follow the words of the person.',
    '',
  ]
}
