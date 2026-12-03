import { existsSync, statSync, watch } from 'node:fs'

/** @riviere-role external-client-model */
export type FactoryChangeKind = 'planning-changed' | 'telemetry-changed'

/** @riviere-role external-client-model */
export type FactoryChangeListener = (change: FactoryChangeKind) => void

/** @riviere-role external-client-model */
export interface DirectoryWatchHandle {
  close(): void
}

/** @riviere-role external-client-model */
export type DirectoryWatch = (directory: string, onChange: () => void) => DirectoryWatchHandle

/** @riviere-role external-client-model */
export interface FactoryChangeWatcherOptions {
  readonly planningDirectory: string
  readonly telemetryDatabasePath: string
  readonly pollIntervalMilliseconds?: number | undefined
}

/** @riviere-role external-client-model */
export interface FactoryChangeWatcherDependencies {
  readonly watchDirectory?: DirectoryWatch | undefined
  readonly readModificationTime?: ((filePath: string) => number | null) | undefined
}

const DEFAULT_POLL_INTERVAL_MILLISECONDS = 3000

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Watches the planning artifacts directory and the Mastra telemetry file so one local SSE stream can tell the browser when either changed.
 */
export class FactoryChangeWatcher {
  private readonly listeners = new Set<FactoryChangeListener>()
  private readonly watchDirectory: DirectoryWatch
  private readonly readModificationTime: (filePath: string) => number | null
  private readonly pollIntervalMilliseconds: number
  private planningWatch: DirectoryWatchHandle | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private telemetryStamp: number | null = null

  constructor(
    private readonly options: FactoryChangeWatcherOptions,
    dependencies: FactoryChangeWatcherDependencies = {},
  ) {
    this.watchDirectory = dependencies.watchDirectory ?? watchRecursively
    this.readModificationTime = dependencies.readModificationTime ?? readModificationTime
    this.pollIntervalMilliseconds =
      options.pollIntervalMilliseconds ?? DEFAULT_POLL_INTERVAL_MILLISECONDS
  }

  subscribe(listener: FactoryChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.planningWatch !== null || this.pollTimer !== null) {
      return
    }
    this.telemetryStamp = this.readModificationTime(this.options.telemetryDatabasePath)
    this.planningWatch = this.watchDirectory(this.options.planningDirectory, () => {
      this.publish('planning-changed')
    })
    this.pollTimer = setInterval(() => {
      this.checkTelemetry()
    }, this.pollIntervalMilliseconds)
  }

  checkTelemetry(): void {
    const stamp = this.readModificationTime(this.options.telemetryDatabasePath)
    if (stamp === this.telemetryStamp) {
      return
    }
    this.telemetryStamp = stamp
    this.publish('telemetry-changed')
  }

  notifyPlanningChanged(): void {
    this.publish('planning-changed')
  }

  stop(): void {
    if (this.planningWatch !== null) {
      this.planningWatch.close()
      this.planningWatch = null
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  private publish(change: FactoryChangeKind): void {
    this.listeners.forEach((listener) => {
      listener(change)
    })
  }
}

function watchRecursively(directory: string, onChange: () => void): DirectoryWatchHandle {
  if (!existsSync(directory)) {
    return { close: () => undefined }
  }
  const watcher = watch(directory, { recursive: true }, () => {
    onChange()
  })
  return {
    close: () => {
      watcher.close()
    },
  }
}

function readModificationTime(filePath: string): number | null {
  if (!existsSync(filePath)) {
    return null
  }
  return statSync(filePath).mtimeMs
}
