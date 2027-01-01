import { z } from 'zod'

const PERSON_REPLY_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('approve') }),
  z.object({
    kind: z.literal('answer'),
    answer: z.string().trim().min(1),
    /** The number of the conversation, or null for the first one that is open. */
    conversation: z.number().int().min(1).nullable().default(null),
  }),
  z.object({ kind: z.literal('continue') }),
  z.object({ kind: z.literal('skip') }),
])

type WrittenReply = z.infer<typeof PERSON_REPLY_SCHEMA>

/** @riviere-role domain-error */
export class InvalidPersonReply extends Error {
  constructor(value: unknown) {
    super(
      `Expected an approval, an answer with words, a continuation or a skip. Got ${String(JSON.stringify(value))}.`,
    )
    this.name = 'InvalidPersonReply'
  }
}

/**
 * What a person says to a run that waits for them.
 *
 * @riviere-role value-object
 */
export class PersonReply {
  declare private readonly brand: 'PersonReply'

  private constructor(private readonly written: WrittenReply) {}

  static parse(value: unknown): PersonReply {
    const reply = PERSON_REPLY_SCHEMA.safeParse(value)
    if (!reply.success) throw new InvalidPersonReply(value)
    return new PersonReply(reply.data)
  }

  kind(): 'approve' | 'answer' | 'continue' | 'skip' {
    return this.written.kind
  }

  /** The words for an agent, or null when the reply is a decision that no agent has to read. */
  words(): string | null {
    return this.written.kind === 'answer' ? this.written.answer : null
  }

  conversation(): number | null {
    return this.written.kind === 'answer' ? this.written.conversation : null
  }

  /** The reply as a message in the conversation. */
  message(): string {
    switch (this.written.kind) {
      case 'approve':
        return 'Approved.'
      case 'answer':
        return this.written.answer
      case 'continue':
        return 'Carry on.'
      case 'skip':
        return 'Go on without it.'
    }
  }

  toJSON(): WrittenReply {
    return this.written
  }
}
