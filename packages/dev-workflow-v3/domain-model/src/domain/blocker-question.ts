import { z } from 'zod'

const TEXT_SCHEMA = z.string().trim().min(1)

const QUESTION_SCHEMA = z.object({
  question: TEXT_SCHEMA,
  situation: TEXT_SCHEMA,
  options: z.array(z.object({ choice: TEXT_SCHEMA, consequence: TEXT_SCHEMA })),
  recommendation: TEXT_SCHEMA.nullable(),
})

type WrittenQuestion = z.infer<typeof QUESTION_SCHEMA>

/**
 * What an agent can't decide alone, with everything a person needs to answer it.
 *
 * @riviere-role value-object
 */
export class BlockerQuestion {
  declare private readonly brand: 'BlockerQuestion'

  private constructor(private readonly written: WrittenQuestion) {}

  static parse(value: WrittenQuestion): BlockerQuestion {
    return new BlockerQuestion(QUESTION_SCHEMA.parse(value))
  }

  /** The question, or null when the value is something else. */
  static parseIfKnown(value: unknown): BlockerQuestion | null {
    const question = QUESTION_SCHEMA.safeParse(value)
    return question.success ? new BlockerQuestion(question.data) : null
  }

  /** Markdown, with the question alone on the first line, because the inbox shows that line. */
  text(): string {
    const { question, situation, options, recommendation } = this.written
    return [
      question,
      situation,
      ...(options.length === 0
        ? []
        : [options.map(({ choice, consequence }) => `- **${choice}**: ${consequence}`).join('\n')]),
      ...(recommendation === null ? [] : [`The agent recommends: ${recommendation}`]),
    ].join('\n\n')
  }
}
