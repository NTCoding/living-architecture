import { z } from 'zod'
import { FeedbackResponses } from './feedback-responses'
import type { PersonReply } from './person-reply'

const TEXT_SCHEMA = z.string().trim().min(1)

const EARLIER_WORDS_SCHEMA = z.array(TEXT_SCHEMA).default([])

/** What an agent that asks or stops worked on, because its next prompt needs it again. */
const UNFINISHED_WORK = {
  plan: TEXT_SCHEMA.nullable().default(null),
  responses: z.array(z.unknown()).default([]),
  earlierWords: EARLIER_WORDS_SCHEMA,
}

const PERSON_REQUEST_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('question'), question: TEXT_SCHEMA, ...UNFINISHED_WORK }),
  z.object({ kind: z.literal('stopped'), reason: TEXT_SCHEMA, ...UNFINISHED_WORK }),
  z.object({
    kind: z.literal('plan'),
    plan: TEXT_SCHEMA,
    question: TEXT_SCHEMA.nullable(),
    scopeChanges: z.array(TEXT_SCHEMA),
    earlierWords: EARLIER_WORDS_SCHEMA,
  }),
  z.object({
    kind: z.literal('responses'),
    responses: z.array(z.unknown()).min(1),
    earlierWords: EARLIER_WORDS_SCHEMA,
  }),
])

type WrittenRequest = z.infer<typeof PERSON_REQUEST_SCHEMA>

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
        return 'The run stopped. It waits until you continue it or answer it.'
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

  /** What the person already told the agent before this request, oldest first. */
  earlierWords(): readonly string[] {
    return this.written.earlierWords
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
      ...this.written.earlierWords.map((words) => `A person said about the plan: ${words}`),
      `A person approved this plan:\n${this.written.plan}`,
    ]
  }

  /** The text, the replies and the version are for a reader that can't use this class. */
  toJSON(): Readonly<Record<string, unknown>> {
    return {
      ...this.written,
      text: this.text(),
      replies: this.replies(),
      version: this.version(),
    }
  }

  private undecided(): readonly string[] {
    const responses = this.responses()
    return responses
      .undecided()
      .map((response) => `response ${String(responses.numberOf(response))}`)
  }
}
