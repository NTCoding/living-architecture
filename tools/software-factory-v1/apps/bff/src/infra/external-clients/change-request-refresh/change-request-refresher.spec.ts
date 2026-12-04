import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChangeRequestRefresher } from './change-request-refresher'

const REFRESH_INTERVAL_MILLISECONDS = 60_000

const CHANGE_REQUEST: ChangeRequest = {
  number: 600,
  title: 'Software Factory v1',
  state: 'open',
  isDraft: false,
  url: 'https://github.com/NTCoding/living-architecture/pull/600',
  linkedTicketNumbers: [501],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

interface RecordingSource {
  readonly readAllChangeRequests: () => Promise<readonly ChangeRequest[]>
  readonly reads: () => number
}

class GitHubNotLoggedInError extends Error {
  constructor() {
    super('gh: Not logged in to any GitHub hosts.')
    this.name = 'GitHubNotLoggedInError'
  }
}

function createRecordingSource(): RecordingSource {
  const reads: (readonly ChangeRequest[])[] = []
  return {
    reads: () => reads.length,
    readAllChangeRequests: async () => {
      reads.push([CHANGE_REQUEST])
      return [CHANGE_REQUEST]
    },
  }
}

function createRefresher(
  source: RecordingSource,
  reportFailure: (error: unknown) => void = () => undefined,
): ChangeRequestRefresher {
  return new ChangeRequestRefresher(source, {
    intervalMilliseconds: REFRESH_INTERVAL_MILLISECONDS,
    reportFailure,
  })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ChangeRequestRefresher', () => {
  it('reads the change requests as soon as it starts', async () => {
    const source = createRecordingSource()
    const refresher = createRefresher(source)

    refresher.start()
    await vi.waitFor(() => {
      expect(source.reads()).toBe(1)
    })

    refresher.stop()
  })

  it('reads the change requests again on every interval', async () => {
    vi.useFakeTimers()
    const source = createRecordingSource()
    const refresher = createRefresher(source)

    refresher.start()
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)

    expect(source.reads()).toBe(3)
    refresher.stop()
  })

  it('stops reading once it is stopped', async () => {
    vi.useFakeTimers()
    const source = createRecordingSource()
    const refresher = createRefresher(source)

    refresher.start()
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)
    refresher.stop()
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)

    expect(source.reads()).toBe(2)
  })

  it('starts one interval however often it is started', async () => {
    vi.useFakeTimers()
    const source = createRecordingSource()
    const refresher = createRefresher(source)

    refresher.start()
    refresher.start()
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)

    expect(source.reads()).toBe(2)
    refresher.stop()
  })

  it('does nothing when it is stopped before it is ever started', () => {
    const source = createRecordingSource()
    const refresher = createRefresher(source)

    refresher.stop()

    expect(source.reads()).toBe(0)
  })

  it('reports a failed read and keeps the next interval coming', async () => {
    vi.useFakeTimers()
    const reported: unknown[] = []
    const reads: number[] = []
    const refresher = new ChangeRequestRefresher(
      {
        readAllChangeRequests: async () => {
          reads.push(0)
          throw new GitHubNotLoggedInError()
        },
      },
      {
        intervalMilliseconds: REFRESH_INTERVAL_MILLISECONDS,
        reportFailure: (error) => reported.push(error),
      },
    )

    refresher.start()
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MILLISECONDS)

    expect(reported.map((error) => String(error))).toStrictEqual([
      'GitHubNotLoggedInError: gh: Not logged in to any GitHub hosts.',
      'GitHubNotLoggedInError: gh: Not logged in to any GitHub hosts.',
    ])
    expect(reads).toHaveLength(2)
    refresher.stop()
  })

  it('reports a failed read on the error stream when no reporter is given', async () => {
    const reportFailureSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const refresher = new ChangeRequestRefresher(
      {
        readAllChangeRequests: async () => {
          throw new GitHubNotLoggedInError()
        },
      },
      { intervalMilliseconds: REFRESH_INTERVAL_MILLISECONDS },
    )

    refresher.start()
    await vi.waitFor(() => {
      expect(reportFailureSpy).toHaveBeenCalledTimes(1)
    })

    expect(String(reportFailureSpy.mock.calls[0]?.[0])).toBe(
      'GitHubNotLoggedInError: gh: Not logged in to any GitHub hosts.',
    )
    refresher.stop()
    reportFailureSpy.mockRestore()
  })
})
