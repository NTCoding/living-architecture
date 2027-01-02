import type { CommandOutput, CommandRequest } from '../process/run-command'
import { requireSuccess } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

const REJECTED = /^ ! \[(?:remote )?rejected\].*$/m

/** @riviere-role external-client-error */
export class GitPushRejected extends Error {
  constructor(request: { readonly branch: string; readonly worktreePath: string }, line: string) {
    super(
      `The remote rejected the push to the branch ${request.branch}: ${line.trim()}\nSomebody else may have pushed to the branch. The commits of this run are still in ${request.worktreePath}.`,
    )
    this.name = 'GitPushRejected'
  }
}

/** @riviere-role external-client-error */
export class CommitNotOnRemote extends Error {
  constructor(request: { readonly branch: string; readonly commitSha: string }) {
    super(`The branch ${request.branch} on the remote doesn't contain ${request.commitSha}.`)
    this.name = 'CommitNotOnRemote'
  }
}

/**
 * Pushes the commit that the worktree is at to a branch, whether or not the worktree has a branch.
 *
 * @riviere-role external-client-service
 */
export async function pushGitHead(
  runCommand: RunCommand,
  request: { readonly worktreePath: string; readonly branch: string },
): Promise<void> {
  const command = toGitCommand({
    worktreePath: request.worktreePath,
    arguments: ['push', '--set-upstream', 'origin', `HEAD:refs/heads/${request.branch}`],
  })
  const output = await runCommand(command)
  const rejection = REJECTED.exec(output.stderr)
  if (output.exitCode !== 0 && rejection !== null) throw new GitPushRejected(request, rejection[0])
  requireSuccess(output, command)
}

/** @riviere-role external-client-service */
export async function requireGitCommitOnRemote(
  runCommand: RunCommand,
  request: { readonly worktreePath: string; readonly branch: string; readonly commitSha: string },
): Promise<void> {
  const remote = `refs/remotes/origin/${request.branch}`
  await gitOutput(runCommand, {
    worktreePath: request.worktreePath,
    arguments: ['fetch', 'origin', `+refs/heads/${request.branch}:${remote}`],
  })
  const contained = await runCommand(
    toGitCommand({
      worktreePath: request.worktreePath,
      arguments: ['merge-base', '--is-ancestor', request.commitSha, remote],
    }),
  )
  if (contained.exitCode !== 0) throw new CommitNotOnRemote(request)
}
