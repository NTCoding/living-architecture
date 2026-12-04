import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { GitHubCliClient } from '../../../../infra/external-clients/github-cli/github-cli-client'
import type {
  GitHubCommandOutput,
  GitHubCommandRunner,
} from '../../../../infra/external-clients/github-cli/github-cli-model'
import { GitHubCliIssueTrackerAdapter } from './github-cli-issue-tracker-adapter'

const CREATED_ISSUE_JSON = JSON.stringify({
  number: 503,
  title: 'Hybrid Markdown canvas',
  state: 'OPEN',
  url: 'https://github.com/NTCoding/living-architecture/issues/503',
  labels: [],
  milestone: null,
  updatedAt: '2026-11-28T10:00:00.000Z',
})

const ISSUE_LIST_JSON = JSON.stringify([
  {
    number: 501,
    title: 'Living CAD shell',
    state: 'CLOSED',
    url: 'https://github.com/NTCoding/living-architecture/issues/501',
    labels: [{ name: 'software-factory' }, { name: 'ui' }],
    milestone: { title: 'software-factory-ux' },
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
])

const ISSUES_BY_NUMBER_JSON = [
  JSON.stringify({
    number: 503,
    title: 'Hybrid Markdown canvas',
    state: 'OPEN',
    url: 'https://github.com/NTCoding/living-architecture/issues/503',
    labels: [],
    milestone: null,
    updatedAt: '2026-11-28T10:00:00.000Z',
  }),
  JSON.stringify({
    number: 504,
    title: 'Read-only Mastra timing ruler',
    state: 'OPEN',
    url: 'https://github.com/NTCoding/living-architecture/issues/504',
    labels: [{ name: 'telemetry' }],
    milestone: { title: 'software-factory-ux' },
    updatedAt: '2026-11-28T10:10:00.000Z',
  }),
]

const PULL_REQUEST_LIST_JSON = JSON.stringify([
  {
    number: 600,
    title: 'Software Factory v1',
    state: 'OPEN',
    isDraft: true,
    url: 'https://github.com/NTCoding/living-architecture/pull/600',
    reviewDecision: '',
    closingIssuesReferences: [{ number: 501 }],
    updatedAt: '2026-11-29T09:00:00.000Z',
  },
  {
    number: 598,
    title: 'In Progress board',
    state: 'MERGED',
    isDraft: false,
    url: 'https://github.com/NTCoding/living-architecture/pull/598',
    reviewDecision: 'APPROVED',
    closingIssuesReferences: [{ number: 504 }],
    updatedAt: '2026-11-28T18:00:00.000Z',
  },
  {
    number: 597,
    title: 'Epic workspace',
    state: 'CLOSED',
    isDraft: false,
    url: 'https://github.com/NTCoding/living-architecture/pull/597',
    reviewDecision: 'CHANGES_REQUESTED',
    closingIssuesReferences: [{ number: 503 }],
    updatedAt: '2026-11-27T18:00:00.000Z',
  },
])

class UnexpectedGitHubFailureError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'UnexpectedGitHubFailureError'
  }
}

function createRecordingRunner(outputs: readonly GitHubCommandOutput[]): {
  readonly runner: GitHubCommandRunner
  readonly calls: (readonly string[])[]
} {
  const calls: (readonly string[])[] = []
  const pending = [...outputs]
  return {
    calls,
    runner: {
      async runGhCommand(args: readonly string[]): Promise<GitHubCommandOutput> {
        calls.push(args)
        return pending.shift() ?? { exitCode: 1, stdout: '', stderr: 'no more output' }
      },
    },
  }
}

function completed(stdout: string): GitHubCommandOutput {
  return { exitCode: 0, stdout, stderr: '' }
}

describe('GitHubCliIssueTrackerAdapter', () => {
  it('maps the issues of a milestone to tracked tickets', async () => {
    const { runner } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const tickets = await adapter.listTicketsByMilestone('software-factory-ux')

    expect(tickets).toStrictEqual([
      {
        number: 501,
        title: 'Living CAD shell',
        state: 'closed',
        url: 'https://github.com/NTCoding/living-architecture/issues/501',
        milestoneTitle: 'software-factory-ux',
        labels: ['software-factory', 'ui'],
        updatedAt: '2026-11-28T09:00:00.000Z',
      },
    ])
  })

  it('maps issues by number and leaves out a missing milestone', async () => {
    const { runner, calls } = createRecordingRunner(ISSUES_BY_NUMBER_JSON.map(completed))
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const tickets = await adapter.listTicketsByNumbers([503, 504])

    expect(calls).toHaveLength(2)
    expect(tickets.map((ticket) => ticket.milestoneTitle)).toStrictEqual([
      undefined,
      'software-factory-ux',
    ])
  })

  it('maps the open pull requests, including a draft and every review decision', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const changeRequests = await adapter.listOpenChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.state)).toStrictEqual([
      'open',
      'merged',
      'closed',
    ])
    expect(changeRequests.map((changeRequest) => changeRequest.reviewDecision)).toStrictEqual([
      undefined,
      'approved',
      'changes-requested',
    ])
    expect(changeRequests[0]?.isDraft).toBe(true)
    expect(changeRequests[1]?.linkedTicketNumbers).toStrictEqual([504])
  })

  it('maps every review decision the review-required state can produce', async () => {
    const { runner } = createRecordingRunner([
      completed(
        JSON.stringify([
          {
            number: 601,
            title: 'Awaiting review',
            state: 'OPEN',
            isDraft: false,
            url: 'https://github.com/NTCoding/living-architecture/pull/601',
            reviewDecision: 'REVIEW_REQUIRED',
            closingIssuesReferences: [],
            updatedAt: '2026-11-29T10:00:00.000Z',
          },
        ]),
      ),
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const changeRequests = await adapter.listOpenChangeRequests()

    expect(changeRequests[0]?.reviewDecision).toBe('review-required')
    expect(changeRequests[0]?.linkedTicketNumbers).toStrictEqual([])
  })

  it('keeps only the change requests that close one of the given tickets', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const changeRequests = await adapter.listChangeRequestsForTickets([504, 999])

    expect(changeRequests.map((changeRequest) => changeRequest.number)).toStrictEqual([598])
  })

  it('leaves gh alone when no ticket numbers are given', async () => {
    const { runner, calls } = createRecordingRunner([])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const changeRequests = await adapter.listChangeRequestsForTickets([])

    expect(changeRequests).toStrictEqual([])
    expect(calls).toStrictEqual([])
  })

  it('reads every change request for a caller that keeps the cache warm', async () => {
    const { runner, calls } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const changeRequests = await adapter.readAllChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.number)).toStrictEqual([
      600, 598, 597,
    ])
    expect(calls).toStrictEqual([
      [
        'pr',
        'list',
        '--state',
        'all',
        '--limit',
        '500',
        '--json',
        'number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt',
      ],
    ])
  })

  it('reports the tracker as unavailable when gh cannot answer', async () => {
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'gh: command not found' },
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    await expect(adapter.listTicketsByMilestone('software-factory-ux')).rejects.toThrow(
      IssueTrackerUnavailableError,
    )
  })

  it('reports the tracker as unavailable for every read the query can make', async () => {
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'offline' },
      { exitCode: 1, stdout: '', stderr: 'offline' },
      { exitCode: 1, stdout: '', stderr: 'offline' },
      { exitCode: 1, stdout: '', stderr: 'offline' },
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    await expect(adapter.listTicketsByNumbers([503])).rejects.toThrow(IssueTrackerUnavailableError)
    await expect(adapter.listOpenChangeRequests()).rejects.toThrow(IssueTrackerUnavailableError)
    await expect(adapter.listChangeRequestsForTickets([503])).rejects.toThrow(
      IssueTrackerUnavailableError,
    )
    await expect(adapter.readAllChangeRequests()).rejects.toThrow(IssueTrackerUnavailableError)
  })

  it('passes an unexpected failure on unchanged', async () => {
    const failure = new UnexpectedGitHubFailureError('the disk caught fire')
    const client = new GitHubCliClient({
      async runGhCommand(): Promise<GitHubCommandOutput> {
        throw failure
      },
    })
    const adapter = new GitHubCliIssueTrackerAdapter(client)

    await expect(adapter.listTicketsByMilestone('software-factory-ux')).rejects.toBe(failure)
  })

  it('asks gh again after a manual refresh', async () => {
    const { runner, calls } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed(ISSUE_LIST_JSON),
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    await adapter.listTicketsByMilestone('software-factory-ux')
    adapter.refresh()
    await adapter.listTicketsByMilestone('software-factory-ux')

    expect(calls).toHaveLength(2)
  })

  it('opens the issue of a deliverable with its milestone and labels', async () => {
    const { runner, calls } = createRecordingRunner([
      completed('[]'),
      completed('https://github.com/NTCoding/living-architecture/issues/503'),
      completed(CREATED_ISSUE_JSON),
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const created = await adapter.createDeliveryTicket({
      title: 'D1.1: Build the store',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory', 'm1'],
      requestedAt: '2026-12-03T10:00:00.000Z',
    })

    expect(calls[0]).toStrictEqual([
      'issue',
      'list',
      '--milestone',
      'software-factory-ux',
      '--state',
      'all',
      '--limit',
      '500',
      '--json',
      'number,title,state,url,labels,milestone,updatedAt',
    ])
    expect(calls[1]).toStrictEqual([
      'issue',
      'create',
      '--title',
      'D1.1: Build the store',
      '--body',
      'Deliverable D1.1 of milestone M1.',
      '--milestone',
      'software-factory-ux',
      '--label',
      'factory',
      '--label',
      'm1',
    ])
    expect(calls[2]).toStrictEqual([
      'issue',
      'view',
      '503',
      '--json',
      'number,title,state,url,labels,milestone,updatedAt',
    ])
    expect(created).toStrictEqual({
      number: 503,
      title: 'Hybrid Markdown canvas',
      state: 'open',
      url: 'https://github.com/NTCoding/living-architecture/issues/503',
      labels: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
  })

  it('hands back the issue a deliverable already has instead of opening a second one', async () => {
    const { runner, calls } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    const ticket = await adapter.createDeliveryTicket({
      title: 'Living CAD shell',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory'],
      requestedAt: '2026-12-03T10:00:00.000Z',
    })

    expect(ticket.number).toBe(501)
    expect(calls).toStrictEqual([
      [
        'issue',
        'list',
        '--milestone',
        'software-factory-ux',
        '--state',
        'all',
        '--limit',
        '500',
        '--json',
        'number,title,state,url,labels,milestone,updatedAt',
      ],
    ])
  })

  it('reports the tracker as unavailable when the issue cannot be opened', async () => {
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'gh: not authenticated' },
    ])
    const adapter = new GitHubCliIssueTrackerAdapter(new GitHubCliClient(runner))

    await expect(
      adapter.createDeliveryTicket({
        title: 'D1.1: Build the store',
        body: 'Deliverable D1.1 of milestone M1.',
        milestoneTitle: 'software-factory-ux',
        labels: ['factory'],
        requestedAt: '2026-12-03T10:00:00.000Z',
      }),
    ).rejects.toThrow(IssueTrackerUnavailableError)
  })
})
