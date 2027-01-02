/** @riviere-role external-client-model */
export interface DetachedProcessCommand {
  readonly executablePath: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
  /** The process writes everything it prints to files in this directory. */
  readonly logDirectory: string
  readonly logName: string
  /** The exit codes of a process that did its work before it printed a line. */
  readonly successfulExitCodes: readonly number[]
}

/** @riviere-role external-client-model */
export type DetachedProcessStart =
  | { readonly status: 'started' }
  | { readonly status: 'refused'; readonly reason: string }
