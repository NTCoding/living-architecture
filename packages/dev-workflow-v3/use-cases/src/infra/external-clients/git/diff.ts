import type { CommandOutput, CommandRequest } from '../process/run-command'
import { fetchGitDefaultBranch } from './branch-state'
import { gitOutput } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

/** @riviere-role external-client-model */
export interface GitRange {
  readonly worktreePath: string
  readonly from: string
  readonly to: string
}

/** @riviere-role external-client-model */
export interface GitChangedFile {
  readonly path: string
  /** Zero for a binary file. */
  readonly addedLines: number
  readonly removedLines: number
}

/** The output may not depend on the settings of the person. */
const PLAIN = ['--no-color', '--no-ext-diff', '--no-textconv']

/** @riviere-role external-client-service */
export async function readGitDiff(runCommand: RunCommand, range: GitRange): Promise<string> {
  return await gitOutput(runCommand, {
    worktreePath: range.worktreePath,
    arguments: ['diff', ...PLAIN, range.from, range.to],
  })
}

/** @riviere-role external-client-service */
export async function readGitChangedFiles(
  runCommand: RunCommand,
  range: GitRange,
): Promise<readonly GitChangedFile[]> {
  const list = await gitOutput(runCommand, {
    worktreePath: range.worktreePath,
    arguments: ['diff', ...PLAIN, '--numstat', '--no-renames', '-z', range.from, range.to],
  })
  return list
    .split('\0')
    .filter((entry) => entry !== '')
    .map((entry) => {
      const [added, removed, ...path] = entry.split('\t')
      return {
        path: path.join('\t'),
        addedLines: linesIn(added),
        removedLines: linesIn(removed),
      }
    })
}

/**
 * Finds the commit where a branch left the branch that it merges into.
 *
 * @riviere-role external-client-service
 */
export async function findGitMergeBase(
  runCommand: RunCommand,
  request: {
    readonly worktreePath: string
    readonly commitSha: string
    /** Null for the default branch of the remote. */
    readonly baseBranch: string | null
  },
): Promise<string> {
  const { worktreePath } = request
  const branch = request.baseBranch ?? (await fetchGitDefaultBranch(runCommand, worktreePath))
  const remote = `refs/remotes/origin/${branch}`
  await gitOutput(runCommand, {
    worktreePath,
    arguments: ['fetch', 'origin', `+refs/heads/${branch}:${remote}`],
  })
  const found = await gitOutput(runCommand, {
    worktreePath,
    arguments: ['merge-base', remote, request.commitSha],
  })
  return found.trim()
}

/** Git prints a dash for a binary file. */
function linesIn(count: string | undefined): number {
  return count === undefined || count === '-' ? 0 : Number(count)
}
