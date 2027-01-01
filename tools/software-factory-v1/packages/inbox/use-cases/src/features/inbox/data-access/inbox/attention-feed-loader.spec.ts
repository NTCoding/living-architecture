import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it, vi } from 'vitest'
import type { AttentionFeedSources } from '../../queries/attention-feed-snapshot'
import { AttentionFeedLoader } from './attention-feed-loader'

const EPIC: EpicSummary = {
  slug: 'epic-a',
  code: 'E-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [401, 402],
  updatedAt: '2026-11-29T10:00:00.000Z',
}

const CHANGE_REQUEST: ChangeRequest = {
  number: 599,
  title: 'PR #599',
  state: 'open',
  isDraft: false,
  url: 'https://github.com/NTCoding/living-architecture/pull/599',
  linkedTicketNumbers: [401],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

class UnexpectedAnswerError extends Error {
  constructor() {
    super('Unexpected answer')
    this.name = 'UnexpectedAnswerError'
  }
}

function createLoader(sources: Partial<AttentionFeedSources>): AttentionFeedLoader {
  return new AttentionFeedLoader({
    listEpicSummaries: async () => [],
    listExecutionRuns: async () => [],
    listOpenThreads: async () => [],
    listUnreadAgentEdits: async () => [],
    listOpenChangeRequests: async () => [],
    ...sources,
  })
}

describe('AttentionFeedLoader', () => {
  it('requests the change requests of each issue number once', async () => {
    const listOpenChangeRequests = vi.fn(async () => [CHANGE_REQUEST])
    const loader = createLoader({
      listEpicSummaries: async () => [EPIC, { ...EPIC, slug: 'epic-b', githubIssueNumbers: [402] }],
      listOpenChangeRequests,
    })

    await loader.load()

    expect(listOpenChangeRequests.mock.calls).toStrictEqual([[[401, 402]]])
  })

  it('loads the change requests of the epics', async () => {
    const loader = createLoader({
      listEpicSummaries: async () => [EPIC],
      listOpenChangeRequests: async () => [CHANGE_REQUEST],
    })

    expect(await loader.load()).toStrictEqual({
      epics: [EPIC],
      runs: [],
      threads: [],
      agentEdits: [],
      changeRequests: [CHANGE_REQUEST],
    })
  })

  it('requests no change requests when no epic has an issue number', async () => {
    const listOpenChangeRequests = vi.fn(async () => [CHANGE_REQUEST])
    const loader = createLoader({
      listEpicSummaries: async () => [{ ...EPIC, githubIssueNumbers: [] }],
      listOpenChangeRequests,
    })

    await loader.load()

    expect(listOpenChangeRequests).not.toHaveBeenCalled()
  })

  it('loads the other signals with the reason when the tracker is unavailable', async () => {
    const loader = createLoader({
      listEpicSummaries: async () => [EPIC],
      listOpenChangeRequests: vi
        .fn()
        .mockRejectedValue(new IssueTrackerUnavailableError('no network')),
    })

    expect(await loader.load()).toStrictEqual({
      epics: [EPIC],
      runs: [],
      threads: [],
      agentEdits: [],
      changeRequests: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })
  })

  it('fails when the change requests fail for another reason', async () => {
    const loader = createLoader({
      listEpicSummaries: async () => [EPIC],
      listOpenChangeRequests: vi.fn().mockRejectedValue(new UnexpectedAnswerError()),
    })

    await expect(loader.load()).rejects.toThrow('Unexpected answer')
  })
})
