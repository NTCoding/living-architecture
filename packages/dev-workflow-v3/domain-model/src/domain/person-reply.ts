import { z } from 'zod'

const WORDS_SCHEMA = z.string().trim().min(1)

const PERSON_REPLY_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('approve') }),
  z.object({ kind: z.literal('change'), changes: WORDS_SCHEMA }),
  z.object({ kind: z.literal('answer'), answer: WORDS_SCHEMA }),
  z.object({ kind: z.literal('continue') }),
])

type WrittenReply = z.infer<typeof PERSON_REPLY_SCHEMA>

/** @riviere-role domain-error */
export class InvalidPersonReply extends Error {
  constructor(value: unknown) {
    super(
      `Expected an approval, a change with words, an answer with words or a continuation. Got ${String(JSON.stringify(value))}.`,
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

  kind(): 'approve' | 'change' | 'answer' | 'continue' {
    return this.written.kind
  }

  words(): string | null {
    switch (this.written.kind) {
      case 'answer':
        return this.written.answer
      case 'change':
        return this.written.changes
      case 'approve':
      case 'continue':
        return null
    }
  }

  toJSON():
    | { readonly kind: 'approve' }
    | { readonly kind: 'change'; readonly changes: string }
    | { readonly kind: 'answer'; readonly answer: string }
    | { readonly kind: 'continue' } {
    return this.written
  }
}
