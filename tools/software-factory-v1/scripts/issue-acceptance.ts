import type { IssueBriefing } from './stage-writing'

/** GitHub refuses an issue body that is longer than this. */
const GITHUB_ISSUE_BODY_LIMIT = 65_536
const TITLE_LINE = /^# (\S.*)$/u
const CODE_FENCE = /^\s*(?:`{3,}|~{3,})/u
const HEADING = /^#{2,3} \S/u

const MILESTONE_LABEL = '**Milestone:**'
const DELIVERY_PLAN_LABEL = '**Delivery plan:**'
const HEADER_LINES = ['**PRD:**', '**Architecture:**', DELIVERY_PLAN_LABEL] as const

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

/**
 * The line that says which deliverable an issue is for. The factory looks for it before it opens an
 * issue, so an answer handed in twice opens one issue.
 * @riviere-role main
 */
export function milestoneLineOf(briefing: IssueBriefing): string {
  return `${MILESTONE_LABEL} ${briefing.planTitle} — ${briefing.deliverable.milestoneCode} (${briefing.deliverable.code})`
}

/** @riviere-role main */
export interface AcceptedIssue {
  readonly title: string
  readonly body: string
}

/**
 * The issue as GitHub gets it, once it has the shape `task-creation.md` asks for: its title on the
 * first line, the sources it was written from and every section in order. The factory writes the line
 * with the milestone itself, because it has to find that exact line again.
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
  const written = withoutMilestoneLine(otherLines.join('\n').trim())
  const body = `${input.milestoneLine}\n${written}`
  const missing = missingPartOf(body, input.deliverableCode)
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

function withoutMilestoneLine(text: string): string {
  const [firstLine, ...otherLines] = text.split('\n')
  return String(firstLine).startsWith(MILESTONE_LABEL) ? otherLines.join('\n').trim() : text
}

function missingPartOf(body: string, deliverableCode: string): string | undefined {
  const header = String(body.split(/^## /mu)[0]).split('\n')
  const missingHeaderLine = HEADER_LINES.find(
    (label) => !header.some((line) => line.startsWith(label)),
  )
  if (missingHeaderLine !== undefined) {
    return `the lines above "## Problem" don't have "${missingHeaderLine}" with the file it was written from.`
  }
  const planLine = header.find((line) => line.startsWith(DELIVERY_PLAN_LABEL))
  if (!String(planLine).includes(deliverableCode)) {
    return `the line "${DELIVERY_PLAN_LABEL}" has to contain ${deliverableCode}.`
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
