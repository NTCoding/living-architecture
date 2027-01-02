import { z } from 'zod'
import { FeedbackItem } from './feedback-item'
import { PullRequestComment } from './pull-request-comment'

const THREAD_SCHEMA = z.object({
  id: z.string().min(1),
  isResolved: z.boolean(),
  isOutdated: z.boolean(),
  path: z.string().nullable(),
  line: z.number().int().positive().nullable(),
  comments: z.array(z.unknown()).nonempty(),
})

type ThreadFacts = Omit<z.infer<typeof THREAD_SCHEMA>, 'comments'>

/**
 * A review thread on a pull request with everything that was said in it.
 *
 * @riviere-role value-object
 */
export class ReviewThread {
  declare private readonly brand: 'ReviewThread'

  private constructor(
    private readonly facts: ThreadFacts,
    private readonly root: PullRequestComment,
    private readonly replies: readonly PullRequestComment[],
  ) {}

  static parse(value: unknown): ReviewThread {
    const { comments, ...facts } = THREAD_SCHEMA.parse(value)
    const [root, ...replies] = comments
    return new ReviewThread(
      facts,
      PullRequestComment.parse(root),
      replies.map((reply) => PullRequestComment.parse(reply)),
    )
  }

  id(): string {
    return this.facts.id
  }

  rootComment(): PullRequestComment {
    return this.root
  }

  isOpen(): boolean {
    return !this.facts.isResolved
  }

  place(): string {
    if (this.facts.path === null) return 'the pull request'
    return this.facts.line === null
      ? this.facts.path
      : `${this.facts.path}:${String(this.facts.line)}`
  }

  file(): string | null {
    return this.facts.path
  }

  line(): number | null {
    return this.facts.line
  }

  /** Everyone who wrote in the thread, in the order they joined it. */
  authors(): readonly string[] {
    return [...new Set([this.root, ...this.replies].map((comment) => comment.author()))]
  }

  hasReplyOfFactory(text: string): boolean {
    return this.replies.some((reply) => reply.isFromFactoryWith(text))
  }

  latestComment(): PullRequestComment {
    return this.replies.at(-1) ?? this.root
  }

  /** The thread as the people who may direct the factory wrote it, or null when none of them did. */
  withoutOutsiders(): ReviewThread | null {
    if (this.root.writer() === 'outsider') return null
    return new ReviewThread(
      this.facts,
      this.root,
      this.replies.filter((reply) => reply.writer() !== 'outsider'),
    )
  }

  /**
   * An answered thread waits for the person who raised it. A fix that was agreed but never
   * finished still needs its work.
   */
  needsWork(): boolean {
    if (this.facts.isResolved || this.facts.isOutdated) return false
    const last = this.replies.at(-1)
    if (last?.writer() !== 'agent') return true
    switch (last.marker().kind()) {
      case 'finding':
      case 'agreed':
      case 'none':
        return true
      case 'rejected':
      case 'done':
      case 'answer':
        return false
    }
  }

  /** What was settled with a person in this thread, or null when nothing was. */
  decision(): string | null {
    const decided = this.replies.findLast(
      (reply) => reply.writer() === 'agent' && isDecision(reply.marker().kind()),
    )
    return decided === undefined
      ? null
      : `${this.place()} [${this.root.raisedBy()}] ${this.root.headline()}\n  ${decided.body()}`
  }

  item(): FeedbackItem {
    const { id: threadId, path: file, line } = this.facts
    return FeedbackItem.from(
      this.root,
      { threadId, file, line },
      { words: this.conversation(), agreed: this.agreement() },
    )
  }

  /** The approved response that nobody has carried out or questioned since. */
  private agreement(): string | null {
    const last = this.replies.at(-1)
    if (last?.writer() !== 'agent' || last.marker().kind() !== 'agreed') return null
    return last.marker().textAfter(last.body())
  }

  private conversation(): string {
    const text = this.root.marker().textAfter(this.root.body())
    return [text, ...this.replies.map((reply) => `${reply.author()}: ${reply.body()}`)].join('\n\n')
  }
}

function isDecision(kind: string): boolean {
  return kind === 'agreed' || kind === 'rejected'
}
