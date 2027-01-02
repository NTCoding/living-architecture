import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { UnresolvedIssue } from './unresolved-issue'

const EPIC: EpicSummary = {
  slug: 'extraction-workflows',
  code: 'EP-13',
  title: 'Extraction workflows',
  summary: 'Rebuild an extracted graph.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'delivery',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('UnresolvedIssue', () => {
  it('reports the marker file of each epic that contains the issue number', () => {
    const issue = UnresolvedIssue.fromIssueNumber(422, [
      EPIC,
      { ...EPIC, slug: 'factory-ux' },
      { ...EPIC, slug: 'phase-12', githubIssueNumbers: [380] },
    ])

    expect(issue.reportLines()).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'extraction-workflows' names GitHub issue 422, which this repository does not have.",
      "marker.yml githubIssueNumbers for epic 'factory-ux' names GitHub issue 422, which this repository does not have.",
    ])
  })

  it('reports only the issue when no epic contains the issue number', () => {
    expect(UnresolvedIssue.fromIssueNumber(777, [EPIC]).reportLines()).toStrictEqual([
      'GitHub issue 777 does not exist in this repository.',
    ])
  })
})
