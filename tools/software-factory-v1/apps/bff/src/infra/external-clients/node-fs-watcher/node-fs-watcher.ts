import { existsSync, statSync, watch } from 'node:fs'

/** @riviere-role external-client-model */
export type FilesystemWatchEvent = 'directory-changed' | 'file-changed'

/** @riviere-role external-client-model */
export type FilesystemWatchListener = (event: FilesystemWatchEvent) => void

/** @riviere-role external-client-model */
export interface DirectoryWatchHandle {
  close(): void
}

/** @riviere-role external-client-model */
export type DirectoryWatch = (directory: string, onChange: () => void) => DirectoryWatchHandle

/** @riviere-role external-client-model */
export interface NodeFsWatcherOptions {
  readonly directoryPath: string
  /** Files that are replaced or written in place, such as a database and its write-ahead log. */
  readonly polledFilePaths: readonly string[]
  /** What else counts as a change of the files, such as which of them another process has locked. */
  readonly readPolledState?: (() => string) | undefined
  readonly pollIntervalMilliseconds?: number | undefined
}

/** @riviere-role external-client-model */
export interface NodeFsWatcherDependencies {
  readonly watchDirectory?: DirectoryWatch | undefined
  readonly readModificationTime?: ((filePath: string) => number | null) | undefined
}

const DEFAULT_POLL_INTERVAL_MILLISECONDS = 3000
const DIRECTORY_CHANGE_BURST_MILLISECONDS = 50

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Watches a directory recursively and polls file timestamps so subscribers receive generic filesystem change events. One save touches many files, so directory changes that arrive together are published once.
 */
export class NodeFsWatcher {
  private readonly listeners = new Set<FilesystemWatchListener>()
  private readonly watchDirectory: DirectoryWatch
  private readonly readModificationTime: (filePath: string) => number | null
  private readonly pollIntervalMilliseconds: number
  private directoryWatch: DirectoryWatchHandle | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private burstTimer: ReturnType<typeof setTimeout> | null = null
  private polledFileStamps: readonly (number | string | null)[] = []

  constructor(
    private readonly options: NodeFsWatcherOptions,
    dependencies: NodeFsWatcherDependencies = {},
  ) {
    this.watchDirectory = dependencies.watchDirectory ?? watchRecursively
    this.readModificationTime = dependencies.readModificationTime ?? readModificationTime
    this.pollIntervalMilliseconds =
      options.pollIntervalMilliseconds ?? DEFAULT_POLL_INTERVAL_MILLISECONDS
  }

  subscribe(listener: FilesystemWatchListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.directoryWatch !== null || this.pollTimer !== null) {
      return
    }
    this.polledFileStamps = this.readPolledFileStamps()
    this.directoryWatch = this.watchDirectory(this.options.directoryPath, () => {
      this.publishDirectoryChangeAfterBurst()
    })
    this.pollTimer = setInterval(() => {
      this.checkPolledFiles()
    }, this.pollIntervalMilliseconds)
  }

  checkPolledFiles(): void {
    const stamps = this.readPolledFileStamps()
    if (stamps.every((stamp, position) => stamp === this.polledFileStamps[position])) {
      return
    }
    this.polledFileStamps = stamps
    this.publish('file-changed')
  }

  notifyDirectoryChanged(): void {
    this.publish('directory-changed')
  }

  stop(): void {
    if (this.burstTimer !== null) {
      clearTimeout(this.burstTimer)
      this.burstTimer = null
    }
    if (this.directoryWatch !== null) {
      this.directoryWatch.close()
      this.directoryWatch = null
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  private readPolledFileStamps(): readonly (number | string | null)[] {
    return [
      ...this.options.polledFilePaths.map((filePath) => this.readModificationTime(filePath)),
      this.options.readPolledState?.() ?? null,
    ]
  }

  private publishDirectoryChangeAfterBurst(): void {
    if (this.burstTimer !== null) {
      return
    }
    this.burstTimer = setTimeout(() => {
      this.burstTimer = null
      this.publish('directory-changed')
    }, DIRECTORY_CHANGE_BURST_MILLISECONDS)
  }

  private publish(event: FilesystemWatchEvent): void {
    this.listeners.forEach((listener) => {
      listener(event)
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
