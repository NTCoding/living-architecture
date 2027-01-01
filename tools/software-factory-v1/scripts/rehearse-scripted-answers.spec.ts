import { describe, expect, it } from 'vitest'
import { issueBriefing } from './__fixtures__/issue-briefing'
import { acceptedIssue, milestoneLineOf } from './issue-acceptance'
import { issuePrompt } from './issue-prompt'
import { issueFor } from './rehearse-scripted-answers'

describe('issueFor', () => {
  it('writes an issue that the factory opens for the deliverable of the prompt', () => {
    const briefing = issueBriefing()

    expect(
      acceptedIssue({
        deliverableCode: 'D1.1',
        milestoneLine: milestoneLineOf(briefing),
        answer: issueFor(issuePrompt(briefing)),
      }).title,
    ).toBe('Build the store')
  })

  it('throws for a prompt without a deliverable', () => {
    expect(() => issueFor('Write something.')).toThrow('has no deliverable to write it from')
  })
})
