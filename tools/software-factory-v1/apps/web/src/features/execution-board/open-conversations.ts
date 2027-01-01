import type {
  AgentConversation,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'

/**
 * The conversations that need the person. The agent that works on a reply still has the others open,
 * but none of them takes a reply until it stops again.
 * @riviere-role ui-state-hook
 */
export function openConversationsOf(run: ExecutionRunSummary): readonly AgentConversation[] {
  return run.conversations.filter(
    (conversation) => !conversation.resolved && conversation.number !== undefined,
  )
}

/**
 * How many things on the ticket need the person, or undefined when nothing does.
 * @riviere-role ui-state-hook
 */
export function attentionOf(run: ExecutionRunSummary): number | undefined {
  const stopped = run.status === 'suspended' || run.status === 'failed'
  return stopped && run.issueClosed !== true
    ? Math.max(1, openConversationsOf(run).length)
    : undefined
}
