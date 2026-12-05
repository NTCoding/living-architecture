import { describe, expect, it } from 'vitest'
import { FixtureIssueTrackerLoader } from './fixture-issue-tracker-loader'

describe('FixtureIssueTrackerLoader', () => {
  it('loads canonical open change requests', async () => {
    const result = await new FixtureIssueTrackerLoader().loadOpenChangeRequests()

    expect(result.changeRequests).toHaveLength(2)
  })
})
