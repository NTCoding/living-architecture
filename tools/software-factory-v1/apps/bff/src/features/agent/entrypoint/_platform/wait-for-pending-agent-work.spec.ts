import { describe, expect, it } from 'vitest'
import { NodeFsWatcher } from '../../../../infra/external-clients/node-fs-watcher/node-fs-watcher'
import { waitForPendingAgentWork } from './wait-for-pending-agent-work'

class WaitFailureError extends Error {
  constructor() {
    super('wait failure')
    this.name = 'WaitFailureError'
  }
}

function createWatcher(): NodeFsWatcher {
  return new NodeFsWatcher(
    { directoryPath: '/planning', polledFilePaths: ['/telemetry.db'] },
    {
      watchDirectory: () => ({ close: () => undefined }),
      readModificationTime: () => null,
    },
  )
}

describe('waitForPendingAgentWork', () => {
  it('returns the status aborted when the request was already aborted', async () => {
    const aborted = new AbortController()
    aborted.abort()

    const outcome = await waitForPendingAgentWork({
      readPendingWork: async () => [],
      watcher: createWatcher(),
      timeoutMs: undefined,
      signal: aborted.signal,
    })

    expect(outcome).toStrictEqual({ status: 'aborted', items: [] })
  })

  it('reads the pending work again when the directory changes during a read', async () => {
    const watcher = createWatcher()
    const poll = { calls: 0 }

    const outcome = await waitForPendingAgentWork({
      readPendingWork: async () => {
        poll.calls += 1
        if (poll.calls === 2) {
          watcher.notifyDirectoryChanged()
        }
        return poll.calls >= 3 ? ['ready'] : []
      },
      watcher,
      timeoutMs: undefined,
      signal: new AbortController().signal,
    })

    expect(outcome).toStrictEqual({ status: 'work-available', items: ['ready'] })
  })

  it('rejects with the error of a read that fails while the agent waits', async () => {
    const poll = { calls: 0 }

    const outcome = waitForPendingAgentWork({
      readPendingWork: async () => {
        poll.calls += 1
        if (poll.calls >= 2) {
          throw new WaitFailureError()
        }
        return []
      },
      watcher: createWatcher(),
      timeoutMs: undefined,
      signal: new AbortController().signal,
    })

    await expect(outcome).rejects.toThrow(WaitFailureError)
  })
})
