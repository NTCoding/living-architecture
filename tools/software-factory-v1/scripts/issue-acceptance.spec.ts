import { describe, expect, it } from 'vitest'
import { issueBriefing } from './__fixtures__/issue-briefing'
import { acceptedIssue, ISSUE_HEADINGS, UnacceptableDeliverableIssue } from './issue-acceptance'
import { milestoneLineOf } from './issue-prompt'
import { scriptedIssue } from './scripted-issue'

const ISSUE = scriptedIssue(issueBriefing())

function accept(answer: string) {
  return acceptedIssue({
    deliverableCode: 'D1.1',
    milestoneLine: milestoneLineOf(issueBriefing()),
    answer,
  })
}

describe('acceptedIssue', () => {
  it('returns the first line as the title of the issue', () => {
    expect(accept(ISSUE).title).toBe('Build the store')
  })

  it('returns everything under the title as the body', () => {
    expect(accept(ISSUE).body).toBe(ISSUE.split('\n').slice(1).join('\n').trim())
  })

  it.each(ISSUE_HEADINGS)('refuses an issue without “%s”', (heading) => {
    const answer = ISSUE.split('\n')
      .filter((line) => line !== heading)
      .join('\n')

    expect(() => accept(answer)).toThrow(
      new UnacceptableDeliverableIssue('D1.1', `it has no "${heading}" section.`),
    )
  })

  it.each([
    {
      why: 'the title is missing',
      answer: ISSUE.replace('# Build the store', 'Build the store'),
      reason: 'its first line has to be the issue title',
    },
    {
      why: 'the milestone line is for another deliverable',
      answer: ISSUE.replace('(D1.1)', '(D1.2)'),
      reason: 'the first line under the title has to be exactly',
    },
    {
      why: 'the PRD line is missing',
      answer: ISSUE.replace('**PRD:**', 'PRD:'),
      reason: `don't have "**PRD:**"`,
    },
    {
      why: 'two sections are swapped',
      answer: ISSUE.replace('## Problem', '## Placeholder')
        .replace('## Solution', '## Problem')
        .replace('## Placeholder', '## Solution'),
      reason: '"## Solution" has to come after "## Problem".',
    },
    {
      why: 'GitHub can’t take the length',
      answer: `${ISSUE}\n${'x'.repeat(65_536)}`,
      reason: 'GitHub takes at most 65536',
    },
  ])('refuses an issue when $why', ({ answer, reason }) => {
    expect(() => accept(answer)).toThrow(reason)
  })

  it('does not read a heading inside a code sample as a section', () => {
    const answer = ISSUE.replace('## How to verify', '```md\n## How to verify\n```')

    expect(() => accept(answer)).toThrow('it has no "## How to verify" section.')
  })
})
