import { z } from 'zod'
import {
  CommittedWork,
  Implementer,
  PersonRequest,
  PersonWords,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'

const ROUNDS = 3
const TIME_BUDGET_MS = 60 * 60 * 1000

const IMPLEMENTATION_SCHEMA = z.object({
  outcome: z.literal('complete'),
  allWorkCommitted: z.boolean(),
})

/** @riviere-role command-use-case-result-value */
export interface PersonAnswer {
  /** What the person and the agents said, oldest first. */
  readonly words: readonly string[]
  /** Whether the agent stopped before its work was done. */
  readonly wasStopped: boolean
}

/** @riviere-role command-use-case-input */
export interface ImplementPlanInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly issueNumber: number
  readonly plan: string
  readonly answer: PersonAnswer | null
}

/** @riviere-role command-use-case-result */
export interface ImplementPlanResult {
  readonly outcome:
    | {
        readonly kind: 'committed'
        readonly commitSha: string
        readonly changedFiles: readonly string[]
      }
    | WaitingForPerson
}

type CheckWorkCommitted = (request: {
  readonly worktreePath: string
  readonly from: string | null
}) => Promise<{
  readonly clean: boolean
  readonly hasCommit: boolean
  readonly sha: string
  readonly status: string
  readonly changedFiles: readonly string[]
}>

/** @riviere-role command-use-case */
export class ImplementPlan {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
    private readonly checkWorkCommitted: CheckWorkCommitted,
  ) {}

  async execute(input: ImplementPlanInput): Promise<ImplementPlanResult> {
    const deadline = Date.now() + TIME_BUDGET_MS
    const before = CommittedWork.parse(
      await this.checkWorkCommitted({ worktreePath: input.worktreePath, from: null }),
    )
    const progress = {
      prompt: implementationPrompt(input, before.reminder()),
      roundsLeft: ROUNDS,
    }
    for (;;) {
      const { outcome: round } = await this.runAgent({
        agentId: 'implementer',
        model: input.model,
        thinking: input.thinking,
        subject: `issue-${String(input.issueNumber)}`,
        brief: Implementer.singleton().brief(),
        prompt: progress.prompt,
        worktreePath: input.worktreePath,
        access: 'write',
        answerSchema: IMPLEMENTATION_SCHEMA,
        maxSteps: 1000,
        timeBudgetMs: Math.max(deadline - Date.now(), 1),
      })
      if (round.kind === 'waiting') return { outcome: round }
      const committed = await this.checkWorkCommitted({
        worktreePath: input.worktreePath,
        from: null,
      })
      const work = CommittedWork.parse(committed)
      if (work.isFinished()) {
        return {
          outcome: {
            kind: 'committed',
            commitSha: committed.sha,
            changedFiles: committed.changedFiles,
          },
        }
      }
      progress.roundsLeft -= 1
      if (progress.roundsLeft === 0) return unfinished(work)
      progress.prompt = nudgePrompt(work)
    }
  }
}

function unfinished(work: CommittedWork): ImplementPlanResult {
  return {
    outcome: {
      kind: 'waiting',
      request: PersonRequest.fromStop({
        raisedBy: 'implementer',
        title: 'My work is not committed',
        context: `I said that the work is complete, but the worktree disagrees.\n\n${work.report()}`,
        request: 'Can I try again?',
        needs: 'Continue, or tell me what to do differently.',
      }).toJSON(),
    },
  }
}

function nudgePrompt(work: CommittedWork): string {
  return [
    'You said the work is complete, but the worktree says otherwise.',
    '',
    work.report(),
    '',
    'Finish the work, run the checks, commit it with a conventional message, and only then',
    'return the result.',
  ].join('\n')
}

function implementationPrompt(input: ImplementPlanInput, workBefore: readonly string[]): string {
  return [
    `Implement issue ${String(input.issueNumber)} in this workspace.`,
    '',
    'Plan:',
    input.plan,
    '',
    'Your response:',
    '- outcome: "complete". When you cannot complete the plan, raise the reason with the ask-user tool instead.',
    '- allWorkCommitted: true when you have committed your work.',
    '',
    ...workBefore,
    ...answerPrompt(input.answer),
  ].join('\n')
}

function answerPrompt(answer: PersonAnswer | null): readonly string[] {
  if (answer === null) return []
  return [
    ...PersonWords.from(answer.words).reminder(),
    ...(answer.wasStopped ? ['You stopped before you finished. Carry on.'] : []),
  ]
}
