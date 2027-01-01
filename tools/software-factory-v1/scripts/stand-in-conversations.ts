import { createHash } from 'node:crypto'
import type {
  AgentConversation,
  ConversationMessage,
  RunReplyKind,
  RunWaitKind,
} from '@software-factory/execution-telemetry-published-language'
import { StandInFactoryError } from './stand-in-factory-runs'

/**
 * What a run waits for, as the real factory writes it down.
 * @riviere-role main
 */
export interface StandInWait {
  readonly kind: RunWaitKind
  readonly replies: readonly RunReplyKind[]
  readonly version: string
  readonly conversations: readonly AgentConversation[]
}

/** @riviere-role main */
export type StandInReply =
  | { readonly kind: Exclude<RunReplyKind, 'answer'> }
  | { readonly kind: 'answer'; readonly answer: string; readonly conversation: number | null }

const WORDS_OF_DECISION: Readonly<Record<Exclude<RunReplyKind, 'answer'>, string>> = {
  approve: 'Approved.',
  continue: 'Carry on.',
  skip: 'Go on without it.',
}

function waitWith(wait: Omit<StandInWait, 'version'>): StandInWait {
  const version = createHash('sha256')
    .update(JSON.stringify(wait.conversations))
    .digest('hex')
    .slice(0, 8)
  return { ...wait, version }
}

function isWait(value: unknown): value is StandInWait {
  return (
    typeof value === 'object' &&
    value !== null &&
    'replies' in value &&
    Array.isArray(value.replies) &&
    'conversations' in value &&
    Array.isArray(value.conversations)
  )
}

/** @riviere-role main */
export function parseWait(suspendPayload: unknown): StandInWait {
  if (!isWait(suspendPayload)) {
    throw new StandInFactoryError('The run waits for something that the sandbox does not know.')
  }
  return suspendPayload
}

/** @riviere-role main */
export function waitForPlan(issueNumber: number): StandInWait {
  return waitWith({
    kind: 'plan',
    replies: ['approve', 'answer'],
    conversations: [
      {
        kind: 'approval',
        title: 'The plan is ready',
        raisedBy: 'planner',
        context: [
          'The command gets the new behaviour. Everything that it does today stays the same.',
          'The issue leaves open where the rule goes. I put it in the domain model, so the other commands can use it later.',
          `[Read the whole plan](https://github.com/NTCoding/living-architecture/issues/${String(issueNumber)})`,
        ].join('\n\n'),
        request: 'Can I implement this plan?',
        needs: 'Approve it, or tell me what to change.',
        messages: [],
        resolved: false,
      },
    ],
  })
}

/** @riviere-role main */
export function waitForFixes(): StandInWait {
  return waitWith({
    kind: 'responses',
    replies: ['approve', 'answer'],
    conversations: [
      {
        kind: 'approval',
        title: 'The review has 2 findings',
        raisedBy: 'implementer',
        context: [
          '1. **The name `hash` is vague.** I will call it `hashOfPackage`.',
          '2. **An empty package has no test.** I will add one.',
          '',
          '[Read the findings on the pull request](https://github.com/NTCoding/living-architecture/pulls)',
        ].join('\n'),
        request: 'Can I do this?',
        needs: 'Approve it, or tell me what to change.',
        messages: [],
        resolved: false,
      },
    ],
  })
}

/** Why the wait doesn't take the reply, or undefined when it does. */
function refusalOf(wait: StandInWait, reply: StandInReply): string | undefined {
  if (!wait.replies.includes(reply.kind)) {
    return wait.kind === 'question'
      ? 'The run waits for an answer to a question.'
      : 'The run waits for another decision.'
  }
  return reply.kind === 'answer' && positionFor(wait, reply) === -1
    ? `There is no open conversation ${String(reply.conversation)}.`
    : undefined
}

function positionFor(
  wait: StandInWait,
  reply: Extract<StandInReply, { readonly kind: 'answer' }>,
): number {
  const position =
    reply.conversation === null
      ? wait.conversations.findIndex((conversation) => !conversation.resolved)
      : reply.conversation - 1
  return wait.conversations[position]?.resolved === false ? position : -1
}

/** No model works in the sandbox, so a question gets the same words every time. */
function wordsBack(
  wait: StandInWait,
  answer: string,
): { readonly text: string; readonly resolved: boolean } {
  if (answer.trim().endsWith('?')) {
    return {
      text: "This is a test ticket, so no agent looks that up. Tell me what to do, and I'll carry on.",
      resolved: false,
    }
  }
  return wait.kind === 'question'
    ? { text: "Thanks. I'll do that.", resolved: true }
    : { text: `I changed it. This is new: ${answer}`, resolved: false }
}

function messageOf(
  from: ConversationMessage['from'],
  text: string,
  at: string,
): ConversationMessage {
  return { from, text, at }
}

/** @riviere-role main */
export function requireFit(wait: StandInWait, reply: StandInReply): void {
  const refusal = refusalOf(wait, reply)
  if (refusal !== undefined) {
    throw new StandInFactoryError(refusal)
  }
}

/**
 * The wait after the person replied and the agent reacted to that.
 * @riviere-role main
 */
export function afterReply(wait: StandInWait, reply: StandInReply, saidAt: Date): StandInWait {
  const at = saidAt.toISOString()
  const answeredAt = new Date().toISOString()
  if (reply.kind !== 'answer') {
    return waitWith({
      ...wait,
      conversations: wait.conversations.map((conversation) =>
        conversation.resolved
          ? conversation
          : {
              ...conversation,
              messages: [
                ...conversation.messages,
                messageOf('person', WORDS_OF_DECISION[reply.kind], at),
              ],
              resolved: true,
            },
      ),
    })
  }
  const addressed = positionFor(wait, reply)
  const back = wordsBack(wait, reply.answer)
  return waitWith({
    ...wait,
    conversations: wait.conversations.map((conversation, position) =>
      position === addressed
        ? {
            ...conversation,
            messages: [
              ...conversation.messages,
              messageOf('person', reply.answer, at),
              messageOf('agent', back.text, answeredAt),
            ],
            resolved: back.resolved,
          }
        : conversation,
    ),
  })
}

/** @riviere-role main */
export function isSettled(wait: {
  readonly conversations: readonly Pick<AgentConversation, 'resolved'>[]
}): boolean {
  return wait.conversations.every((conversation) => conversation.resolved)
}
