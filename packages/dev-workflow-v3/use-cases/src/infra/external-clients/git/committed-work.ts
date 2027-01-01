import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

/** @riviere-role external-client-model */
export interface GitCommittedWork {
  readonly clean: boolean
  readonly hasCommit: boolean
  /** Empty when the branch has no commit yet. */
  readonly sha: string
  readonly status: string
  readonly changedFiles: readonly string[]
}

/**
 * Reads what a worktree has on top of a commit and whether everything in it is committed.
 *
 * @riviere-role external-client-service
 */
export async function readGitCommittedWork(
  runCommand: RunCommand,
  request: {
    readonly repositoryPath: string
    readonly worktreePath: string
    /** Null for the default branch of the remote. */
    readonly from: string | null
  },
): Promise<GitCommittedWork> {
  const git = async (...gitArguments: readonly string[]): Promise<string> =>
    await gitOutput(runCommand, { worktreePath: request.worktreePath, arguments: gitArguments })
  const status = await git('status', '--porcelain')
  const sha = await head(runCommand, request.worktreePath)
  const from = request.from ?? (await defaultBranch(runCommand, request.repositoryPath))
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

async function head(runCommand: RunCommand, worktreePath: string): Promise<string> {
  const output = await runCommand(toGitCommand({ worktreePath, arguments: ['rev-parse', 'HEAD'] }))
  return output.exitCode === 0 ? output.stdout.trim() : ''
}

async function defaultBranch(runCommand: RunCommand, repositoryPath: string): Promise<string> {
  const branch = await gitOutput(runCommand, {
    worktreePath: repositoryPath,
    arguments: ['symbolic-ref', 'refs/remotes/origin/HEAD', '--short'],
  })
  return branch.trim()
}
