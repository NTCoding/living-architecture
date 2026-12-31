import { join, relative, resolve } from 'node:path'

const PRESENCE_DIRECTORY = join('.factory', 'agent-presence')

/**
 * @riviere-role data-access-storage
 * The record of the last moment an agent looked for work in one planning directory. Each planning
 * directory has its own record, so an agent on the test data never counts as one on the real plans.
 * It stays out of the planning directory, because a change in there makes every open page load again.
 */
export function agentPresenceFilePathOf(input: {
  readonly workingDirectory: string
  readonly artifactsDirectory: string
}): string {
  const planningDirectory = relative(
    input.workingDirectory,
    resolve(input.workingDirectory, input.artifactsDirectory),
  )
  const recordName = planningDirectory.replaceAll(/[^A-Za-z0-9]/g, '-')
  return join(input.workingDirectory, PRESENCE_DIRECTORY, `${recordName}.json`)
}
