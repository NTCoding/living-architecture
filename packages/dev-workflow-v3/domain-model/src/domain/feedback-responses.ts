import { z } from 'zod'
import { CommentMarker } from './comment-marker'

const RESPONSE_SCHEMA = z.object({
  commentId: z.number().int().positive(),
  raisedBy: z.string().min(1),
  place: z.string().min(1),
  summary: z.string().min(1),
  /** What is wrong, in the plain words of the agent that read the feedback. */
  problem: z.string().trim().min(1),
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

  /** One item of a list in Markdown, for the person who decides about it. */
  inShort(): string {
    const { problem, response, scopeChange } = this.proposed
    const beyondTheIssue = scopeChange === null ? '' : ` This goes beyond the issue: ${scopeChange}`
    return `**${problem}** ${response}${beyondTheIssue}`.replaceAll('\n', '\n   ')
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
    return this.asShown().indexOf(response) + 1
  }

  /** One line for every response in Markdown. What the person has to decide comes first. */
  text(): string {
    const groups = [
      { title: 'Needs your decision', responses: this.undecided() },
      { title: 'I will fix', responses: this.fixes() },
      { title: "I won't change", responses: this.rejections() },
    ]
    const hasOnlyFixes = this.fixes().length === this.responses.length
    return groups
      .filter(({ responses }) => responses.length > 0)
      .flatMap(({ title, responses }) => [
        ...(hasOnlyFixes ? [] : [`### ${title}`]),
        responses.map((each) => `${String(this.numberOf(each))}. ${each.inShort()}`).join('\n'),
      ])
      .join('\n\n')
  }

  /** The responses with the numbers of the person and the comments that they belong to. */
  agreements(): string {
    return this.asShown()
      .map(
        (each) =>
          `${String(this.numberOf(each))}. comment ${String(each.commentId())} ${each.agreement()}`,
      )
      .join('\n')
  }

  toJSON(): readonly ProposedResponse[] {
    return this.responses.map((response) => response.toJSON())
  }

  private asShown(): readonly FeedbackResponse[] {
    return [...this.undecided(), ...this.fixes(), ...this.rejections()]
  }

  private withAction(action: ResponseAction): readonly FeedbackResponse[] {
    return this.responses.filter((response) => response.action() === action)
  }
}
