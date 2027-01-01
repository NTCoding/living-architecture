/** @riviere-role external-client-model */
export interface FinishedProcessCommand {
  readonly executablePath: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
}

/** @riviere-role external-client-model */
export type FinishedProcess =
  | { readonly status: 'finished'; readonly lines: readonly string[] }
  | { readonly status: 'failed'; readonly reason: string }
