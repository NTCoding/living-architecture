import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

/** @riviere-role external-client-error */
export class UnexpectedWorktreeCommit extends Error {
  constructor(expected: string, found: string) {
    super(`Expected the new worktree at ${expected}. Got ${found}.`)
    this.name = 'UnexpectedWorktreeCommit'
  }
}

/**
 * Adds a worktree with a branch that starts at the given commit. An existing branch is reused.
 *
 * @riviere-role external-client-service
 */
export async function addGitWorktree(
  runCommand: RunCommand,
  request: {
    readonly repositoryPath: string
    readonly worktreePath: string
    readonly branch: string
    readonly from: string
  },
): Promise<void> {
  const inRepository = async (...gitArguments: readonly string[]): Promise<string> =>
    await gitOutput(runCommand, { worktreePath: request.repositoryPath, arguments: gitArguments })
  const existing = await runCommand(
    toGitCommand({
      worktreePath: request.repositoryPath,
      arguments: ['show-ref', '--verify', '--quiet', `refs/heads/${request.branch}`],
    }),
  )
  if (existing.exitCode === 0) {
    await inRepository('fetch', '.', `${request.from}:refs/heads/${request.branch}`)
    await inRepository('worktree', 'add', request.worktreePath, request.branch)
  } else {
    await inRepository(
      'worktree',
      'add',
      '--no-track',
      '-b',
      request.branch,
      request.worktreePath,
      request.from,
    )
  }
  const expected = (await inRepository('rev-parse', `${request.from}^{commit}`)).trim()
  const found = await gitOutput(runCommand, {
    worktreePath: request.worktreePath,
    arguments: ['rev-parse', 'HEAD'],
  })
  if (found.trim() !== expected) throw new UnexpectedWorktreeCommit(expected, found.trim())
}

/**
 * Adds a worktree at the head of a pull request without a branch, so nothing can be pushed from it.
 *
 * @riviere-role external-client-service
 */
export async function addGitPullRequestWorktree(
  runCommand: RunCommand,
  request: {
    readonly repositoryPath: string
    readonly worktreePath: string
    readonly pullRequestNumber: number
    readonly commitSha: string
  },
): Promise<void> {
  const list = await gitOutput(runCommand, {
    worktreePath: request.repositoryPath,
    arguments: ['worktree', 'list', '--porcelain'],
  })
  if (list.split('\n').includes(`worktree ${request.worktreePath}`)) return
  await gitOutput(runCommand, {
    worktreePath: request.repositoryPath,
    arguments: ['fetch', 'origin', `pull/${String(request.pullRequestNumber)}/head`],
  })
  await gitOutput(runCommand, {
    worktreePath: request.repositoryPath,
    arguments: ['worktree', 'add', '--detach', request.worktreePath, request.commitSha],
  })
}

/**
 * The changes on the branch since a commit.
 *
 * @riviere-role external-client-service
 */
export async function readGitChangesSince(
  runCommand: RunCommand,
  request: { readonly worktreePath: string; readonly commitSha: string },
): Promise<string> {
  return await gitOutput(runCommand, {
    worktreePath: request.worktreePath,
    arguments: ['diff', `${request.commitSha}..HEAD`],
  })
}
