import { z } from 'zod'
import {
  FeedbackResponses,
  Implementer,
  PersonRequest,
  PersonWords,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { RunAgentInput, RunAgentResult, WaitingForPerson } from './run-agent'
import type { CollectedFeedbackItem } from './collect-feedback'

const TIME_BUDGET_MS = 45 * 60 * 1000
const ROUNDS = 2

const PROPOSALS_SCHEMA = z.object({
  responses: z.array(
    z.object({
      commentId: z.number().int().min(1),
      problem: z.string().min(1),
      action: z.enum(['fix', 'reject', 'discuss']),
      response: z.string().min(1),
      scopeChange: z.string().nullable(),
    }),
  ),
})

/** @riviere-role command-use-case-input */
export interface ProposeResponsesInput {
  readonly model: string
  readonly thinking: string
  readonly worktreePath: string
  readonly subject: string
  readonly items: readonly CollectedFeedbackItem[]
  /**
   * The newest responses and everything that the person said, or null when the implementer starts.
   * There are no responses when it asked or stopped before it planned them.
   */
  readonly revision: {
    readonly responses: readonly unknown[]
    readonly words: readonly string[]
  } | null
}

/** @riviere-role command-use-case-result */
export interface ProposeResponsesResult {
  readonly outcome:
    | { readonly kind: 'proposed'; readonly responses: readonly unknown[] }
    | WaitingForPerson
}

type Proposal = z.infer<typeof PROPOSALS_SCHEMA>['responses'][number]

/**
 * Plans the response to every piece of feedback without changing anything.
 *
 * @riviere-role command-use-case
 */
export class ProposeResponses {
  constructor(
    private readonly runAgent: <Answer>(
      input: RunAgentInput<Answer>,
    ) => Promise<RunAgentResult<Answer>>,
  ) {}

  async execute(input: ProposeResponsesInput): Promise<ProposeResponsesResult> {
    const progress = { prompt: proposalPrompt(input), roundsLeft: ROUNDS }
    for (;;) {
      const { outcome: round } = await this.runAgent({
        agentId: 'implementer',
        model: input.model,
        thinking: input.thinking,
        subject: input.subject,
        brief: Implementer.singleton().proposalBrief(),
        prompt: progress.prompt,
        worktreePath: input.worktreePath,
        access: 'read',
        answerSchema: PROPOSALS_SCHEMA,
        maxSteps: 400,
        timeBudgetMs: TIME_BUDGET_MS,
      })
      if (round.kind === 'waiting') return { outcome: round }
      const proposals = new Map(
        round.answer.responses.map((proposal) => [proposal.commentId, proposal]),
      )
      const planned = input.items.flatMap((item) => {
        const proposal = proposals.get(item.commentId)
        return proposal === undefined ? [] : [{ item, proposal }]
      })
      if (planned.length === input.items.length)
        return proposedFor(planned, (input.revision?.words ?? []).length > 0)
      const missing = input.items.filter((item) => !proposals.has(item.commentId))
      const ids = missing.map((item) => String(item.commentId)).join(', ')
      progress.roundsLeft -= 1
      if (progress.roundsLeft === 0) {
        return {
          outcome: {
            kind: 'waiting',
            request: PersonRequest.fromStop({
              raisedBy: 'implementer',
              title: 'Some findings have no response',
              context: "I didn't say what I want to do about every finding of the review.",
              request: 'Can I try again?',
              needs: 'Continue, or tell me what to do differently.',
            }).toJSON(),
          },
        }
      }
      progress.prompt = `You are not finished. You did not plan a response to these comments: ${ids}. Return one response for every item, including the ones you already planned.`
    }
  }
}

function proposedFor(
  planned: readonly { readonly item: CollectedFeedbackItem; readonly proposal: Proposal }[],
  personHasSpoken: boolean,
): ProposeResponsesResult {
  const responses = planned.map(({ item, proposal }) => ({
    ...proposal,
    raisedBy: item.reviewer,
    fromPerson: item.source === 'person',
    place: placeOf(item),
    summary: item.headline,
  }))
  return {
    outcome: {
      kind: 'proposed',
      responses: FeedbackResponses.fromProposals(responses, personHasSpoken).toJSON(),
    },
  }
}

function placeOf(item: CollectedFeedbackItem): string {
  if (item.file === null) return 'the pull request'
  return item.line === null ? item.file : `${item.file}:${String(item.line)}`
}

function proposalPrompt(input: ProposeResponsesInput): string {
  return [
    'Plan the responses to this feedback on the pull request.',
    '',
    'Feedback:',
    ...input.items.map((item) => itemPrompt(item)),
    '',
    ...revisionPrompt(input.revision),
    'Your response:',
    '- responses: one per item, with commentId, problem, action (fix, reject or discuss), response and scopeChange.',
  ].join('\n')
}

function itemPrompt(item: CollectedFeedbackItem): string {
  const rule = item.rule === null ? [] : [`Rule: ${item.rule}`]
  return [
    `<item comment="${String(item.commentId)}" place="${placeOf(item)}" raisedBy="${item.reviewer}" source="${item.source}">`,
    ...rule,
    item.summary,
    '</item>',
  ].join('\n')
}

function revisionPrompt(revision: ProposeResponsesInput['revision']): readonly string[] {
  if (revision === null) return []
  return [
    ...(revision.responses.length === 0
      ? ['You started before, but you did not plan the responses.', '']
      : [
          'You already planned these responses. The person sees them with these numbers, but did not approve them yet:',
          '<responses>',
          FeedbackResponses.parse(revision.responses).agreements(),
          '</responses>',
          '',
        ]),
    ...PersonWords.from(revision.words).reminder(),
    'Plan every response. The words of the person decide the items they mention.',
    '',
  ]
}
