import { z } from 'zod'
import {
  CommittedWork,
  FeedbackResponses,
  Implementer,
  PersonRequest,
  PersonWords,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { CollectedFeedbackItem } from './collect-feedback'
import type { PersonAnswer } from './implement-plan'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'

const ROUNDS = 2
const TIME_BUDGET_MS = 60 * 60 * 1000

const FEEDBACK_SCHEMA = z.object({
  resolutions: z.array(
    z.object({
      commentId: z.number().int().min(1),
      outcome: z.enum(['addressed', 'partly-addressed', 'not-addressed']),
      response: z.string().min(1),
    }),
  ),
})

/** @riviere-role command-use-case-result-value */
export interface FeedbackResolution {
  readonly commentId: number
  readonly outcome: 'addressed' | 'partly-addressed' | 'not-addressed'
  readonly response: string
}

/** @riviere-role command-use-case-input */
export interface AddressFeedbackInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly subject: string
  readonly items: readonly CollectedFeedbackItem[]
  /** The responses a person approved, or null when the implementer decides about the feedback. */
  readonly approvedResponses: readonly unknown[] | null
  readonly baseSha: string
  readonly answer: PersonAnswer | null
}

/** @riviere-role command-use-case-result */
export interface AddressFeedbackResult {
  readonly outcome:
    | { readonly kind: 'committed'; readonly resolutions: readonly FeedbackResolution[] }
    | WaitingForPerson
}

type CheckWorkCommitted = (request: {
  readonly worktreePath: string
  readonly from: string | null
}) => Promise<{ readonly clean: boolean; readonly hasCommit: boolean; readonly status: string }>

/** @riviere-role command-use-case */
export class AddressFeedback {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
    private readonly checkWorkCommitted: CheckWorkCommitted,
  ) {}

  async execute(input: AddressFeedbackInput): Promise<AddressFeedbackResult> {
    const deadline = Date.now() + TIME_BUDGET_MS
    const before = CommittedWork.parse(
      await this.checkWorkCommitted({ worktreePath: input.worktreePath, from: input.baseSha }),
    )
    const progress = { prompt: feedbackPrompt(input, before.reminder()), roundsLeft: ROUNDS }
    for (;;) {
      const { outcome: round } = await this.runAgent({
        agentId: 'implementer',
        model: input.model,
        thinking: input.thinking,
        subject: input.subject,
        brief:
          input.approvedResponses === null
            ? Implementer.singleton().feedbackBrief()
            : Implementer.singleton().agreedFeedbackBrief(),
        prompt: progress.prompt,
        worktreePath: input.worktreePath,
        access: 'write',
        answerSchema: FEEDBACK_SCHEMA,
        maxSteps: 1000,
        timeBudgetMs: Math.max(deadline - Date.now(), 1),
      })
      if (round.kind === 'waiting') return { outcome: round }
      const { resolutions } = round.answer
      const work = CommittedWork.parse({
        ...(await this.checkWorkCommitted({
          worktreePath: input.worktreePath,
          from: input.baseSha,
        })),
        claimsChange: resolutions.some((resolution) => resolution.outcome !== 'not-addressed'),
      })
      const answered = new Set(resolutions.map((resolution) => resolution.commentId))
      const missing = input.items
        .map((item) => item.commentId)
        .filter((commentId) => !answered.has(commentId))
      if (work.isFinished() && missing.length === 0) {
        return { outcome: { kind: 'committed', resolutions } }
      }
      const left = [work.report(), missingReport(missing)].join('\n')
      progress.roundsLeft -= 1
      if (progress.roundsLeft === 0) {
        const reason = `The implementer did not finish the feedback.\n${left}`
        return {
          outcome: {
            kind: 'waiting',
            request: PersonRequest.parse({ kind: 'stopped', reason }).toJSON(),
          },
        }
      }
      progress.prompt = [
        'You are not finished.',
        left,
        'Commit your changes and return a response for every finding.',
        'A finding is only addressed when a commit of yours changes something for it.',
      ].join('\n')
    }
  }
}

function missingReport(missing: readonly number[]): string {
  return missing.length === 0
    ? 'Every finding has a response.'
    : `These findings have no response: ${missing.join(', ')}.`
}

function feedbackPrompt(input: AddressFeedbackInput, workBefore: readonly string[]): string {
  return [
    'Here is the feedback on the pull request.',
    '',
    'Respond to each item using the criteria in your instructions.',
    '',
    'Return one response for every item passed in. The workflow will not accept the',
    'step until the number of responses matches the number of items.',
    '',
    ...workBefore,
    ...answerPrompt(input.answer),
    'Feedback:',
    ...input.items.map((item) => itemPrompt(item)),
    ...approvedPrompt(input),
    '',
    'Your response:',
    '- resolutions: one per item.',
    '- each resolution has commentId, outcome (addressed, partly-addressed or not-addressed),',
    '  and response. Use not-addressed when no commit of yours changes anything for the item.',
    '- response: the text to post on that comment. Say why the feedback is valid, what',
    '  you changed, and how you verified it, or the technical reason for a rejection.',
  ].join('\n')
}

function itemPrompt(item: CollectedFeedbackItem): string {
  const place = item.file === null ? 'the pull request' : `${item.file}:${String(item.line)}`
  const author = item.source === 'person' ? `${item.reviewer}, a person` : item.reviewer
  return `- comment ${String(item.commentId)} ${place} [${author}] ${item.rule ?? 'no rule'} ${item.summary}`
}

function approvedPrompt(input: AddressFeedbackInput): readonly string[] {
  const approved = [
    ...FeedbackResponses.parse(input.approvedResponses ?? [])
      .all()
      .map((response) => `- comment ${String(response.commentId())}: ${response.agreement()}`),
    ...input.items.flatMap((item) =>
      item.agreed === null ? [] : [`- comment ${String(item.commentId)}: ${item.agreed}`],
    ),
  ]
  if (approved.length === 0) return []
  return ['', 'A person approved these responses. Do exactly this:', ...approved]
}

function answerPrompt(answer: PersonAnswer | null): readonly string[] {
  if (answer === null) return []
  const earlier = PersonWords.from(answer.earlierWords).reminder()
  if (answer.words === null) {
    return [...earlier, 'You stopped before you finished. Carry on.', '']
  }
  return [
    ...earlier,
    ...(answer.question === null ? [] : [`You asked: ${answer.question}`]),
    `The person answered: ${answer.words}`,
    '',
  ]
}
