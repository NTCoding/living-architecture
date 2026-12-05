import { afterEach, describe, expect, it, vi } from 'vitest'
import { GitHubCliClient } from './github-cli-client'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-cli-model'

const INTERVAL_MILLISECONDS = 60_000

const FIRST_PULL_REQUESTS_JSON = JSON.stringify([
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

const UPDATED_PULL_REQUESTS_JSON = JSON.stringify([
  {
    number: 600,
    title: 'Software Factory v1',
    state: 'MERGED',
    isDraft: false,
    url: 'https://github.com/NTCoding/living-architecture/pull/600',
    reviewDecision: 'APPROVED',
    closingIssuesReferences: [{ number: 501 }],
    updatedAt: '2026-11-29T09:05:00.000Z',
  },
])

function completed(stdout: string): GitHubCommandOutput {
  return { exitCode: 0, stdout, stderr: '' }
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
        return pending.shift() ?? { exitCode: 1, stdout: '', stderr: 'boom' }
      },
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('GitHubCliClient pull request cache warming', () => {
  it('populates the pull request cache on start so listPullRequests hits cache', async () => {
    const { runner, calls } = createRecordingRunner([completed(FIRST_PULL_REQUESTS_JSON)])
    const client = new GitHubCliClient(runner, { cacheTtlMilliseconds: 120_000 })

    client.startPullRequestCacheWarming({ intervalMilliseconds: INTERVAL_MILLISECONDS })
    await vi.waitFor(() => {
      expect(calls).toHaveLength(1)
    })

    const pullRequests = await client.listPullRequests('all')

    expect(pullRequests[0]?.state).toBe('OPEN')
    expect(calls).toHaveLength(1)
    client.stopPullRequestCacheWarming()
  })

  it('refreshes the cache on every interval even when cache TTL is still active', async () => {
    vi.useFakeTimers()
    const { runner, calls } = createRecordingRunner([
      completed(FIRST_PULL_REQUESTS_JSON),
      completed(UPDATED_PULL_REQUESTS_JSON),
    ])
    const client = new GitHubCliClient(runner, { cacheTtlMilliseconds: 120_000 })

    client.startPullRequestCacheWarming({ intervalMilliseconds: INTERVAL_MILLISECONDS })
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)

    const pullRequests = await client.listPullRequests('all')

    expect(calls).toHaveLength(2)
    expect(pullRequests[0]?.state).toBe('MERGED')
    client.stopPullRequestCacheWarming()
  })

  it('ignores duplicate starts after initial timer setup', async () => {
    vi.useFakeTimers()
    const { runner, calls } = createRecordingRunner([
      completed(FIRST_PULL_REQUESTS_JSON),
      completed(UPDATED_PULL_REQUESTS_JSON),
    ])
    const client = new GitHubCliClient(runner)

    client.startPullRequestCacheWarming({ intervalMilliseconds: INTERVAL_MILLISECONDS })
    client.startPullRequestCacheWarming({ intervalMilliseconds: INTERVAL_MILLISECONDS })
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)
    client.stopPullRequestCacheWarming()

    expect(calls).toHaveLength(2)
  })

  it('halts interval refreshes once stopPullRequestCacheWarming is called', async () => {
    vi.useFakeTimers()
    const { runner, calls } = createRecordingRunner([
      completed(FIRST_PULL_REQUESTS_JSON),
      completed(UPDATED_PULL_REQUESTS_JSON),
    ])
    const client = new GitHubCliClient(runner)

    client.stopPullRequestCacheWarming()
    client.startPullRequestCacheWarming({ intervalMilliseconds: INTERVAL_MILLISECONDS })
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)
    client.stopPullRequestCacheWarming()
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)

    expect(calls).toHaveLength(2)
  })

  it('forwards refresh failures to reportFailure without cancelling future ticks', async () => {
    vi.useFakeTimers()
    const reported: unknown[] = []
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'offline' },
      completed(UPDATED_PULL_REQUESTS_JSON),
    ])
    const client = new GitHubCliClient(runner)

    client.startPullRequestCacheWarming({
      intervalMilliseconds: INTERVAL_MILLISECONDS,
      reportFailure: (error) => reported.push(error),
    })
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)

    expect(reported).toHaveLength(1)
    expect((await client.listPullRequests('all'))[0]?.state).toBe('MERGED')
    client.stopPullRequestCacheWarming()
  })

  it('reports failed refreshes on stderr when started with default options', async () => {
    const reportFailureSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { runner } = createRecordingRunner([{ exitCode: 1, stdout: '', stderr: 'offline' }])
    const client = new GitHubCliClient(runner)

    client.startPullRequestCacheWarming()
    await vi.waitFor(() => {
      expect(reportFailureSpy).toHaveBeenCalledTimes(1)
    })

    expect(String(reportFailureSpy.mock.calls[0]?.[0])).toContain('exited with 1: offline')
    client.stopPullRequestCacheWarming()
    reportFailureSpy.mockRestore()
  })
})
