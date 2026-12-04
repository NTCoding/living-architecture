import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import { DraftClaimsApprovalError } from './planning-errors'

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
 * Refuses the markdown of a draft whose opening block declares it approved. A document's status is
 * not the document's to say, so the draft is refused and the writer is told the line that claimed
 * the approval.
 *
 * @riviere-role domain-service
 * @riviere-role-justification A document's opening block is a reading of the markdown text a writer supplied: it is not state the epic aggregate owns, and the planning document value object holds no markdown concept of its own, so neither is a natural owner of it.
 */
export function refuseDraftApprovalClaim(input: {
  readonly docType: PlanningDocumentType
  readonly markdown: string
}): void {
  const claim = openingLines(input.markdown).find((line) => APPROVAL_CLAIM.test(line))
  if (claim !== undefined) {
    throw new DraftClaimsApprovalError(input.docType, claim)
  }
}
