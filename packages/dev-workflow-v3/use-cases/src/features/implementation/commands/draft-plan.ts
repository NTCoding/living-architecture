import { z } from 'zod'
import {
  BlockerQuestion,
  ImplementationPlan,
  PersonWords,
  Planner,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'

const TEXT_SCHEMA = z.string().trim().min(1)

const QUESTION_SCHEMA = z.object({
  question: TEXT_SCHEMA,
  situation: TEXT_SCHEMA,
  options: z.array(z.object({ choice: TEXT_SCHEMA, consequence: TEXT_SCHEMA })),
  recommendation: TEXT_SCHEMA.nullable(),
})

const PLAN_SCHEMA = z.object({
  items: z.array(z.object({ name: z.string().min(1), description: z.string().min(1) })).min(1),
  needsInput: z.boolean(),
  question: QUESTION_SCHEMA.nullable(),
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
      access: 'read',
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
        question: needsInput ? questionText(question) : null,
        scopeChanges,
      },
    }
  }
}

function questionText(question: z.infer<typeof QUESTION_SCHEMA> | null): string {
  if (question === null) return 'The planner needs input before the work can start.'
  return BlockerQuestion.parse(question).text()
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
    '- question: the question for the person when needsInput is true, otherwise null. They see only what you write in it, so it holds the question, the situation, the options with what each one leads to, and your recommendation.',
    '- scopeChanges: one entry per difference between the plan and the issue, with its reason. Otherwise empty.',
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
