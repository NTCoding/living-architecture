import { z } from 'zod'
import {
  CONVERSATION_KINDS,
  CONVERSATION_SPEAKERS,
  RUN_REPLY_KINDS,
  RUN_WAIT_KINDS,
  type AgentConversation,
  type RunWait,
} from '@software-factory/execution-telemetry-published-language'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import type {
  MastraResumedStep,
  MastraWorkflowRunRecord,
  MastraWorkflowRunState,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'

const conversationsSchema = z.array(
  z.object({
    kind: z.enum(CONVERSATION_KINDS),
    title: z.string().min(1),
    raisedBy: z.string().min(1),
    context: z.string().min(1),
    request: z.string().min(1),
    needs: z.string().min(1),
    messages: z.array(
      z.object({
        from: z.enum(CONVERSATION_SPEAKERS),
        text: z.string().min(1),
        at: z.string().min(1),
      }),
    ),
    resolved: z.boolean(),
  }),
)

const waitSchema = z.object({
  kind: z.enum(RUN_WAIT_KINDS),
  replies: z.array(z.enum(RUN_REPLY_KINDS)).min(1),
  version: z.string().min(1).optional(),
  conversations: conversationsSchema.nonempty(),
})

const answerSchema = z.object({
  kind: z.literal('answer'),
  answer: z.string().min(1),
  conversation: z.number().int().positive().nullable(),
})

/**
 * What Mastra recorded about the conversations between the agents and the person.
 * @riviere-role data-access-storage
 */
export class AgentConversationRecordings {
  constructor(private readonly client: MastraSqliteClient) {}

  /** A run of an older factory waits in a way that no command can continue, so it has no wait. */
  waitOf(state: MastraWorkflowRunState, runId: string, number: number): RunWait | undefined {
    const wait = waitSchema.safeParse(state.suspendPayload).data
    return wait === undefined
      ? undefined
      : { kind: wait.kind, replies: wait.replies, version: wait.version, number, runId }
  }

  /** What was resolved in the run or in its newest review, which starts with that of the run. */
  settledIn(
    run: MastraWorkflowRunRecord,
    newestReview: MastraWorkflowRunRecord | undefined,
  ): readonly AgentConversation[] {
    const inRun = this.newestConversationsOf(run)
    const inReview = newestReview === undefined ? [] : this.newestConversationsOf(newestReview)
    return inReview.length > inRun.length ? inReview : inRun
  }

  /**
   * What the run talks about now. Only a run that waits can take a reply. A review settles
   * a conversation before the run that started the review knows about it.
   */
  openIn(
    state: MastraWorkflowRunState,
    settled: readonly AgentConversation[],
  ): readonly AgentConversation[] {
    const { resumed } = state
    if (resumed !== null) {
      return conversationsWithReply(resumed).filter(
        (conversation) =>
          !settled.some((each) => isSettledSince(resumed.resumedAt, each, conversation)),
      )
    }
    const wait = waitSchema.safeParse(state.suspendPayload).data
    return (wait?.conversations ?? []).map((conversation, position) =>
      conversation.resolved ? conversation : { ...conversation, number: position + 1 },
    )
  }

  private newestConversationsOf(run: MastraWorkflowRunRecord): readonly AgentConversation[] {
    const recorded = this.client.readNewestOutputField(run, 'conversations')
    return conversationsSchema.safeParse(recorded).data ?? []
  }
}

function isSettledSince(
  resumedAt: number,
  settled: AgentConversation,
  { title, context }: AgentConversation,
): boolean {
  return (
    settled.title === title &&
    settled.context === context &&
    settled.messages.some((message) => Date.parse(message.at) >= resumedAt)
  )
}

/** The step writes the reply down when it is done with it, so until then the reply comes first. */
function conversationsWithReply(step: MastraResumedStep): readonly AgentConversation[] {
  const conversations = waitSchema.safeParse(step.suspendPayload).data?.conversations ?? []
  const answer = answerSchema.safeParse(step.resumePayload).data
  if (answer === undefined) {
    return conversations.map((conversation) => ({ ...conversation, resolved: true }))
  }
  const firstOpen = conversations.findIndex((conversation) => !conversation.resolved)
  const addressed = answer.conversation === null ? firstOpen : answer.conversation - 1
  const message = {
    from: 'person',
    text: answer.answer,
    at: new Date(step.resumedAt).toISOString(),
  } as const
  return conversations.map((conversation, position) =>
    position === addressed
      ? { ...conversation, messages: [...conversation.messages, message] }
      : conversation,
  )
}
