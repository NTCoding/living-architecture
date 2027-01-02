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
    { directoryPath: '/watched-dir', polledFilePaths: ['/polled.db'] },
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

  it.each(['mastra.db', 'mastra.db-wal'])(
    'reports a file change when the modification time of %s changes',
    (changedFile) => {
      const changes: string[] = []
      const directory = createDirectory()
      const watcher = new NodeFsWatcher({
        directoryPath: directory,
        polledFilePaths: ['mastra.db', 'mastra.db-wal'].map((file) => path.join(directory, file)),
      })
      watcher.subscribe((event) => changes.push(event))
      watcher.start()

      writeFileSync(path.join(directory, changedFile), 'telemetry')
      watcher.checkPolledFiles()

      expect(changes).toStrictEqual(['file-changed'])
      watcher.stop()
    },
  )

  it('reports a file change when the polled state changes', () => {
    const changes: string[] = []
    const readPolledState = vi.fn<() => string>().mockReturnValueOnce('501')
    const watcher = new NodeFsWatcher({
      directoryPath: createDirectory(),
      polledFilePaths: [],
      readPolledState,
    })
    watcher.subscribe((event) => changes.push(event))
    watcher.start()

    readPolledState.mockReturnValue('')
    watcher.checkPolledFiles()

    expect(changes).toStrictEqual(['file-changed'])
    watcher.stop()
  })

  it('reports nothing when the polled file modification time is unchanged', () => {
    const subject = createFakeWatcher([7])
    subject.watcher.start()

    subject.watcher.checkPolledFiles()

    expect(subject.changes).toStrictEqual([])
    subject.watcher.stop()
  })

  it('does not fail when the watched directory does not exist', () => {
    const watcher = new NodeFsWatcher({
      directoryPath: path.join(createDirectory(), 'missing'),
      polledFilePaths: [path.join(createDirectory(), 'missing.db')],
    })

    watcher.start()

    expect(() => {
      watcher.stop()
    }).not.toThrow()
  })

  it('reports a change once when it was started twice', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()
    subject.watcher.start()

    subject.triggerDirectoryChange()
    vi.advanceTimersByTime(BURST_MILLISECONDS)

    expect(subject.changes).toStrictEqual(['directory-changed'])
    subject.watcher.stop()
  })

  it('does not fail when it is stopped twice', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()
    subject.watcher.stop()

    expect(() => {
      subject.watcher.stop()
    }).not.toThrow()
  })

  it('reports nothing to a subscriber that unsubscribed', () => {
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

  it('reports a directory change it is told about', () => {
    const subject = createFakeWatcher([1])

    subject.watcher.notifyDirectoryChanged()

    expect(subject.changes).toStrictEqual(['directory-changed'])
  })
})
