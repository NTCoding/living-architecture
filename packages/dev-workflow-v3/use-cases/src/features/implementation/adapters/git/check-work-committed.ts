import type { CheckWorkCommitted } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/check-work-committed'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'
import { gitOutput, toGitCommand } from '../../../../infra/external-clients/git/git'

type Dependencies = {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
  readonly repositoryPath: string
}

/**
 * @riviere-role domain-port-adapter
 */
export function checkWorkCommittedWithGit(dependencies: Dependencies): CheckWorkCommitted {
  return async (request) => {
    const git = async (...gitArguments: readonly string[]): Promise<string> =>
      await gitOutput(dependencies.runCommand, {
        worktreePath: request.worktreePath,
        arguments: gitArguments,
      })
    const status = await git('status', '--porcelain')
    const sha = await head(dependencies, request.worktreePath)
    const from = request.from ?? (await defaultBranch(dependencies))
    const ahead = await git('rev-list', '--count', `${from}..HEAD`)
    const changed = await git('diff', '--name-only', `${from}...HEAD`)
    return {
      clean: status.trim().length === 0,
      hasCommit: Number(ahead.trim()) > 0,
      sha,
      status: status.trim(),
      changedFiles: changed.split('\n').filter((file) => file.trim() !== ''),
    }
  }
}

async function head(dependencies: Dependencies, worktreePath: string): Promise<string> {
  const command = toGitCommand({ worktreePath, arguments: ['rev-parse', 'HEAD'] })
  const output = await dependencies.runCommand(command)
  return output.exitCode === 0 ? output.stdout.trim() : ''
}

async function defaultBranch(dependencies: Dependencies): Promise<string> {
  const branch = await gitOutput(dependencies.runCommand, {
    worktreePath: dependencies.repositoryPath,
    arguments: ['symbolic-ref', 'refs/remotes/origin/HEAD', '--short'],
  })
  return branch.trim()
}
