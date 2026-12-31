import type { PrepareWorktree } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/prepare-worktree'
import { addGitWorktree } from '../../../../infra/external-clients/git/worktree'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'

/**
 * @riviere-role domain-port-adapter
 */
export function prepareWorktreeWithGit(dependencies: {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
  readonly repositoryPath: string
}): PrepareWorktree {
  return async (request) => {
    await addGitWorktree(dependencies.runCommand, {
      repositoryPath: dependencies.repositoryPath,
      ...request,
    })
  }
}
