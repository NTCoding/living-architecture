import { PullRequestFeedback } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role command-use-case-result-value */
export interface CollectedFeedbackItem {
  readonly reviewer: string
  readonly source: 'agent' | 'coderabbit' | 'person' | 'bot' | 'outsider'
  readonly file: string | null
  readonly line: number | null
  readonly rule: string | null
  readonly headline: string
  readonly summary: string
  readonly commentId: number
  readonly threadId: string | null
  readonly url: string
  /** False when the item is in the conversation, where nobody can reply in a thread. */
  readonly inThread: boolean
  /** The response that a person approved earlier and that still needs its change. */
  readonly agreed: string | null
}

/** @riviere-role command-use-case-input */
export interface CollectFeedbackInput {
  readonly pullRequestNumber: number
  /** The findings that the run already has. */
  readonly known: readonly CollectedFeedbackItem[]
  /** Anyone can comment on a public pull request, so a person has to check what a stranger asks. */
  readonly includeOutsiders: boolean
}

/** @riviere-role command-use-case-result */
export interface CollectFeedbackResult {
  readonly items: readonly CollectedFeedbackItem[]
  readonly openThreads: readonly string[]
  readonly changesRequestedBy: readonly string[]
  readonly decisions: readonly string[]
}

/**
 * Finds everything on a pull request that nobody has dealt with yet.
 *
 * @riviere-role command-use-case
 */
export class CollectFeedback {
  constructor(private readonly readConversation: (pullRequestNumber: number) => Promise<unknown>) {}

  async execute(input: CollectFeedbackInput): Promise<CollectFeedbackResult> {
    const feedback = PullRequestFeedback.parse(await this.readConversation(input.pullRequestNumber))
    const known = new Set(input.known.map((item) => item.commentId))
    return {
      items: [
        ...input.known.map((item) => ({
          ...item,
          threadId: feedback.threadStartedBy(item.commentId)?.id() ?? null,
        })),
        ...feedback
          .items({ outsiders: input.includeOutsiders })
          .filter((item) => !known.has(item.toJSON().commentId))
          .map((item) => {
            const { raisedBy, ...feedback } = item.toJSON()
            return { ...feedback, reviewer: raisedBy, rule: null }
          }),
      ],
      openThreads: feedback.openThreads().map((thread) => {
        const root = thread.rootComment()
        return `${thread.place()} [${root.raisedBy()}] ${root.headline()} ${root.url()}`
      }),
      changesRequestedBy: feedback.changesRequestedBy(),
      decisions: feedback.decisions(),
    }
  }
}
