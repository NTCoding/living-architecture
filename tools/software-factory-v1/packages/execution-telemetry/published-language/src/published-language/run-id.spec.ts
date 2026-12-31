import { describe, expect, it } from 'vitest'
import { InvalidRunIdError, RunId } from './run-id'

describe('RunId', () => {
  it('drops the whitespace around an identifier', () => {
    expect(RunId.parse(' run-409 ').toString()).toBe('run-409')
  })

  it('rejects a blank identifier', () => {
    expect(() => RunId.parse('   ')).toThrow(new InvalidRunIdError('   '))
  })

  it.each([
    { runId: 'issue-409', issueNumber: 409 },
    { runId: 'issue-409-12', issueNumber: 409 },
  ])('reads issue $issueNumber from $runId', ({ runId, issueNumber }) => {
    expect(RunId.parse(runId).issueNumber()).toBe(issueNumber)
  })

  it.each(['e34579ec-agentic-loop', 'issue-', 'issue-409-review'])(
    'finds no issue number in %s',
    (runId) => {
      expect(RunId.parse(runId).issueNumber()).toBeUndefined()
    },
  )

  it.each([
    { runId: 'pull-request-612', pullRequestNumber: 612 },
    { runId: 'pull-request-612-3', pullRequestNumber: 612 },
  ])('reads pull request $pullRequestNumber from $runId', ({ runId, pullRequestNumber }) => {
    expect(RunId.parse(runId).pullRequestNumber()).toBe(pullRequestNumber)
  })

  it.each(['issue-409-1', 'pull-request-'])('finds no pull request number in %s', (runId) => {
    expect(RunId.parse(runId).pullRequestNumber()).toBeUndefined()
  })
})
