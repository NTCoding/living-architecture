import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { GitHubCliClient } from '../../../../infra/external-clients/github-cli/github-cli-client'
import type {
  GitHubCommandOutput,
  GitHubCommandRunner,
} from '../../../../infra/external-clients/github-cli/github-command'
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

  it('loads one ticket for each issue number', async () => {
    const { runner } = createRecordingRunner(ISSUES_BY_NUMBER_JSON.map(completed))
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { tickets } = await loader.loadTicketsByNumbers([503, 504])

    expect(tickets.map((ticket) => ticket.number)).toStrictEqual([503, 504])
  })

  it('leaves out the milestone title of an issue without a milestone', async () => {
    const { runner } = createRecordingRunner(ISSUES_BY_NUMBER_JSON.map(completed))
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { tickets } = await loader.loadTicketsByNumbers([503, 504])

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

  it('maps the states OPEN, MERGED and CLOSED of a pull request', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.state)).toStrictEqual([
      'open',
      'merged',
      'closed',
    ])
  })

  it('reports the pull requests that are still a draft', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.isDraft)).toStrictEqual([
      true,
      false,
      false,
    ])
  })

  it('links a pull request to the issues it closes', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests.map((changeRequest) => changeRequest.linkedTicketNumbers)).toStrictEqual([
      [501],
      [504],
      [503],
    ])
  })

  it('maps an empty review decision to undefined', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadOpenChangeRequests()

    expect(changeRequests[0]?.reviewDecision).toBeUndefined()
  })

  it.each([
    { githubDecision: 'APPROVED', reviewDecision: 'approved' },
    { githubDecision: 'CHANGES_REQUESTED', reviewDecision: 'changes-requested' },
    { githubDecision: 'REVIEW_REQUIRED', reviewDecision: 'review-required' },
  ])(
    'maps the review decision $githubDecision to $reviewDecision',
    async ({ githubDecision, reviewDecision }) => {
      const { runner } = createRecordingRunner([
        completed(
          JSON.stringify([
            {
              number: 601,
              title: 'Awaiting review',
              state: 'OPEN',
              isDraft: false,
              url: 'https://github.com/NTCoding/living-architecture/pull/601',
              reviewDecision: githubDecision,
              closingIssuesReferences: [],
              updatedAt: '2026-11-29T10:00:00.000Z',
            },
          ]),
        ),
      ])
      const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

      const { changeRequests } = await loader.loadOpenChangeRequests()

      expect(changeRequests[0]?.reviewDecision).toBe(reviewDecision)
    },
  )

  it('keeps only the change requests that close one of the given tickets', async () => {
    const { runner } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadChangeRequestsForTickets([504, 999])

    expect(changeRequests.map((changeRequest) => changeRequest.number)).toStrictEqual([598])
  })

  it('runs no gh command when no ticket numbers are given', async () => {
    const { runner, calls } = createRecordingRunner([])
    const loader = new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))

    const { changeRequests } = await loader.loadChangeRequestsForTickets([])

    expect(changeRequests).toStrictEqual([])
    expect(calls).toStrictEqual([])
  })

  it.each([
    {
      read: 'loadTicketsByMilestone',
      load: (loader: GitHubCliIssueTrackerLoader) =>
        loader.loadTicketsByMilestone('software-factory-ux'),
    },
    {
      read: 'loadTicketsByNumbers',
      load: (loader: GitHubCliIssueTrackerLoader) => loader.loadTicketsByNumbers([503]),
    },
    {
      read: 'loadOpenTickets',
      load: (loader: GitHubCliIssueTrackerLoader) => loader.loadOpenTickets(),
    },
    {
      read: 'loadOpenChangeRequests',
      load: (loader: GitHubCliIssueTrackerLoader) => loader.loadOpenChangeRequests(),
    },
    {
      read: 'loadChangeRequestsForTickets',
      load: (loader: GitHubCliIssueTrackerLoader) => loader.loadChangeRequestsForTickets([503]),
    },
  ])('throws IssueTrackerUnavailableError from $read when gh fails', async ({ load }) => {
    const { runner } = createRecordingRunner([{ exitCode: 1, stdout: '', stderr: 'offline' }])

    await expect(
      load(new GitHubCliIssueTrackerLoader(new GitHubCliClient(runner))),
    ).rejects.toThrow(IssueTrackerUnavailableError)
  })

  it("throws the original error of a failure that gh didn't report", async () => {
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
