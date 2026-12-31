import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMissingIssueReporter } from './missing-issue-reporter'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createMissingIssueReporter', () => {
  it('prints each missing issue once, however often the boards are read', () => {
    const writeError = vi.spyOn(console, 'error').mockReturnValue(undefined)
    const report = createMissingIssueReporter()

    report(['issue 422 is missing'])
    report(['issue 422 is missing', 'issue 431 is missing'])

    expect(writeError.mock.calls).toStrictEqual([
      ['issue 422 is missing'],
      ['issue 431 is missing'],
    ])
  })
})
