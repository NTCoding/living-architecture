import { z } from 'zod'

/** More than this leaves a reviewer too little room to look at the rest of the code. */
const MOST_CHARACTERS_IN_A_PROMPT = 300_000

/** A diff with more lines is always too long, so nobody has to read it to know that. */
const MOST_LINES_IN_A_PROMPT = 20_000

const CHANGED_FILES_SCHEMA = z.array(
  z.object({
    path: z.string().min(1),
    addedLines: z.number().int().nonnegative(),
    removedLines: z.number().int().nonnegative(),
  }),
)

type ChangedFiles = z.infer<typeof CHANGED_FILES_SCHEMA>

/**
 * The files that a pull request changes, with the limit for what fits in the prompt of a reviewer.
 *
 * @riviere-role value-object
 */
export class ReviewedChange {
  declare private readonly brand: 'ReviewedChange'

  private constructor(private readonly changedFiles: ChangedFiles) {}

  static parse(value: unknown): ReviewedChange {
    return new ReviewedChange(CHANGED_FILES_SCHEMA.parse(value))
  }

  mayFitInAPrompt(): boolean {
    const lines = this.changedFiles.reduce(
      (total, file) => total + file.addedLines + file.removedLines,
      0,
    )
    return lines <= MOST_LINES_IN_A_PROMPT
  }

  fitsInAPrompt(diff: string): boolean {
    return diff.length <= MOST_CHARACTERS_IN_A_PROMPT
  }

  /** One line per file, for a reviewer who reads the changes one file at a time. */
  listOfFiles(): string {
    return this.changedFiles
      .map(
        ({ path, addedLines, removedLines }) =>
          `- ${path} (+${String(addedLines)} -${String(removedLines)})`,
      )
      .join('\n')
  }
}
