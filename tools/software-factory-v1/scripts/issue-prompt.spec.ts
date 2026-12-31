import { describe, expect, it } from 'vitest'
import { commentOnDeliverable, issueBriefing } from './__fixtures__/issue-briefing'
import { issuePrompt, milestoneLineOf } from './issue-prompt'

describe('milestoneLineOf', () => {
  it('has the title of the plan, the milestone and the deliverable', () => {
    expect(milestoneLineOf(issueBriefing())).toBe(
      '**Milestone:** Delivery Plan: Role Cache — M1 (D1.1)',
    )
  })
})

describe('issuePrompt', () => {
  it.each([
    { part: 'the rules for an issue', text: 'The rules for an issue.' },
    { part: 'the deliverable', text: '- The store opens an empty file.' },
    {
      part: 'the path of each document',
      text: '<document type="prd" file="planning/role-cache/PRD.md">',
    },
    { part: 'the last line of a long document', text: 'The last line.' },
    { part: 'the milestone line', text: milestoneLineOf(issueBriefing()) },
  ])('has $part', ({ text }) => {
    expect(issuePrompt(issueBriefing())).toContain(text)
  })

  it('has what the person answered about the deliverable', () => {
    const briefing = issueBriefing({ comments: [commentOnDeliverable('Use one file.')] })

    expect(issuePrompt(briefing)).toContain('- human: Use one file.')
  })

  it('mentions no comments when there are none', () => {
    expect(issuePrompt(issueBriefing())).not.toContain('already wrote about this deliverable')
  })
})
