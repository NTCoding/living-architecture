const LINE_ENDING = /\r\n|\r/gu

function textWithoutTrailingWhitespace(markdown: string): string {
  return markdown.replaceAll(LINE_ENDING, '\n').trimEnd()
}

/**
 * The text a planning document holds. Its lines end in LF and its text ends with exactly one
 * newline, so a document the run wrote passes the repository's markdown check whatever its writer
 * left at the end of it.
 *
 * @riviere-role value-object
 */
export class PlanningDocumentMarkdown {
  declare private readonly brand: 'PlanningDocumentMarkdown'

  private constructor(private readonly text: string) {}

  static fromText(markdown: string): PlanningDocumentMarkdown {
    const text = textWithoutTrailingWhitespace(markdown)
    if (text.length === 0) {
      return new PlanningDocumentMarkdown('')
    }
    return new PlanningDocumentMarkdown(`${text}\n`)
  }

  toString(): string {
    return this.text
  }
}
