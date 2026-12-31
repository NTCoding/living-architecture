import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput, toGitCommand } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

/** @riviere-role external-client-model */
export interface GitDistance {
  readonly ahead: number
  readonly behind: number
}

/** @riviere-role external-client-model */
export interface GitBranchState {
  readonly defaultBranch: string
  readonly checkout: {
    readonly clean: boolean
    readonly branch: string | null
    readonly fromDefault: GitDistance
  }
  readonly target: {
    readonly branch: string
    readonly fromDefault: GitDistance | null
    readonly checkedOutAt: string | null
  }
}

/** @riviere-role external-client-error */
export class NoDefaultBranch extends Error {
  constructor() {
    super('The remote origin has no default branch.')
    this.name = 'NoDefaultBranch'
  }
}

/**
 * Fetches the default branch of the remote and returns its name.
 *
 * @riviere-role external-client-service
 */
export async function fetchGitDefaultBranch(
  runCommand: RunCommand,
  repositoryPath: string,
): Promise<string> {
  const git = gitIn(runCommand, repositoryPath)
  const head = await git('ls-remote', '--symref', 'origin', 'HEAD')
  const name = /^ref:\s+refs\/heads\/(\S+)\s+HEAD$/m.exec(head)?.[1]
  if (name === undefined) throw new NoDefaultBranch()
  await git('fetch', 'origin', `+refs/heads/${name}:refs/remotes/origin/${name}`)
  await git('symbolic-ref', 'refs/remotes/origin/HEAD', `refs/remotes/origin/${name}`)
  return name
}

/**
 * Compares the checkout and a branch with the default branch, after it fetched both.
 *
 * @riviere-role external-client-service
 */
export async function readGitBranchState(
  runCommand: RunCommand,
  request: { readonly repositoryPath: string; readonly branch: string },
): Promise<GitBranchState> {
  const git = gitIn(runCommand, request.repositoryPath)
  const defaultBranch = await fetchGitDefaultBranch(runCommand, request.repositoryPath)
  const base = `origin/${defaultBranch}`
  const status = await git('status', '--porcelain')
  const current = (await git('rev-parse', '--abbrev-ref', 'HEAD')).trim()
  return {
    defaultBranch,
    checkout: {
      clean: status.trim() === '',
      branch: current === 'HEAD' ? null : current,
      fromDefault: await distance(git, base, 'HEAD'),
    },
    target: {
      branch: request.branch,
      fromDefault: await distanceOfBranch(runCommand, { ...request, base }),
      checkedOutAt: await worktreeOf(git, request.branch),
    },
  }
}

/** @riviere-role external-client-model */
export interface GitBranchCheckout {
  readonly checkedOutAt: string | null
  readonly clean: boolean
  readonly ahead: number
  readonly behind: number
}

/**
 * Compares the local copy of a branch with the remote branch, after it fetched the remote one.
 *
 * @riviere-role external-client-service
 */
export async function readGitBranchCheckout(
  runCommand: RunCommand,
  request: { readonly repositoryPath: string; readonly branch: string },
): Promise<GitBranchCheckout> {
  const git = gitIn(runCommand, request.repositoryPath)
  const remote = `origin/${request.branch}`
  await git('fetch', 'origin', `+refs/heads/${request.branch}:refs/remotes/${remote}`)
  const checkedOutAt = await worktreeOf(git, request.branch)
  const status =
    checkedOutAt === null ? '' : await gitIn(runCommand, checkedOutAt)('status', '--porcelain')
  const local = `refs/heads/${request.branch}`
  const apart = (await refExists(runCommand, request.repositoryPath, local))
    ? await distance(git, remote, local)
    : { ahead: 0, behind: 0 }
  return { checkedOutAt, clean: status.trim() === '', ...apart }
}

type Git = (...gitArguments: readonly string[]) => Promise<string>

function gitIn(runCommand: RunCommand, worktreePath: string): Git {
  return async (...gitArguments) =>
    await gitOutput(runCommand, { worktreePath, arguments: gitArguments })
}

async function distance(git: Git, base: string, reference: string): Promise<GitDistance> {
  const counts = await git('rev-list', '--left-right', '--count', `${base}...${reference}`)
  const [behind, ahead] = counts.trim().split(/\s+/).map(Number)
  return { ahead: Number(ahead), behind: Number(behind) }
}

/** The furthest that the local or the remote copy of the branch is from the base. */
async function distanceOfBranch(
  runCommand: RunCommand,
  request: { readonly repositoryPath: string; readonly branch: string; readonly base: string },
): Promise<GitDistance | null> {
  const git = gitIn(runCommand, request.repositoryPath)
  const remote = await git('ls-remote', '--heads', 'origin', `refs/heads/${request.branch}`)
  if (remote.trim() !== '') {
    await git(
      'fetch',
      'origin',
      `+refs/heads/${request.branch}:refs/remotes/origin/${request.branch}`,
    )
  }
  const local = `refs/heads/${request.branch}`
  const references = [
    ...(remote.trim() === '' ? [] : [`refs/remotes/origin/${request.branch}`]),
    ...((await refExists(runCommand, request.repositoryPath, local)) ? [local] : []),
  ]
  if (references.length === 0) return null
  const distances = await Promise.all(
    references.map((reference) => distance(git, request.base, reference)),
  )
  return {
    ahead: Math.max(...distances.map((found) => found.ahead)),
    behind: Math.max(...distances.map((found) => found.behind)),
  }
}

async function refExists(
  runCommand: RunCommand,
  worktreePath: string,
  reference: string,
): Promise<boolean> {
  const found = await runCommand(
    toGitCommand({ worktreePath, arguments: ['show-ref', '--verify', '--quiet', reference] }),
  )
  return found.exitCode === 0
}

async function worktreeOf(git: Git, branch: string): Promise<string | null> {
  const worktrees = (await git('worktree', 'list', '--porcelain')).split('\n\n')
  const holding = worktrees.find((worktree) =>
    worktree.split('\n').includes(`branch refs/heads/${branch}`),
  )
  return holding?.split('\n')[0]?.replace('worktree ', '') ?? null
}
