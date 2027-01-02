import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
} from '@software-factory/planning-published-language'

/**
 * @riviere-role ui-state-hook
 * A proposal the agent leaves on a passage is answered by the reply to the comment that carries it,
 * so replying to a thread the agent opened retires the proposal that thread belongs to and no other.
 * A change the agent already made is not answered this way: the draft shows it, and reading the
 * draft is enough.
 */
export function resolveAnsweredProposals(input: {
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly threadId: string
}): readonly AgentEditNoticeSnapshot[] {
  const thread = input.threads.find((candidate) => candidate.id === input.threadId)
  if (thread === undefined) {
    return []
  }
  if (thread.messages[0]?.author !== 'agent') {
    return []
  }
  return input.agentEdits.filter(
    (notice) => notice.kind === 'proposed' && notice.threadId === thread.id && !notice.acknowledged,
  )
}
