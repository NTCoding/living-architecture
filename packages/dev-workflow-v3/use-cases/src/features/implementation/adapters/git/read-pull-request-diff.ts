import type { ReadPullRequestDiff } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/read-pull-request-diff'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'
import { readGitDiff } from '../../../../infra/external-clients/git/diff'

/**
 * @riviere-role domain-port-adapter
 */
export function readPullRequestDiffWithGit(dependencies: {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
}): ReadPullRequestDiff {
  return async (range) => ({ diff: await readGitDiff(dependencies.runCommand, range) })
}
