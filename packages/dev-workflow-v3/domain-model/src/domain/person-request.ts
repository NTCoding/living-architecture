import { z } from 'zod'
import { AgentConversation } from './agent-conversation'
import { FeedbackResponses } from './feedback-responses'
import type { PersonReply } from './person-reply'

const TEXT_SCHEMA = z.string().trim().min(1)

const CONVERSATIONS_SCHEMA = z.array(z.unknown()).min(1)

/** What an agent that asks or stops worked on, because its next prompt needs it again. */
const UNFINISHED_WORK = {
  plan: TEXT_SCHEMA.nullable().default(null),
  responses: z.array(z.unknown()).default([]),
}

const FAILED_CHECKS_SCHEMA = z.array(z.object({ name: z.string(), url: z.string() }))

const PERSON_REQUEST_SCHEMA = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('question'),
    conversations: CONVERSATIONS_SCHEMA,
    ...UNFINISHED_WORK,
  }),
  z.object({
    kind: z.literal('stopped'),
    conversations: CONVERSATIONS_SCHEMA,
    /** Whether the run can go on without what it stopped for. */
    canSkip: z.boolean().default(false),
    /** The checks on GitHub that failed when the run stopped. */
    failedChecks: FAILED_CHECKS_SCHEMA.default([]),
    ...UNFINISHED_WORK,
  }),
  z.object({
    kind: z.literal('plan'),
    conversations: CONVERSATIONS_SCHEMA,
    plan: TEXT_SCHEMA,
    scopeChanges: z.array(TEXT_SCHEMA),
  }),
  z.object({
    kind: z.literal('responses'),
    conversations: CONVERSATIONS_SCHEMA,
    responses: z.array(z.unknown()).min(1),
  }),
])

type WrittenRequest = z.infer<typeof PERSON_REQUEST_SCHEMA>

type FailedChecks = readonly { readonly name: string; readonly url: string }[]

type Stop = {
  readonly raisedBy: string
  readonly title: string
  readonly context: string
  readonly request: string
  readonly needs: string
  readonly canSkip?: boolean
  readonly failedChecks?: FailedChecks
}

/** The FNV-1a hash of 32 bits. It only has to tell one request from the next one. */
const HASH_START = 0x811c9dc5
const HASH_PRIME = 0x01000193

/** @riviere-role domain-error */
export class InvalidPersonRequest extends Error {
  constructor(value: unknown) {
    super(`The run waits for something the factory doesn't know: ${String(JSON.stringify(value))}.`)
    this.name = 'InvalidPersonRequest'
  }
}

/** @riviere-role domain-error */
export class ReplyDoesNotFit extends Error {
  constructor(refusal: string) {
    super(refusal)
    this.name = 'ReplyDoesNotFit'
  }
}

/**
 * What a run needs from a person before it can carry on, as one or more conversations.
 *
 * @riviere-role value-object
 */
export class PersonRequest {
  declare private readonly brand: 'PersonRequest'

  private constructor(
    private readonly written: WrittenRequest,
    private readonly raised: readonly AgentConversation[],
  ) {}

  static parse(value: unknown): PersonRequest {
    const request = PersonRequest.parseIfKnown(value)
    if (request === null) throw new InvalidPersonRequest(value)
    return request
  }

  /** The request, or null when an older version of the factory wrote something else. */
  static parseIfKnown(value: unknown): PersonRequest | null {
    const request = PERSON_REQUEST_SCHEMA.safeParse(value)
    if (!request.success) return null
    const raised = request.data.conversations.flatMap(
      (each) => AgentConversation.parseIfKnown(each) ?? [],
    )
    if (raised.length < request.data.conversations.length) return null
    const conversations = raised.map((each) => each.toJSON())
    return new PersonRequest({ ...request.data, conversations }, raised)
  }

  static fromQuestions(conversations: readonly AgentConversation[]): PersonRequest {
    return PersonRequest.parse({
      kind: 'question',
      conversations: conversations.map((each) => each.toJSON()),
    })
  }

  static fromStop({ canSkip = false, failedChecks = [], ...problem }: Stop): PersonRequest {
    return PersonRequest.parse({
      kind: 'stopped',
      conversations: [{ kind: 'problem', ...problem }],
      canSkip,
      failedChecks,
    })
  }

  static fromPlan(drafted: {
    readonly plan: string
    /** What the person has to know to approve it, in a few lines. */
    readonly summary: string
    /** Where the person can read the whole plan. */
    readonly url: string
    readonly scopeChanges: readonly string[]
    /** Whether the person already saw another version of the plan. */
    readonly isChanged: boolean
  }): PersonRequest {
    const { plan, summary, url, scopeChanges, isChanged } = drafted
    return PersonRequest.parse({
      kind: 'plan',
      plan,
      scopeChanges,
      conversations: [
        {
          kind: 'approval',
          raisedBy: 'planner',
          title: isChanged ? 'The changed plan is ready' : 'The plan is ready',
          context: [
            summary,
            ...(scopeChanges.length === 0
              ? []
              : [
                  '### Differs from the issue',
                  scopeChanges.map((change) => `- ${change}`).join('\n'),
                ]),
            `[Read the whole plan](${url})`,
          ].join('\n\n'),
          request: 'Can I implement this plan?',
          needs: 'Approve it, or tell me what to change.',
        },
      ],
    })
  }

  static fromResponses(proposed: {
    readonly responses: readonly unknown[]
    /** Where the person can read everything that the reviewers wrote. */
    readonly pullRequestUrl: string
    /** Whether only the checks on GitHub found something. */
    readonly areAboutChecks: boolean
  }): PersonRequest {
    const responses = FeedbackResponses.parse(proposed.responses)
    const undecided = undecidedIn(responses)
    return PersonRequest.parse({
      kind: 'responses',
      responses: responses.toJSON(),
      conversations: [
        {
          kind: 'approval',
          raisedBy: 'implementer',
          title: proposed.areAboutChecks
            ? 'Checks on GitHub failed'
            : titleOfReview(responses.all().length),
          context: [
            responses.text(),
            `[Read the findings on the pull request](${proposed.pullRequestUrl})`,
          ].join('\n\n'),
          ...(undecided === null
            ? {
                request:
                  responses.fixes().length === 0
                    ? 'Can I leave the code as it is?'
                    : 'Can I do this?',
                needs: 'Approve it, or tell me what to change.',
              }
            : {
                request: `What should I do about ${undecided}?`,
                needs: 'Tell me, and I show you the changed list to approve.',
              }),
        },
      ],
    })
  }

  kind(): 'question' | 'stopped' | 'plan' | 'responses' {
    return this.written.kind
  }

  conversations(): readonly AgentConversation[] {
    return this.raised
  }

  replies(): readonly ('approve' | 'answer' | 'continue' | 'skip')[] {
    switch (this.written.kind) {
      case 'question':
        return ['answer']
      case 'stopped':
        return this.written.canSkip ? ['continue', 'skip', 'answer'] : ['continue', 'answer']
      case 'plan':
        return ['approve', 'answer']
      case 'responses':
        return undecidedIn(this.responses()) === null ? ['approve', 'answer'] : ['answer']
    }
  }

  /** Why the reply doesn't fit this request, or null when it does. */
  refusalOf(reply: PersonReply): string | null {
    if (this.replies().includes(reply.kind())) {
      return reply.kind() === 'answer' && this.addressedBy(reply) === undefined
        ? `There is no open conversation ${String(reply.conversation())}.`
        : null
    }
    switch (this.written.kind) {
      case 'question':
        return 'The run waits for an answer to a question.'
      case 'stopped':
        return "The run stopped for something that it can't go on without."
      case 'plan':
        return 'The run waits for a decision on the plan.'
      case 'responses': {
        const undecided = undecidedIn(this.responses())
        return undecided === null
          ? 'The run waits for a decision on the responses.'
          : `The responses can't be approved before you decide about ${undecided}.`
      }
    }
  }

  requireFit(reply: PersonReply): void {
    const refusal = this.refusalOf(reply)
    if (refusal !== null) throw new ReplyDoesNotFit(refusal)
  }

  /** The conversation that the reply goes to, or undefined when no open one fits. */
  addressedBy(reply: PersonReply): AgentConversation | undefined {
    const number = reply.conversation()
    const addressed =
      number === null ? this.raised.find((each) => !each.isResolved()) : this.raised[number - 1]
    return addressed?.isResolved() === false ? addressed : undefined
  }

  /** The request after the person decided without words, such as with an approval. */
  decidedBy(reply: PersonReply, at: string): PersonRequest {
    return this.replacing((each) =>
      each.isResolved() ? each : each.with({ from: 'person', text: reply.message(), at }).resolve(),
    )
  }

  /** The request after an agent answered the words of the person. */
  answeredWith(
    reply: PersonReply,
    answer: { readonly text: string; readonly isDecided: boolean },
    times: { readonly saidAt: string; readonly answeredAt: string },
  ): PersonRequest {
    const addressed = this.addressedBy(reply)
    return this.replacing((each) => {
      if (each !== addressed) return each
      const talked = each
        .with({ from: 'person', text: reply.message(), at: times.saidAt })
        .with({ from: 'agent', text: answer.text, at: times.answeredAt })
      return answer.isDecided ? talked.resolve() : talked
    })
  }

  /** Whether the words of a person can settle this, or only one of the decisions. */
  isDecidedByWords(): boolean {
    return this.written.kind !== 'stopped' || !this.written.canSkip
  }

  isSettled(): boolean {
    return this.raised.every((each) => each.isResolved())
  }

  /** What the person and the agents said to settle this, oldest first. */
  words(): readonly string[] {
    return this.raised
      .filter((each) => each.isResolved() && each.wasDiscussed())
      .map((each) => each.outcome())
  }

  /** This request with what was settled before it and the work that the agent still needs. */
  after(
    settled: PersonRequest | null,
    unfinished: {
      readonly plan?: string | null
      readonly responses?: readonly unknown[]
    },
  ): PersonRequest {
    const isUnfinished = this.written.kind === 'question' || this.written.kind === 'stopped'
    return PersonRequest.parse({
      ...this.written,
      ...(isUnfinished ? unfinished : {}),
      conversations: [...(settled?.raised ?? []), ...this.raised].map((each) => each.toJSON()),
    })
  }

  /** The newest responses, or no responses when nobody planned them yet. */
  responses(): FeedbackResponses {
    return FeedbackResponses.parse(this.written.kind === 'plan' ? [] : this.written.responses)
  }

  /** The scope changes that an approval of this request includes. */
  scopeChanges(): readonly string[] {
    switch (this.written.kind) {
      case 'plan':
        return this.written.scopeChanges
      case 'responses':
        return this.responses().scopeChanges()
      case 'question':
      case 'stopped':
        return []
    }
  }

  /** The open conversations as Markdown, with their numbers when there are several. */
  text(): string {
    const open = this.raised.flatMap((each, index) =>
      each.isResolved() ? [] : [{ each, number: index + 1 }],
    )
    return open.map(({ each, number }) => each.text(open.length === 1 ? null : number)).join('\n\n')
  }

  /** The checks on GitHub that failed when the run stopped. */
  failedChecks(): FailedChecks {
    return this.written.kind === 'stopped' ? this.written.failedChecks : []
  }

  /** The newest plan on its own, or null when nobody wrote one yet. */
  plan(): string | null {
    return this.written.kind === 'responses' ? null : this.written.plan
  }

  /** Differs for every request with other contents, so a reply can name the one that it is for. */
  version(): string {
    return new TextEncoder()
      .encode(JSON.stringify(this.written))
      .reduce((hash, byte) => Math.imul(hash ^ byte, HASH_PRIME) >>> 0, HASH_START)
      .toString(16)
      .padStart(8, '0')
  }

  /** What later agents have to respect once the person approves the plan, oldest first. */
  settledByApproval(): readonly string[] {
    if (this.written.kind !== 'plan') return []
    return [
      ...this.words().map((words) => `This was said about the plan:\n${words}`),
      `A person approved this plan:\n${this.written.plan}`,
    ]
  }

  /** The text, the replies and the version are for a reader that can't use this class. */
  toJSON(): Readonly<Record<string, unknown>> & { readonly text: string } {
    return {
      ...this.written,
      text: this.text(),
      replies: this.replies(),
      version: this.version(),
    }
  }

  private replacing(change: (each: AgentConversation) => AgentConversation): PersonRequest {
    return PersonRequest.parse({
      ...this.written,
      conversations: this.raised.map((each) => change(each).toJSON()),
    })
  }
}

function titleOfReview(findings: number): string {
  return findings === 1 ? 'The review has 1 finding' : `The review has ${String(findings)} findings`
}

/** The numbers of the responses that the person has to decide about, or null without any. */
function undecidedIn(responses: FeedbackResponses): string | null {
  const numbers = responses.undecided().map((response) => String(responses.numberOf(response)))
  return numbers.length === 0 ? null : new Intl.ListFormat('en-GB').format(numbers)
}
