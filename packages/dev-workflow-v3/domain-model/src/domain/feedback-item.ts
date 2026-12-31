import { z } from 'zod'
import type { PullRequestComment } from './pull-request-comment'

const PLACE_SCHEMA = z.object({
  threadId: z.string().min(1).nullable(),
  file: z.string().nullable(),
  line: z.number().int().positive().nullable(),
})

type FeedbackPlace = z.infer<typeof PLACE_SCHEMA>

/**
 * One piece of feedback on a pull request that somebody still has to deal with.
 *
 * @riviere-role value-object
 */
export class FeedbackItem {
  declare private readonly brand: 'FeedbackItem'

  private constructor(
    private readonly asked: PullRequestComment,
    private readonly place: FeedbackPlace,
    private readonly words: string,
  ) {}

  /** Feedback with every word that was said about it. */
  static from(asked: PullRequestComment, place: FeedbackPlace, words: string): FeedbackItem {
    return new FeedbackItem(asked, PLACE_SCHEMA.parse(place), words)
  }

  isFromOutsider(): boolean {
    return this.asked.writer() === 'outsider'
  }

  toJSON(): {
    readonly commentId: number
    readonly threadId: string | null
    readonly inThread: boolean
    readonly url: string
    readonly raisedBy: string
    readonly source: 'agent' | 'coderabbit' | 'person' | 'bot' | 'outsider'
    readonly file: string | null
    readonly line: number | null
    readonly headline: string
    readonly summary: string
  } {
    return {
      ...this.place,
      commentId: this.asked.id(),
      inThread: this.place.threadId !== null,
      url: this.asked.url(),
      raisedBy: this.asked.raisedBy(),
      source: this.asked.writer(),
      headline: this.asked.headline(),
      summary: this.words,
    }
  }
}
