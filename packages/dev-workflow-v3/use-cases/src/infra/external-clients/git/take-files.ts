import type { CommandOutput, CommandRequest } from '../process/run-command'
import { gitOutput } from './git'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

/** @riviere-role external-client-model */
export interface GitFilesToTake {
  readonly worktreePath: string
  /** The commit that has the wanted files. */
  readonly from: string
  /** Names of files that are taken in every folder. */
  readonly fileNames: readonly string[]
  readonly folders: readonly string[]
}

const COMMIT_WITHOUT_A_PERSON = [
  '-c',
  'core.hooksPath=/dev/null',
  '-c',
  'commit.gpgSign=false',
  '-c',
  'user.name=Software factory',
  '-c',
  'user.email=software-factory@localhost',
  'commit',
  '--quiet',
]

/**
 * Replaces files of a detached worktree with the ones of another commit. The replacement is a
 * commit that only this worktree has, so the worktree stays clean. A file that the other commit
 * doesn't have goes away.
 *
 * @riviere-role external-client-service
 */
export async function takeGitFiles(runCommand: RunCommand, request: GitFilesToTake): Promise<void> {
  const git = async (...gitArguments: readonly string[]) =>
    await gitOutput(runCommand, { worktreePath: request.worktreePath, arguments: gitArguments })
  const different = await git(
    'diff',
    '--name-only',
    '--no-renames',
    '-z',
    request.from,
    'HEAD',
    '--',
    ...request.fileNames.map((name) => `:(glob)**/${name}`),
    ...request.folders.map((folder) => `:(top)${folder}`),
  )
  const files = different.split('\0').filter((file) => file !== '')
  if (files.length === 0) return
  await git(
    '--literal-pathspecs',
    'restore',
    `--source=${request.from}`,
    '--staged',
    '--worktree',
    '--',
    ...files,
  )
  await git(...COMMIT_WITHOUT_A_PERSON, '--message', `Take the instructions of ${request.from}`)
}
