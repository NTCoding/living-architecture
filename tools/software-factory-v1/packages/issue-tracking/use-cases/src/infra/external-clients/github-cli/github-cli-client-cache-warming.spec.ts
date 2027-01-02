import { afterEach, describe, expect, it, vi } from 'vitest'
import { GitHubCliClient } from './github-cli-client'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-command'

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

describe('GitHubCliClient.startPullRequestCacheWarming', () => {
  it('fills the cache with the pull requests when the warming starts', async () => {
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

  it('refreshes the cache on every interval before the cached pull requests expire', async () => {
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

  it('refreshes once for each interval when the warming is started twice', async () => {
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

  it('refreshes no more once the warming is stopped', async () => {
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

  it('reports a refresh that fails', async () => {
    vi.useFakeTimers()
    const reported: unknown[] = []
    const { runner } = createRecordingRunner([{ exitCode: 1, stdout: '', stderr: 'offline' }])
    const client = new GitHubCliClient(runner)

    client.startPullRequestCacheWarming({
      intervalMilliseconds: INTERVAL_MILLISECONDS,
      reportFailure: (error) => reported.push(error),
    })
    await vi.advanceTimersByTimeAsync(0)
    client.stopPullRequestCacheWarming()

    expect(reported.map(String)).toStrictEqual([expect.stringContaining('offline')])
  })

  it('refreshes again after a refresh that failed', async () => {
    vi.useFakeTimers()
    const { runner } = createRecordingRunner([
      { exitCode: 1, stdout: '', stderr: 'offline' },
      completed(UPDATED_PULL_REQUESTS_JSON),
    ])
    const client = new GitHubCliClient(runner)

    client.startPullRequestCacheWarming({
      intervalMilliseconds: INTERVAL_MILLISECONDS,
      reportFailure: () => undefined,
    })
    await vi.advanceTimersByTimeAsync(INTERVAL_MILLISECONDS)
    client.stopPullRequestCacheWarming()

    expect((await client.listPullRequests('all'))[0]?.state).toBe('MERGED')
  })

  it('prints a refresh that fails on stderr when no reportFailure is given', async () => {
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
