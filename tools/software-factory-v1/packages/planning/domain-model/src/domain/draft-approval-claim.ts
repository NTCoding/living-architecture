import type { PlanningDocumentType } from '@software-factory/planning-published-language'

/**
 * A draft that takes the document's status on itself says it was approved when nobody approved it.
 * The line is quoted, because the writer has to be told which line claimed an approval the epic
 * never gave.
 *
 * @riviere-role domain-error
 */
export class DraftClaimsApprovalError extends Error {
  constructor(
    readonly docType: PlanningDocumentType,
    readonly claim: string,
  ) {
    super(
      `The '${docType}' draft declares its own approval with the line "${claim}". A document's status is recorded by the epic that owns it, so a draft that claims one is refused.`,
    )
    this.name = 'DraftClaimsApprovalError'
  }
}

const APPROVAL_CLAIM = /^\*\*status:\*\*\s+approved$/iu
const SECTION_HEADING = /^#{2,}[ \t]/u

/**
 * The block a document opens with: the lines above its first section heading, where a document says
 * what it is before it says anything it decides.
 */
function openingLines(markdown: string): readonly string[] {
  const lines = markdown
    .replaceAll('\r\n', '\n')
    .split('\n')
    .map((line) => line.trim())
  const firstSection = lines.findIndex((line) => SECTION_HEADING.test(line))
  return firstSection === -1 ? lines : lines.slice(0, firstSection)
}

/**
 * Validated draft markdown whose opening block does not claim approval.
 *
 * @riviere-role value-object
 */
export class DraftMarkdown {
  declare private readonly brand: 'DraftMarkdown'

  private constructor(private readonly text: string) {}

  static fromText(docType: PlanningDocumentType, markdown: string): DraftMarkdown {
    const claim = openingLines(markdown).find((line) => APPROVAL_CLAIM.test(line))
    if (claim !== undefined) {
      throw new DraftClaimsApprovalError(docType, claim)
    }
    return new DraftMarkdown(markdown)
  }

  toString(): string {
    return this.text
  }
}
