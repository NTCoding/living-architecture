const DELIVERABLE_HEADING_PATTERN = /^#### (D\d+\.\d+)[:·-] /
const TRAILING_ISSUE_PATTERN = /\(#\d+\)$/

function annotateLine(
  line: string,
  issueNumberByDeliverableCode: ReadonlyMap<string, number>,
): string {
  const heading = DELIVERABLE_HEADING_PATTERN.exec(line.trim())
  if (heading === null) {
    return line
  }
  const issueNumber = issueNumberByDeliverableCode.get(String(heading[1]))
  if (issueNumber === undefined || TRAILING_ISSUE_PATTERN.test(line.trim())) {
    return line
  }
  return `${line} (#${String(issueNumber)})`
}

/**
 * @riviere-role domain-service
 * @riviere-role-justification The delivery document is the only record of which deliverable a ticket number belongs to, so writing a number beside its deliverable heading is the inverse of parsing it and belongs beside the parser.
 */
export function annotateDeliverableHeadingsWithIssueNumbers(input: {
  readonly deliveryMarkdown: string
  readonly issueNumberByDeliverableCode: ReadonlyMap<string, number>
}): string {
  return input.deliveryMarkdown
    .split('\n')
    .map((line) => annotateLine(line, input.issueNumberByDeliverableCode))
    .join('\n')
}
