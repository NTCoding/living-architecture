import { z } from 'zod'
import { CommentMarker } from './comment-marker'

const RESPONSE_SCHEMA = z.object({
  commentId: z.number().int().positive(),
  raisedBy: z.string().min(1),
  place: z.string().min(1),
  summary: z.string().min(1),
  action: z.enum(['fix', 'reject', 'discuss']),
  response: z.string().trim().min(1),
  scopeChange: z.string().trim().min(1).nullable(),
})

type ProposedResponse = Readonly<z.infer<typeof RESPONSE_SCHEMA>>

type ResponseAction = ProposedResponse['action']

/**
 * What the factory wants to do about one piece of feedback.
 *
 * @riviere-role value-object
 */
export class FeedbackResponse {
  declare private readonly brand: 'FeedbackResponse'

  private constructor(private readonly proposed: ProposedResponse) {}

  static parse(value: unknown): FeedbackResponse {
    return new FeedbackResponse(RESPONSE_SCHEMA.parse(value))
  }

  commentId(): number {
    return this.proposed.commentId
  }

  action(): ResponseAction {
    return this.proposed.action
  }

  scopeChange(): string | null {
    return this.proposed.scopeChange
  }

  /** The agreed text for the implementer and for the decision history. */
  agreement(): string {
    return `${this.heading()}\n  ${this.proposed.action}: ${this.proposed.response}`
  }

  /** The reply that records what the person approved, before any code changes. */
  approvedReply(cycleNumber: number): string {
    const marker = CommentMarker.fromResponse(
      cycleNumber,
      this.proposed.action === 'reject' ? 'rejected' : 'agreed',
    )
    return marker.before(this.proposed.response)
  }

  heading(): string {
    return `${this.proposed.place} [${this.proposed.raisedBy}] ${this.proposed.summary}`
  }

  toJSON(): ProposedResponse {
    return this.proposed
  }
}

/** @riviere-role value-object */
export class FeedbackResponses {
  declare private readonly brand: 'FeedbackResponses'

  private constructor(private readonly responses: readonly FeedbackResponse[]) {}

  static parse(value: readonly unknown[]): FeedbackResponses {
    return new FeedbackResponses(value.map((response) => FeedbackResponse.parse(response)))
  }

  /**
   * What the agent proposes. It can't reject the direction of a person on its own, so such a
   * response needs a decision until the person has said something about the responses.
   */
  static fromProposals(
    proposals: readonly {
      readonly action: ResponseAction
      readonly fromPerson: boolean
    }[],
    personHasSpoken: boolean,
  ): FeedbackResponses {
    return FeedbackResponses.parse(
      proposals.map(({ fromPerson, ...proposal }) =>
        fromPerson && proposal.action === 'reject' && !personHasSpoken
          ? { ...proposal, action: 'discuss' }
          : proposal,
      ),
    )
  }

  all(): readonly FeedbackResponse[] {
    return this.responses
  }

  responseTo(commentId: number): FeedbackResponse | null {
    return this.responses.find((response) => response.commentId() === commentId) ?? null
  }

  fixes(): readonly FeedbackResponse[] {
    return this.withAction('fix')
  }

  rejections(): readonly FeedbackResponse[] {
    return this.withAction('reject')
  }

  /** Nobody can approve these before the person decides about them. */
  undecided(): readonly FeedbackResponse[] {
    return this.withAction('discuss')
  }

  scopeChanges(): readonly string[] {
    return this.responses.flatMap((response) => response.scopeChange() ?? [])
  }

  /** The number that the person knows a response by. */
  numberOf(response: FeedbackResponse): number {
    return this.responses.indexOf(response) + 1
  }

  /** The responses in Markdown. Their numbers are part of the headings, so nothing renumbers them. */
  text(): string {
    return [
      ['Fixes', 'Response', this.fixes()] as const,
      ['Rejections', 'Reason', this.rejections()] as const,
      ['Needs your decision', 'Question', this.undecided()] as const,
    ]
      .filter(([, , responses]) => responses.length > 0)
      .flatMap(([title, label, responses]) => [
        `### ${title}`,
        ...responses.map((response) => this.entry(response, label)),
      ])
      .join('\n\n')
  }

  toJSON(): readonly ProposedResponse[] {
    return this.responses.map((response) => response.toJSON())
  }

  private entry(response: FeedbackResponse, label: string): string {
    const { response: text, scopeChange } = response.toJSON()
    return [
      `#### ${String(this.numberOf(response))}. ${response.heading()}`,
      `${label}: ${text}`,
      ...(scopeChange === null ? [] : [`Scope change: ${scopeChange}`]),
    ].join('\n\n')
  }

  private withAction(action: ResponseAction): readonly FeedbackResponse[] {
    return this.responses.filter((response) => response.action() === action)
  }
}
