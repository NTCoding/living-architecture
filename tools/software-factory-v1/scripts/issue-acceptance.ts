/** GitHub refuses an issue body that is longer than this. */
const GITHUB_ISSUE_BODY_LIMIT = 65_536
const TITLE_LINE = /^# (\S.*)$/u
const CODE_FENCE = /^\s*(?:`{3,}|~{3,})/u
const HEADING = /^#{2,3} \S/u

const HEADER_LINES = ['**PRD:**', '**Architecture:**', '**Delivery plan:**'] as const

/**
 * The headings every issue has, in this order. The rules in `task-creation.md` say what goes under
 * each.
 * @riviere-role main
 */
export const ISSUE_HEADINGS = [
  '## Problem',
  '## Solution',
  '## Agreed target architecture and design',
  '### Full architecture context',
  '### Target components, boundaries, and responsibilities',
  '### Code/config/flow from the architecture document',
  '### Role and location decisions',
  '### Design challenge instruction',
  '## What "done" looks like',
  '### Product',
  '### Design',
  '### Quality',
  '## Implementation guidelines',
  '### Change areas',
  '### Relevant repository rules',
  '### Relevant architecture memories',
  '### Lint, role-check, and test expectations',
  '## How to verify',
  '## Things this ticket must not do',
] as const

/**
 * The issue the agent wrote for a deliverable misses something an implementer needs. The sentence
 * says what, because the agent has to write that part.
 * @riviere-role cli-error
 */
export class UnacceptableDeliverableIssue extends Error {
  constructor(deliverableCode: string, reason: string) {
    super(`The issue for ${deliverableCode} can't be opened yet: ${reason}`)
    this.name = 'UnacceptableDeliverableIssue'
  }
}

/** @riviere-role main */
export interface AcceptedIssue {
  readonly title: string
  readonly body: string
}

/**
 * The issue as GitHub gets it, once it has the shape `task-creation.md` asks for: its title on the
 * first line, the line that says which deliverable it is for, the sources it was written from and
 * every section in order.
 * @riviere-role main
 */
export function acceptedIssue(input: {
  readonly deliverableCode: string
  readonly milestoneLine: string
  readonly answer: string
}): AcceptedIssue {
  const refuse = (reason: string): never => {
    throw new UnacceptableDeliverableIssue(input.deliverableCode, reason)
  }
  const [firstLine, ...otherLines] = input.answer.trim().split(/\r?\n/u)
  const title = TITLE_LINE.exec(String(firstLine).trim())
  if (title === null) {
    return refuse('its first line has to be the issue title, written as "# <title>".')
  }
  const body = otherLines.join('\n').trim()
  if (body.split('\n')[0]?.trim() !== input.milestoneLine) {
    return refuse(`the first line under the title has to be exactly "${input.milestoneLine}".`)
  }
  const missing = missingPartOf(body)
  if (missing !== undefined) {
    return refuse(missing)
  }
  if (body.length > GITHUB_ISSUE_BODY_LIMIT) {
    return refuse(
      `its body has ${String(body.length)} characters and GitHub takes at most ${String(GITHUB_ISSUE_BODY_LIMIT)}.`,
    )
  }
  return { title: String(title[1]).trim(), body }
}

function missingPartOf(body: string): string | undefined {
  const header = body.split(/^## /mu)[0]
  const missingHeaderLine = HEADER_LINES.find((label) => !String(header).includes(label))
  if (missingHeaderLine !== undefined) {
    return `the lines above "## Problem" don't have "${missingHeaderLine}" with the file it was written from.`
  }
  const headings = headingsOf(body)
  const missingHeading = ISSUE_HEADINGS.find((heading) => !headings.includes(heading))
  if (missingHeading !== undefined) {
    return `it has no "${missingHeading}" section.`
  }
  const misplaced = ISSUE_HEADINGS.find(
    (heading, position) =>
      position > 0 &&
      headings.indexOf(heading) < headings.indexOf(String(ISSUE_HEADINGS[position - 1])),
  )
  return misplaced === undefined
    ? undefined
    : `"${misplaced}" has to come after "${String(ISSUE_HEADINGS[ISSUE_HEADINGS.indexOf(misplaced) - 1])}".`
}

/** The headings outside code blocks, because a code sample can have a heading of its own. */
function headingsOf(body: string): readonly string[] {
  return body
    .split('\n')
    .reduce<{ readonly insideCode: boolean; readonly headings: readonly string[] }>(
      (reading, line) => {
        if (CODE_FENCE.test(line)) {
          return { ...reading, insideCode: !reading.insideCode }
        }
        return !reading.insideCode && HEADING.test(line)
          ? { ...reading, headings: [...reading.headings, line.trim()] }
          : reading
      },
      { insideCode: false, headings: [] },
    ).headings
}
