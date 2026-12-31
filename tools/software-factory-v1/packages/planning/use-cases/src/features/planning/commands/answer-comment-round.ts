import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface AnswerCommentRoundInput {
  readonly epicSlug: string
  readonly replies: readonly { readonly threadId: string; readonly body: string }[]
  readonly servedRequests: readonly AgentRequestSnapshot[]
  readonly nowIso: string
}

/** @riviere-role command-use-case-result */
export interface AnswerCommentRoundResult {
  readonly threads: readonly CommentThreadSnapshot[]
}

/**
 * The agent's replies to the comments of one epic, saved together with the requests they answer.
 * @riviere-role command-use-case
 */
export class AnswerCommentRound {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: AnswerCommentRoundInput): Promise<AnswerCommentRoundResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const threads = input.replies.map((reply) =>
      epic.replyToCommentThread({ ...reply, author: 'agent', nowIso: input.nowIso }),
    )
    input.servedRequests.forEach((request) => epic.completeAgentRequest(request))
    await this.epics.save(epic)
    return { threads }
  }
}
