import { describe, expect, it } from 'vitest'
import { commentOnDeliverable, issueBriefing } from './__fixtures__/issue-briefing'
import { issuePrompt } from './issue-prompt'

describe('issuePrompt', () => {
  it.each([
    { part: 'the rules for an issue', text: 'The rules for an issue.' },
    { part: 'the deliverable', text: '- The store opens an empty file.' },
    {
      part: 'the path of each document',
      text: '<document type="prd" file="planning/role-cache/PRD.md">',
    },
    { part: 'the last line of a long document', text: 'The last line.' },
    { part: 'where the issue is opened', text: 'on GitHub for a real epic and in a file' },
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
