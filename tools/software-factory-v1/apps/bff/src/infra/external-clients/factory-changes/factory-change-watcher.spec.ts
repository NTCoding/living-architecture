import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { FactoryChangeWatcher } from './factory-change-watcher'

const directories: string[] = []

function createDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-watch-'))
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
  readonly watcher: FactoryChangeWatcher
  readonly changes: string[]
  readonly triggerPlanningChange: () => void
} {
  const changes: string[] = []
  const planningListeners: (() => void)[] = []
  const watcher = new FactoryChangeWatcher(
    { planningDirectory: '/planning', telemetryDatabasePath: '/telemetry.db' },
    {
      watchDirectory: (_directory, onChange) => {
        planningListeners.push(onChange)
        return { close: () => undefined }
      },
      readModificationTime: () => stamps[0] ?? null,
    },
  )
  watcher.subscribe((change) => {
    changes.push(change)
  })
  return {
    watcher,
    changes,
    triggerPlanningChange: () => {
      planningListeners.forEach((listener) => {
        listener()
      })
    },
  }
}

describe('FactoryChangeWatcher', () => {
  it('reports a planning change when the planning directory changes', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()

    subject.triggerPlanningChange()

    expect(subject.changes).toStrictEqual(['planning-changed'])
    subject.watcher.stop()
  })

  it('reports a telemetry change when the database modification time changes', () => {
    const changes: string[] = []
    const directory = createDirectory()
    const databasePath = path.join(directory, 'mastra.db')
    const watcher = new FactoryChangeWatcher({
      planningDirectory: directory,
      telemetryDatabasePath: databasePath,
    })
    watcher.subscribe((change) => changes.push(change))
    watcher.start()

    writeFileSync(databasePath, 'telemetry')
    watcher.checkTelemetry()

    expect(changes).toStrictEqual(['telemetry-changed'])
    watcher.stop()
  })

  it('reports nothing when the database modification time is unchanged', () => {
    const subject = createFakeWatcher([7])
    subject.watcher.start()

    subject.watcher.checkTelemetry()

    expect(subject.changes).toStrictEqual([])
    subject.watcher.stop()
  })

  it('watches a planning directory that does not exist without failing', () => {
    const watcher = new FactoryChangeWatcher({
      planningDirectory: path.join(createDirectory(), 'missing'),
      telemetryDatabasePath: path.join(createDirectory(), 'missing.db'),
    })

    watcher.start()

    expect(() => {
      watcher.stop()
    }).not.toThrow()
  })

  it('starts only once and stops only once', () => {
    const subject = createFakeWatcher([1])
    subject.watcher.start()
    subject.watcher.start()

    subject.triggerPlanningChange()
    subject.watcher.stop()
    subject.watcher.stop()

    expect(subject.changes).toStrictEqual(['planning-changed'])
  })

  it('stops listening when a subscription is removed', () => {
    const subject = createFakeWatcher([1])
    const received: string[] = []
    const unsubscribe = subject.watcher.subscribe((change) => received.push(change))
    unsubscribe()

    subject.triggerPlanningChange()

    expect(received).toStrictEqual([])
  })

  it('publishes planning-changed directly when notified of a planning mutation', () => {
    const subject = createFakeWatcher([1])

    subject.watcher.notifyPlanningChanged()

    expect(subject.changes).toStrictEqual(['planning-changed'])
  })
})
