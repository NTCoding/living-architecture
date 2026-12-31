import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NodeFsWatcher } from '../../../../infra/external-clients/node-fs-watcher/node-fs-watcher'
import { streamFactoryEvents } from './entrypoint'

const openWatchers: NodeFsWatcher[] = []

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  const watcher = openWatchers.pop()
  if (watcher === undefined) {
    return
  }
  watcher.stop()
})

function createWatcher(): { readonly watcher: NodeFsWatcher; readonly change: () => void } {
  const listeners: (() => void)[] = []
  const watcher = new NodeFsWatcher(
    { directoryPath: '/planning', polledFilePaths: ['/telemetry.db'] },
    {
      watchDirectory: (_directory, onChange) => {
        listeners.push(onChange)
        return { close: () => undefined }
      },
      readModificationTime: () => 1,
    },
  )
  watcher.start()
  openWatchers.push(watcher)
  return {
    watcher,
    change: () => {
      listeners.forEach((listener) => {
        listener()
      })
    },
  }
}

describe('streamFactoryEvents', () => {
  it('writes planning-changed to the stream when the planning directory changes', () => {
    const subject = createWatcher()
    const written: string[] = []
    void streamFactoryEvents(
      subject.watcher,
      (change) => written.push(change),
      () => undefined,
    )

    subject.change()
    vi.advanceTimersByTime(50)

    expect(written).toStrictEqual(['planning-changed'])
  })

  it('ends once the stream aborts', async () => {
    const subject = createWatcher()
    const aborts: (() => void)[] = []
    const completed = streamFactoryEvents(
      subject.watcher,
      () => undefined,
      (onAbort) => aborts.push(onAbort),
    )

    aborts.forEach((onAbort) => {
      onAbort()
    })

    await expect(completed).resolves.toBeUndefined()
    expect(aborts).toHaveLength(2)
  })

  it('writes nothing after the stream aborts', async () => {
    const subject = createWatcher()
    const written: string[] = []
    const aborts: (() => void)[] = []
    const completed = streamFactoryEvents(
      subject.watcher,
      (change) => written.push(change),
      (onAbort) => aborts.push(onAbort),
    )
    aborts.forEach((onAbort) => {
      onAbort()
    })
    await completed

    subject.change()
    vi.advanceTimersByTime(50)

    expect(written).toStrictEqual([])
  })
})
