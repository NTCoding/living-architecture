import { execFile } from 'node:child_process'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { onTestFinished } from 'vitest'
import type { CommandOutput, CommandRequest } from '../../process/run-command'

/** A commit hook runs the tests with variables that point git at the repository of the hook. */
const SAFE_ENVIRONMENT = {
  PATH: process.env['PATH'],
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'A Test',
  GIT_AUTHOR_EMAIL: 'test@example.test',
  GIT_COMMITTER_NAME: 'A Test',
  GIT_COMMITTER_EMAIL: 'test@example.test',
}

export async function runCommand(request: CommandRequest): Promise<CommandOutput> {
  return await new Promise((resolve) => {
    execFile(
      request.command,
      [...request.arguments],
      { cwd: request.workingDirectory, env: SAFE_ENVIRONMENT },
      (error, stdout, stderr) => {
        resolve({ stdout, stderr, exitCode: error === null ? 0 : 1 })
      },
    )
  })
}

/** Runs git in a folder and returns what it prints. */
export async function git(folder: string, ...gitArguments: readonly string[]): Promise<string> {
  const { stdout } = await runCommand({
    command: 'git',
    arguments: gitArguments,
    workingDirectory: folder,
  })
  return stdout.trim()
}

/** Commits a new file and returns the commit. */
export async function commitFile(folder: string, name: string): Promise<string> {
  await writeFile(path.join(folder, name), `The content of ${name}.\n`)
  await git(folder, 'add', name)
  await git(folder, 'commit', '-m', `Add ${name}`)
  return await git(folder, 'rev-parse', 'HEAD')
}

/** A remote with one commit on main, a checkout of it and the checkout of somebody else. */
export async function clonedRepository() {
  const folder = await realpath(await mkdtemp(path.join(tmpdir(), 'dev-workflow-v3-')))
  onTestFinished(async () => {
    await rm(folder, { recursive: true, force: true })
  })
  const remote = path.join(folder, 'remote.git')
  const checkout = path.join(folder, 'checkout')
  const colleague = path.join(folder, 'colleague')
  await git(folder, 'init', '--bare', '--initial-branch=main', remote)
  await git(folder, 'clone', remote, colleague)
  await git(colleague, 'switch', '-c', 'main')
  const firstCommit = await commitFile(colleague, 'first.txt')
  await git(colleague, 'push', 'origin', 'main')
  await git(folder, 'clone', remote, checkout)
  return { folder, remote, checkout, colleague, firstCommit }
}
