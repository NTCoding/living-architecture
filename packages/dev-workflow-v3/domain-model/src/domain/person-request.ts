import { z } from 'zod'
import { FeedbackResponses } from './feedback-responses'
import type { PersonReply } from './person-reply'

const TEXT_SCHEMA = z.string().trim().min(1)

const PERSON_REQUEST_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('question'), question: TEXT_SCHEMA }),
  z.object({ kind: z.literal('stopped'), reason: TEXT_SCHEMA }),
  z.object({
    kind: z.literal('plan'),
    plan: TEXT_SCHEMA,
    question: TEXT_SCHEMA.nullable(),
    scopeChanges: z.array(TEXT_SCHEMA),
    earlierWords: z.array(TEXT_SCHEMA),
  }),
  z.object({
    kind: z.literal('responses'),
    responses: z.array(z.unknown()).min(1),
    earlierWords: z.array(TEXT_SCHEMA),
  }),
])

type WrittenRequest = z.infer<typeof PERSON_REQUEST_SCHEMA>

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
 * What a run needs from a person before it can carry on.
 *
 * @riviere-role value-object
 */
export class PersonRequest {
  declare private readonly brand: 'PersonRequest'

  private constructor(private readonly written: WrittenRequest) {}

  static parse(value: unknown): PersonRequest {
    const request = PersonRequest.parseIfKnown(value)
    if (request === null) throw new InvalidPersonRequest(value)
    return request
  }

  /** The request, or null when an older version of the factory wrote something else. */
  static parseIfKnown(value: unknown): PersonRequest | null {
    const request = PERSON_REQUEST_SCHEMA.safeParse(value)
    return request.success ? new PersonRequest(request.data) : null
  }

  kind(): 'question' | 'stopped' | 'plan' | 'responses' {
    return this.written.kind
  }

  replies(): readonly ('approve' | 'change' | 'answer' | 'continue')[] {
    switch (this.written.kind) {
      case 'question':
        return ['answer']
      case 'stopped':
        return ['continue', 'answer']
      case 'plan':
        return this.written.question === null ? ['approve', 'change'] : ['answer', 'change']
      case 'responses':
        return this.undecided().length === 0 ? ['approve', 'change'] : ['change']
    }
  }

  /** Why the reply doesn't fit this request, or null when it does. */
  refusalOf(reply: PersonReply): string | null {
    if (this.replies().includes(reply.kind())) return null
    switch (this.written.kind) {
      case 'question':
        return 'The run waits for an answer to a question.'
      case 'stopped':
        return 'The run waits for a decision about an agent that stopped before it finished.'
      case 'plan':
        return this.written.question === null
          ? 'The run waits for a decision on the plan.'
          : "The plan can't be approved before its open question has an answer."
      case 'responses':
        return this.undecided().length === 0
          ? 'The run waits for a decision on the responses.'
          : `The responses can't be approved before you decide about ${this.undecided().join(' and ')}.`
    }
  }

  requireFit(reply: PersonReply): void {
    const refusal = this.refusalOf(reply)
    if (refusal !== null) throw new ReplyDoesNotFit(refusal)
  }

  question(): string | null {
    switch (this.written.kind) {
      case 'question':
      case 'plan':
        return this.written.question
      case 'stopped':
      case 'responses':
        return null
    }
  }

  /** What the person already told the agent about this plan or these responses. */
  earlierWords(): readonly string[] {
    switch (this.written.kind) {
      case 'plan':
      case 'responses':
        return this.written.earlierWords
      case 'question':
      case 'stopped':
        return []
    }
  }

  responses(): FeedbackResponses {
    return FeedbackResponses.parse(this.written.kind === 'responses' ? this.written.responses : [])
  }

  scopeChanges(): readonly string[] {
    return this.written.kind === 'plan'
      ? this.written.scopeChanges
      : this.responses().scopeChanges()
  }

  text(): string {
    switch (this.written.kind) {
      case 'question':
        return this.written.question
      case 'stopped':
        return this.written.reason
      case 'plan':
        return [
          this.written.plan,
          ...this.written.scopeChanges.map((change) => `Scope change: ${change}`),
          ...(this.written.question === null ? [] : [`Question: ${this.written.question}`]),
        ].join('\n\n')
      case 'responses':
        return this.responses().text()
    }
  }

  /** The plan on its own, or null when the run waits for something else. */
  plan(): string | null {
    return this.written.kind === 'plan' ? this.written.plan : null
  }

  /** What later agents have to respect once the person approves the plan, oldest first. */
  settledByApproval(): readonly string[] {
    if (this.written.kind !== 'plan') return []
    return [
      ...this.written.earlierWords.map((words) => `A person said about the plan: ${words}`),
      `A person approved this plan:\n${this.written.plan}`,
    ]
  }

  /** The text and the replies are for a reader that can't use this class. */
  toJSON(): Readonly<Record<string, unknown>> {
    return { ...this.written, text: this.text(), replies: this.replies() }
  }

  private undecided(): readonly string[] {
    const responses = this.responses()
    return responses
      .undecided()
      .map((response) => `response ${String(responses.numberOf(response))}`)
  }
}
