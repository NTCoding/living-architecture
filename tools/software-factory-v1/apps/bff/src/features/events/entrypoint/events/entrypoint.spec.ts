import { afterEach, describe, expect, it } from 'vitest'
import { FactoryChangeWatcher } from '../../../../infra/external-clients/factory-changes/factory-change-watcher'
import { streamFactoryEvents } from './entrypoint'

const openWatchers: FactoryChangeWatcher[] = []

afterEach(() => {
  const watcher = openWatchers.pop()
  if (watcher === undefined) {
    return
  }
  watcher.stop()
})

function createWatcher(): { readonly watcher: FactoryChangeWatcher; readonly change: () => void } {
  const listeners: (() => void)[] = []
  const watcher = new FactoryChangeWatcher(
    { planningDirectory: '/planning', telemetryDatabasePath: '/telemetry.db' },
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
  it('writes every change to the stream until the stream aborts', async () => {
    const subject = createWatcher()
    const written: string[] = []
    const aborts: (() => void)[] = []

    const completed = streamFactoryEvents(
      subject.watcher,
      (change) => written.push(change),
      (onAbort) => aborts.push(onAbort),
    )
    subject.change()
    aborts.forEach((onAbort) => {
      onAbort()
    })
    await completed

    expect(written).toStrictEqual(['planning-changed'])
    expect(aborts).toHaveLength(2)
  })
})
