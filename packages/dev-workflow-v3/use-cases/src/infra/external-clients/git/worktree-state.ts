import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput } from './git'

/**
 * The commit, the changed files and the changes of a worktree in one text.
 *
 * @riviere-role external-client-service
 */
export async function readGitWorktreeState(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  worktreePath: string,
): Promise<string> {
  const parts = await Promise.all(
    [
      ['rev-parse', 'HEAD'],
      ['--no-optional-locks', 'status', '--porcelain', '--untracked-files=all'],
      ['--no-optional-locks', 'diff', 'HEAD'],
    ].map((gitArguments) => gitOutput(runCommand, { worktreePath, arguments: gitArguments })),
  )
  return parts.join('\n')
}
