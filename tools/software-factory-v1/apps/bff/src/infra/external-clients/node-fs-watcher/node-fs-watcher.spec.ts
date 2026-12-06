import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { NodeFsWatcher } from './node-fs-watcher'

const directories: string[] = []

function createDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'node-fs-watch-'))
  directories.push(directory)
  return directory
}

afterEach(() => {
  const directory = directories.pop()
  if (directory === undefined) {
    return
  }
  rmSync(directory, { recursive: true, force: true })
})

function createFakeWatcher(stamps: readonly (number | null)[]): {
  readonly watcher: NodeFsWatcher
  readonly changes: string[]
  readonly triggerDirectoryChange: () => void
} {
  const changes: string[] = []
  const directoryListeners: (() => void)[] = []
  const watcher = new NodeFsWatcher(
    { directoryPath: '/watched-dir', polledFilePath: '/polled.db' },
    {
      watchDirectory: (_directory, onChange) => {
        directoryListeners.push(onChange)
        return { close: () => undefined }
      },
      readModificationTime: () => stamps[0] ?? null,
    },
  )
  watcher.subscribe((event) => {
    changes.push(event)
  })
  return {
    watcher,
    changes,
    triggerDirectoryChange: () => {
      directoryListeners.forEach((listener) => {
        listener()
      })
    },
  }
}

describe('NodeFsWatcher', () => {
  it('reports a directory change when the watched directory changes', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()

    subject.triggerDirectoryChange()

    expect(subject.changes).toStrictEqual(['directory-changed'])
    subject.watcher.stop()
  })

  it('reports a file change when the polled file modification time changes', () => {
    const changes: string[] = []
    const directory = createDirectory()
    const polledFilePath = path.join(directory, 'mastra.db')
    const watcher = new NodeFsWatcher({
      directoryPath: directory,
      polledFilePath,
    })
    watcher.subscribe((event) => changes.push(event))
    watcher.start()

    writeFileSync(polledFilePath, 'telemetry')
    watcher.checkPolledFile()

    expect(changes).toStrictEqual(['file-changed'])
    watcher.stop()
  })

  it('reports nothing when the polled file modification time is unchanged', () => {
    const subject = createFakeWatcher([7])
    subject.watcher.start()

    subject.watcher.checkPolledFile()

    expect(subject.changes).toStrictEqual([])
    subject.watcher.stop()
  })

  it('watches a directory that does not exist without failing', () => {
    const watcher = new NodeFsWatcher({
      directoryPath: path.join(createDirectory(), 'missing'),
      polledFilePath: path.join(createDirectory(), 'missing.db'),
    })

    watcher.start()

    expect(() => {
      watcher.stop()
    }).not.toThrow()
  })

  it('ignores repeated start or stop calls without duplicating listener events', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()
    subject.watcher.start()

    subject.triggerDirectoryChange()
    subject.watcher.stop()
    subject.watcher.stop()

    expect(subject.changes).toStrictEqual(['directory-changed'])
  })

  it('stops listening when a subscription is removed', () => {
    const subject = createFakeWatcher([1])
    const received: string[] = []
    const unsubscribe = subject.watcher.subscribe((event) => received.push(event))
    unsubscribe()

    subject.triggerDirectoryChange()

    expect(received).toStrictEqual([])
  })

  it('publishes directory-changed directly when notified of a directory mutation', () => {
    const subject = createFakeWatcher([1])

    subject.watcher.notifyDirectoryChanged()

    expect(subject.changes).toStrictEqual(['directory-changed'])
  })
})
