/** @riviere-role external-client-model */
export interface GitHubCommandOutput {
  readonly exitCode: number
  readonly stdout: string
  readonly stderr: string
}

/** @riviere-role external-client-model */
export interface GitHubCommandRunner {
  /** The input is what the command reads from stdin. */
  runGhCommand(args: readonly string[], input?: string): Promise<GitHubCommandOutput>
}
