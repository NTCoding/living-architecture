import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

type NewWorktree = { readonly repositoryPath: string; readonly worktreePath: string }

/** The lock that shows that a process stopped before the worktree was complete. */
const BEING_MADE = 'The software factory is still making this worktree.'

/** The content of a pull request may contain hooks, and git would run them after a checkout. */
const WITHOUT_HOOKS = ['-c', 'core.hooksPath=/dev/null']

/** @riviere-role external-client-error */
export class UnexpectedWorktreeCommit extends Error {
  constructor(expected: string, found: string) {
    super(`Expected the new worktree at ${expected}. Got ${found}.`)
    this.name = 'UnexpectedWorktreeCommit'
  }
}

/** @riviere-role external-client-error */
export class WorktreeHasChanges extends Error {
  constructor(worktreePath: string) {
    super(
      `The worktree ${worktreePath} still has changes that nobody committed. Commit them or remove the worktree. Then start again.`,
    )
    this.name = 'WorktreeHasChanges'
  }
}

/** @riviere-role external-client-model */
export interface GitWorktreeEntry {
  readonly worktreePath: string
  /** Null when no branch is checked out. */
  readonly branch: string | null
  /** False when the process that made it stopped too early or when its folder is gone. */
  readonly isComplete: boolean
}

/** @riviere-role external-client-service */
export async function listGitWorktrees(
  runCommand: RunCommand,
  repositoryPath: string,
): Promise<readonly GitWorktreeEntry[]> {
  const list = await gitOutput(runCommand, {
    worktreePath: repositoryPath,
    arguments: ['worktree', 'list', '--porcelain'],
  })
  return list
    .trimEnd()
    .split('\n\n')
    .map((entry) => entry.split('\n'))
    .map(([first = '', ...facts]) => ({
      worktreePath: first.replace('worktree ', ''),
      branch:
        facts.find((fact) => fact.startsWith('branch '))?.replace('branch refs/heads/', '') ?? null,
      isComplete:
        !facts.includes(`locked ${BEING_MADE}`) &&
        !facts.some((fact) => fact.startsWith('prunable')),
    }))
}

/**
 * Adds a worktree with a branch that starts at the given commit. An existing branch is reused.
 * A worktree at this path without any changes is replaced.
 *
 * @riviere-role external-client-service
 */
export async function addGitWorktree(
  runCommand: RunCommand,
  request: NewWorktree & { readonly branch: string; readonly from: string },
): Promise<void> {
  const git = gitIn(runCommand, request.repositoryPath)
  const left = await worktreeAt(runCommand, request)
  if (left?.isComplete === true) await git('worktree', 'remove', request.worktreePath)
  if (left?.isComplete === false) await removeIncomplete(runCommand, request)
  const existing = await runCommand(
    toGitCommand({
      worktreePath: request.repositoryPath,
      arguments: ['show-ref', '--verify', '--quiet', `refs/heads/${request.branch}`],
    }),
  )
  if (existing.exitCode === 0) {
    await git('fetch', '.', `${request.from}:refs/heads/${request.branch}`)
    await makeWorktree(runCommand, request, [request.worktreePath, request.branch])
  } else {
    await makeWorktree(runCommand, request, [
      '--no-track',
      '-b',
      request.branch,
      request.worktreePath,
      request.from,
    ])
  }
}

/**
 * Adds a worktree at a commit without a branch, so the same branch can be checked out somewhere
 * else. A complete worktree at this path is reused.
 *
 * @riviere-role external-client-service
 */
export async function addGitDetachedWorktree(
  runCommand: RunCommand,
  request: NewWorktree & { readonly from: string },
): Promise<void> {
  const left = await worktreeAt(runCommand, request)
  if (left?.isComplete === true) {
    const inWorktree = gitIn(runCommand, request.worktreePath)
    const changes = await inWorktree('status', '--porcelain')
    if (changes.trim() !== '') throw new WorktreeHasChanges(request.worktreePath)
    await inWorktree(...WITHOUT_HOOKS, 'checkout', '--detach', request.from)
    return
  }
  if (left !== null) await removeIncomplete(runCommand, request)
  await makeWorktree(runCommand, request, ['--detach', request.worktreePath, request.from])
}

/**
 * Adds a worktree at the head of a pull request without a branch.
 *
 * @riviere-role external-client-service
 */
export async function addGitPullRequestWorktree(
  runCommand: RunCommand,
  request: NewWorktree & { readonly pullRequestNumber: number; readonly commitSha: string },
): Promise<void> {
  await gitIn(runCommand, request.repositoryPath)(
    'fetch',
    'origin',
    `pull/${String(request.pullRequestNumber)}/head`,
  )
  await addGitDetachedWorktree(runCommand, { ...request, from: request.commitSha })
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

type Git = (...gitArguments: readonly string[]) => Promise<string>

function gitIn(runCommand: RunCommand, worktreePath: string): Git {
  return async (...gitArguments) =>
    await gitOutput(runCommand, { worktreePath, arguments: gitArguments })
}

async function worktreeAt(
  runCommand: RunCommand,
  request: NewWorktree,
): Promise<GitWorktreeEntry | null> {
  const worktrees = await listGitWorktrees(runCommand, request.repositoryPath)
  return worktrees.find((worktree) => worktree.worktreePath === request.worktreePath) ?? null
}

/** Git needs the flag twice for a worktree that is locked. */
async function removeIncomplete(runCommand: RunCommand, request: NewWorktree): Promise<void> {
  await gitIn(runCommand, request.repositoryPath)(
    'worktree',
    'remove',
    '--force',
    '--force',
    request.worktreePath,
  )
}

async function makeWorktree(
  runCommand: RunCommand,
  request: NewWorktree & { readonly from: string },
  placeAndCommit: readonly string[],
): Promise<void> {
  const git = gitIn(runCommand, request.repositoryPath)
  await git(
    ...WITHOUT_HOOKS,
    'worktree',
    'add',
    '--lock',
    '--reason',
    BEING_MADE,
    ...placeAndCommit,
  )
  const expected = (await git('rev-parse', `${request.from}^{commit}`)).trim()
  const found = (await gitIn(runCommand, request.worktreePath)('rev-parse', 'HEAD')).trim()
  if (found !== expected) throw new UnexpectedWorktreeCommit(expected, found)
  await git('worktree', 'unlock', request.worktreePath)
}
