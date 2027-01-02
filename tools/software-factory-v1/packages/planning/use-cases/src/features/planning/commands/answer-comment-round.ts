import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface AnswerCommentRoundInput {
  readonly epicSlug: string
  readonly replies: readonly {
    readonly threadId: string
    readonly body: string
    /** What the agent changed in the document the comment is on. */
    readonly edits?: readonly { readonly passage: string; readonly replacement: string }[]
  }[]
  /** The comments the agent writes itself, on a document that the person changed. */
  readonly comments?: readonly {
    readonly docType: PlanningDocumentType
    readonly anchor: TextPassageAnchor
    readonly body: string
  }[]
  readonly servedRequests: readonly AgentRequestSnapshot[]
  readonly nowIso: string
}

/** @riviere-role command-use-case-result */
export interface AnswerCommentRoundResult {
  readonly threads: readonly CommentThreadSnapshot[]
}

/**
 * The agent's replies to the comments of one epic, saved together with the changes it made for them,
 * its own comments and the requests they answer.
 * @riviere-role command-use-case
 */
export class AnswerCommentRound {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: AnswerCommentRoundInput): Promise<AnswerCommentRoundResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const { nowIso } = input
    const threads = input.replies.map(({ threadId, body, edits = [] }) => {
      edits.forEach((edit) => epic.changeCommentedPassage({ ...edit, threadId, nowIso }))
      return epic.replyToCommentThread({ threadId, body, author: 'agent', nowIso })
    })
    const { comments = [] } = input
    const commented = comments.map((comment) =>
      epic.addCommentThread({ ...comment, author: 'agent', nowIso }),
    )
    input.servedRequests.forEach((request) => epic.completeAgentRequest(request))
    await this.epics.save(epic)
    return { threads: [...threads, ...commented] }
  }
}
