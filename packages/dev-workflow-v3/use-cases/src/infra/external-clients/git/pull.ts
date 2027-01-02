import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

/**
 * Brings the worktree to the newest commit of its branch on the remote. Nothing happens when the
 * worktree has commits of its own, because the push finds out whether both fit together.
 *
 * @riviere-role external-client-service
 */
export async function pullGitBranch(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: { readonly worktreePath: string; readonly branch: string },
): Promise<void> {
  const { worktreePath, branch } = request
  const remote = `refs/remotes/origin/${branch}`
  await gitOutput(runCommand, {
    worktreePath,
    arguments: ['fetch', 'origin', `+refs/heads/${branch}:${remote}`],
  })
  await runCommand(toGitCommand({ worktreePath, arguments: ['merge', '--ff-only', remote] }))
}
