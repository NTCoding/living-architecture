import { describe, expect, it } from 'vitest'
import { GitHubCliClient } from './github-cli-client'
import { GitHubCliUnavailableError } from './github-cli-error'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-cli-model'

const ISSUE_LIST_JSON = JSON.stringify([
  {
    number: 501,
    title: 'Living CAD shell',
    state: 'CLOSED',
    url: 'https://github.com/NTCoding/living-architecture/issues/501',
    labels: [{ name: 'software-factory' }],
    assignees: [],
    milestone: { title: 'software-factory-ux' },
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
])

const ISSUE_JSON = JSON.stringify({
  number: 503,
  title: 'Hybrid Markdown canvas',
  state: 'OPEN',
  url: 'https://github.com/NTCoding/living-architecture/issues/503',
  labels: [],
  assignees: [],
  milestone: null,
  updatedAt: '2026-11-28T10:00:00.000Z',
})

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
])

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

describe('GitHubCliClient', () => {
  it('lists the issues of a milestone with the fields the tracker needs', async () => {
    const { runner, calls } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const client = new GitHubCliClient(runner)

    const issues = await client.listIssuesByMilestone('software-factory-ux')

    expect(issues).toHaveLength(1)
    expect(issues[0]?.state).toBe('CLOSED')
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
        'number,title,state,url,labels,assignees,milestone,updatedAt',
      ],
    ])
  })

  it('lists the open issues of the whole repository', async () => {
    const { runner, calls } = createRecordingRunner([completed(ISSUE_LIST_JSON)])

    expect(await new GitHubCliClient(runner).listOpenIssues()).toHaveLength(1)
    expect(calls[0]?.slice(0, 4)).toStrictEqual(['issue', 'list', '--state', 'open'])
  })

  it('assigns an issue to the person that gh is signed in as', async () => {
    const { runner, calls } = createRecordingRunner([completed('')])

    await new GitHubCliClient(runner).assignIssueToMe(503)

    expect(calls).toStrictEqual([['issue', 'edit', '503', '--add-assignee', '@me']])
  })

  it('reads the issues again after it assigned one', async () => {
    const { runner, calls } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed(''),
      completed(ISSUE_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner)

    await client.listOpenIssues()
    await client.assignIssueToMe(503)
    await client.listOpenIssues()

    expect(calls).toHaveLength(3)
  })

  it('reads one issue by number', async () => {
    const { runner, calls } = createRecordingRunner([completed(ISSUE_JSON)])
    const client = new GitHubCliClient(runner)

    const issue = await client.getIssue(503)

    expect(issue.number).toBe(503)
    expect(issue.milestone).toBeNull()
    expect(calls).toStrictEqual([
      [
        'issue',
        'view',
        '503',
        '--json',
        'number,title,state,url,labels,assignees,milestone,updatedAt',
      ],
    ])
  })

  it('lists pull requests for the requested state', async () => {
    const { runner, calls } = createRecordingRunner([
      completed(PULL_REQUEST_LIST_JSON),
      completed(PULL_REQUEST_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner)

    await client.listPullRequests('open')
    await client.listPullRequests('all')

    expect(calls.map((args) => args.join(' '))).toStrictEqual([
      'pr list --state open --limit 500 --json number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt',
      'pr list --state all --limit 500 --json number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt',
    ])
  })

  it('answers from the cache while the 30 second window is open', async () => {
    const clock = { milliseconds: 1_000 }
    const { runner, calls } = createRecordingRunner([completed(ISSUE_LIST_JSON)])
    const client = new GitHubCliClient(runner, { now: () => clock.milliseconds })

    await client.listIssuesByMilestone('software-factory-ux')
    clock.milliseconds = 30_999
    await client.listIssuesByMilestone('software-factory-ux')

    expect(calls).toHaveLength(1)
  })

  it('runs gh again once the cache window has passed', async () => {
    const clock = { milliseconds: 1_000 }
    const { runner, calls } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed(ISSUE_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner, { now: () => clock.milliseconds })

    await client.listIssuesByMilestone('software-factory-ux')
    clock.milliseconds = 31_000
    await client.listIssuesByMilestone('software-factory-ux')

    expect(calls).toHaveLength(2)
  })

  it('honours a cache window other than the default', async () => {
    const clock = { milliseconds: 1_000 }
    const { runner, calls } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed(ISSUE_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner, {
      cacheTtlMilliseconds: 5_000,
      now: () => clock.milliseconds,
    })

    await client.listIssuesByMilestone('software-factory-ux')
    clock.milliseconds = 6_000
    await client.listIssuesByMilestone('software-factory-ux')

    expect(calls).toHaveLength(2)
  })

  it('runs gh once for callers that arrive while the answer is on its way', async () => {
    const { runner, calls } = createRecordingRunner([completed(PULL_REQUEST_LIST_JSON)])
    const client = new GitHubCliClient(runner)

    const [first, second, third] = await Promise.all([
      client.listPullRequests('all'),
      client.listPullRequests('all'),
      client.listPullRequests('all'),
    ])

    expect(calls).toHaveLength(1)
    expect(second).toStrictEqual(first)
    expect(third).toStrictEqual(first)
  })

  it('reads again for the next caller once the shared read has failed', async () => {
    const { runner, calls } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'gh: rate limited' },
      completed(PULL_REQUEST_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner)

    await expect(client.listPullRequests('all')).rejects.toThrow('gh: rate limited')
    const changeRequests = await client.listPullRequests('all')

    expect(changeRequests).toHaveLength(1)
    expect(calls).toHaveLength(2)
  })

  it('runs gh again after a manual refresh', async () => {
    const { runner, calls } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed(ISSUE_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner)

    await client.listIssuesByMilestone('software-factory-ux')
    client.refresh()
    await client.listIssuesByMilestone('software-factory-ux')

    expect(calls).toHaveLength(2)
  })

  it('reports a non-zero exit as unavailable, with the words gh printed', async () => {
    const { runner } = createRecordingRunner([
      { exitCode: 4, stdout: '', stderr: 'gh: Not logged in to any GitHub hosts.\n' },
    ])
    const client = new GitHubCliClient(runner)

    await expect(client.listIssuesByMilestone('software-factory-ux')).rejects.toThrow(
      "'gh issue list --milestone software-factory-ux --state all --limit 500 --json number,title,state,url,labels,assignees,milestone,updatedAt' exited with 4: gh: Not logged in to any GitHub hosts.",
    )
  })

  it('reports a failed command that printed nothing on its error stream', async () => {
    const { runner } = createRecordingRunner([{ exitCode: 127, stdout: '', stderr: '' }])
    const client = new GitHubCliClient(runner)

    await expect(client.getIssue(503)).rejects.toThrow('exited with 127: no output')
  })

  it('reports output that is not JSON as unavailable', async () => {
    const { runner } = createRecordingRunner([completed('not json')])
    const client = new GitHubCliClient(runner)

    await expect(client.listPullRequests('open')).rejects.toThrow(
      "'gh pr list --state open --limit 500 --json number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt' did not return JSON.",
    )
  })

  it('reports a shape the app does not understand as unavailable', async () => {
    const { runner } = createRecordingRunner([completed(JSON.stringify([{ number: '501' }]))])
    const client = new GitHubCliClient(runner)

    const failure = await client.listIssuesByMilestone('software-factory-ux').then(
      (): null => null,
      (thrown: unknown): unknown => thrown,
    )

    expect(failure).toBeInstanceOf(GitHubCliUnavailableError)
    expect(String(failure)).toContain(
      "'gh issue list' returned a shape this app does not understand",
    )
  })

  it('creates an issue then reads back the record from its printed URL', async () => {
    const { runner, calls } = createRecordingRunner([
      completed('https://github.com/NTCoding/living-architecture/issues/503\n'),
      completed(ISSUE_JSON),
    ])
    const client = new GitHubCliClient(runner)

    const created = await client.createIssue({
      title: 'D1.1: Build the store',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory', 'm1'],
    })

    expect(created.number).toBe(503)
    expect(calls).toStrictEqual([
      [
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
      ],
      [
        'issue',
        'view',
        '503',
        '--json',
        'number,title,state,url,labels,assignees,milestone,updatedAt',
      ],
    ])
    expect(calls).toHaveLength(2)
  })

  it('drops the cached reads so the new issue is visible straight away', async () => {
    const { runner } = createRecordingRunner([
      completed(ISSUE_LIST_JSON),
      completed('https://github.com/NTCoding/living-architecture/issues/503'),
      completed(ISSUE_JSON),
      completed(ISSUE_LIST_JSON),
    ])
    const client = new GitHubCliClient(runner)

    await client.listIssuesByMilestone('software-factory-ux')
    await client.createIssue({
      title: 'D1.1: Build the store',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory'],
    })

    await expect(client.listIssuesByMilestone('software-factory-ux')).resolves.toHaveLength(1)
  })

  it('reports a failed create as unavailable', async () => {
    const { runner } = createRecordingRunner([{ exitCode: 1, stdout: '', stderr: 'boom' }])
    const client = new GitHubCliClient(runner)

    await expect(
      client.createIssue({
        title: 'D1.1: Build the store',
        body: 'Deliverable D1.1 of milestone M1.',
        milestoneTitle: 'software-factory-ux',
        labels: ['factory'],
      }),
    ).rejects.toThrow("'gh issue create --title D1.1: Build the store")
  })

  it('reports a create whose output holds no issue URL as unavailable', async () => {
    const { runner } = createRecordingRunner([completed('opened an issue\n')])
    const client = new GitHubCliClient(runner)

    const failure = await client
      .createIssue({
        title: 'D1.1: Build the store',
        body: 'Deliverable D1.1 of milestone M1.',
        milestoneTitle: 'software-factory-ux',
        labels: ['factory'],
      })
      .then(
        (): null => null,
        (thrown: unknown): unknown => thrown,
      )

    expect(failure).toBeInstanceOf(GitHubCliUnavailableError)
    expect(String(failure)).toContain(
      'did not print the URL of the issue it created: opened an issue',
    )
  })

  it('reports an empty create output as unavailable', async () => {
    const { runner } = createRecordingRunner([completed('')])
    const client = new GitHubCliClient(runner)

    await expect(
      client.createIssue({
        title: 'D1.1: Build the store',
        body: 'Deliverable D1.1 of milestone M1.',
        milestoneTitle: 'software-factory-ux',
        labels: ['factory'],
      }),
    ).rejects.toThrow('did not print the URL of the issue it created: no output')
  })
})
