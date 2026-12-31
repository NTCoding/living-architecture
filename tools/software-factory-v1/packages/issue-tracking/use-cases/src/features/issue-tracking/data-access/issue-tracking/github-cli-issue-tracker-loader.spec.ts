import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { GitHubCliClient } from '../../../../infra/external-clients/github-cli/github-cli-client'
import type {
  GitHubCommandOutput,
  GitHubCommandRunner,
} from '../../../../infra/external-clients/github-cli/github-cli-model'
import { GitHubCliIssueTrackerLoader } from './github-cli-issue-tracker-loader'

const ISSUE_LIST_JSON = JSON.stringify([
  {
    number: 501,
    title: 'Living CAD shell',
    state: 'CLOSED',
    url: 'https://github.com/NTCoding/living-architecture/issues/501',
    labels: [{ name: 'software-factory' }, { name: 'ui' }],
    assignees: [{ login: 'octocat' }],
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
    assignees: [],
    milestone: null,
    updatedAt: '2026-11-28T10:00:00.000Z',
  }),
  JSON.stringify({
    number: 504,
    title: 'Read-only Mastra timing ruler',
    state: 'OPEN',
    url: 'https://github.com/NTCoding/living-architecture/issues/504',
    labels: [{ name: 'telemetry' }],
    assignees: [],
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

describe('GitHubCliIssueTrackerLoader', () => {
  it('maps the issues of a milestone to tracked tickets', async () => {
    const { runner } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { tickets } = await loader.loadTicketsByMilestone('software-factory-ux')

    expect(tickets).toStrictEqual([
      {
        number: 501,
        title: 'Living CAD shell',
        state: 'closed',
        url: 'https://github.com/NTCoding/living-architecture/issues/501',
        milestoneTitle: 'software-factory-ux',
        labels: ['software-factory', 'ui'],
        assignees: ['octocat'],
        updatedAt: '2026-11-28T09:00:00.000Z',
      },
    ])
  })

  it('maps issues by number while omitting missing milestone titles', async () => {
    const { runner, calls } = createRecordingRunner(ISSUES_BY_NUMBER_JSON.map(completed))
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { tickets } = await loader.loadTicketsByNumbers([503, 504])

    expect(calls).toHaveLength(2)
    expect(tickets.map((ticket) => ticket.milestoneTitle)).toStrictEqual([
      undefined,
      'software-factory-ux',
    ])
  })

  it('loads the open tickets of the whole repository', async () => {
    const { runner, calls } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { tickets } = await loader.loadOpenTickets()

    expect(tickets.map((ticket) => ticket.number)).toStrictEqual([501])
    expect(calls[0]).not.toContain('--milestone')
  })

  it('maps pull request lifecycle states from GitHub CLI output', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.state)).toStrictEqual([
      'open',
      'merged',
      'closed',
    ])
  })

  it('maps review decisions across pull requests from GitHub CLI output', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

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
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests[0]?.reviewDecision).toBe('review-required')
    expect(changeRequests[0]?.linkedTicketNumbers).toStrictEqual([])
  })

  it('keeps only the change requests that close one of the given tickets', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadChangeRequestsForTickets([504, 999])

    expect(changeRequests.map((changeRequest) => changeRequest.number)).toStrictEqual([598])
  })

  it('leaves gh alone when no ticket numbers are given', async () => {
    const { runner, calls } = createRecordingRunner([])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadChangeRequestsForTickets([])

    expect(changeRequests).toStrictEqual([])
    expect(calls).toStrictEqual([])
  })

  it('reports the tracker as unavailable when gh cannot answer', async () => {
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'gh: command not found' },
    ])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    await expect(loader.loadTicketsByMilestone('software-factory-ux')).rejects.toThrow(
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
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    await expect(loader.loadTicketsByNumbers([503])).rejects.toThrow(IssueTrackerUnavailableError)
    await expect(loader.loadOpenTickets()).rejects.toThrow(IssueTrackerUnavailableError)
    await expect(loader.loadOpenChangeRequests()).rejects.toThrow(IssueTrackerUnavailableError)
    await expect(loader.loadChangeRequestsForTickets([503])).rejects.toThrow(
      IssueTrackerUnavailableError,
    )
  })

  it('passes an unexpected failure on unchanged', async () => {
    const failure = new UnexpectedGitHubFailureError('the disk caught fire')
    const client = new GitHubCliClient({
      async runGhCommand(): Promise<GitHubCommandOutput> {
        throw failure
      },
    })
    const loader = new GitHubCliIssueTrackerLoader(client)

    await expect(loader.loadTicketsByMilestone('software-factory-ux')).rejects.toBe(failure)
  })
})
