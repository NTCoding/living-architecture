import { PullRequestChecks } from '@living-architecture/dev-workflow-v3-domain-model'

/** An hour. */
const LOOKS = 240
const SECONDS_BETWEEN_LOOKS = 15

/** Some services start their check a while after the others have finished. */
const LOOKS_WITHOUT_A_CHANGE = 4

/** GitHub starts the first checks within a minute. After five minutes there won't be any. */
const LOOKS_WITHOUT_CHECKS = 20

/** @riviere-role command-use-case-input */
export interface WaitForGithubChecksInput {
  readonly pullRequestNumber: number
  readonly commitSha: string
  /** Whether the checks that failed have to run again first. */
  readonly runAgain: boolean
}

/** @riviere-role command-use-case-result */
export interface WaitForGithubChecksResult {
  readonly status: 'passed' | 'failed' | 'running' | 'none' | 'conflicts'
  readonly failed: readonly { readonly name: string; readonly url: string }[]
  /** The names of the checks that didn't finish. */
  readonly running: readonly string[]
}

type Collaborators = {
  readonly readChecks: (commit: {
    readonly pullRequestNumber: number
    readonly commitSha: string
  }) => Promise<unknown>
  readonly runFailedChecksAgain: (urls: readonly string[]) => Promise<void>
  readonly wait: (seconds: number) => Promise<void>
}

type Progress = { readonly looks: number; readonly seen: readonly PullRequestChecks[] }

/**
 * Waits until every check that GitHub runs on the commit has finished. It gives up after an hour.
 *
 * @riviere-role command-use-case
 */
export class WaitForGithubChecks {
  constructor(private readonly collaborators: Collaborators) {}

  async execute(input: WaitForGithubChecksInput): Promise<WaitForGithubChecksResult> {
    if (input.runAgain) {
      const before = PullRequestChecks.parse(await this.collaborators.readChecks(input))
      await this.collaborators.runFailedChecksAgain(before.failed().map(({ url }) => url))
      await this.collaborators.wait(SECONDS_BETWEEN_LOOKS)
    }
    return await this.look(input, { looks: 1, seen: [] })
  }

  private async look(
    input: WaitForGithubChecksInput,
    { looks, seen }: Progress,
  ): Promise<WaitForGithubChecksResult> {
    const checks = PullRequestChecks.parse(await this.collaborators.readChecks(input))
    const unchanged = [...seen.filter((earlier) => earlier.areTheSameAs(checks)), checks]
    const status = statusOf(checks, { looks, seen: unchanged })
    if (status !== null) return { status, failed: checks.failed(), running: checks.running() }
    await this.collaborators.wait(SECONDS_BETWEEN_LOOKS)
    return await this.look(input, { looks: looks + 1, seen: unchanged })
  }
}

/** Null while there is a reason to look again. */
function statusOf(
  checks: PullRequestChecks,
  { looks, seen }: Progress,
): WaitForGithubChecksResult['status'] | null {
  if (checks.haveConflicts()) return 'conflicts'
  if (checks.haveFinished() && seen.length >= LOOKS_WITHOUT_A_CHANGE) {
    return checks.failed().length === 0 ? 'passed' : 'failed'
  }
  if (checks.isEmpty() && looks >= LOOKS_WITHOUT_CHECKS) return 'none'
  return looks === LOOKS ? 'running' : null
}
