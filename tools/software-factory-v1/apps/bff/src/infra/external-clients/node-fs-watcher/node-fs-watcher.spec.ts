import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NodeFsWatcher } from './node-fs-watcher'

const BURST_MILLISECONDS = 50

const directories: string[] = []

function createDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'node-fs-watch-'))
  directories.push(directory)
  return directory
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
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
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    expect(subject.changes).toStrictEqual(['directory-changed'])
    subject.watcher.stop()
  })

  it('reports a burst of directory changes once', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()

    subject.triggerDirectoryChange()
    subject.triggerDirectoryChange()
    subject.triggerDirectoryChange()
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    expect(subject.changes).toStrictEqual(['directory-changed'])
    subject.watcher.stop()
  })

  it('reports a directory change that follows an earlier burst', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()
    subject.triggerDirectoryChange()
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    subject.triggerDirectoryChange()
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    expect(subject.changes).toStrictEqual(['directory-changed', 'directory-changed'])
    subject.watcher.stop()
  })

  it('reports nothing when it stops before the burst ends', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()

    subject.triggerDirectoryChange()
    subject.watcher.stop()
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    expect(subject.changes).toStrictEqual([])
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
    vi.advanceTimersByTime(BURST_MILLISECONDS)
    subject.watcher.stop()
    subject.watcher.stop()

    expect(subject.changes).toStrictEqual(['directory-changed'])
  })

  it('stops listening when a subscription is removed', () => {
    const subject = createFakeWatcher([1])
    const received: string[] = []
    const unsubscribe = subject.watcher.subscribe((event) => received.push(event))
    unsubscribe()
    subject.watcher.start()

    subject.triggerDirectoryChange()
    vi.advanceTimersByTime(BURST_MILLISECONDS)
    subject.watcher.stop()

    expect(received).toStrictEqual([])
  })

  it('publishes directory-changed directly when notified of a directory mutation', () => {
    const subject = createFakeWatcher([1])

    subject.watcher.notifyDirectoryChanged()

    expect(subject.changes).toStrictEqual(['directory-changed'])
  })
})
