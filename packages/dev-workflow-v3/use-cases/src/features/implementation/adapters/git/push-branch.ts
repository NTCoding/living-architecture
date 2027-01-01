import type { PushBranch } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/push-branch'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'
import { pushGitHead } from '../../../../infra/external-clients/git/push'

/**
 * @riviere-role domain-port-adapter
 */
export function pushBranchWithGit(dependencies: {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
}): PushBranch {
  return async (request) => {
    await pushGitHead(dependencies.runCommand, request)
  }
}
