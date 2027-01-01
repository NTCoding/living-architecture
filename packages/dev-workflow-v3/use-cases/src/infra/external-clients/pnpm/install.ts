import type { CommandOutput, CommandRequest } from '../process/run-command'
import { requireSuccess } from '../process/run-command'

/**
 * Installs exactly what the lockfile says.
 *
 * @riviere-role external-client-service
 */
export async function installPnpmDependencies(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  worktreePath: string,
): Promise<void> {
  const command: CommandRequest = {
    command: 'pnpm',
    arguments: ['install', '--frozen-lockfile'],
    workingDirectory: worktreePath,
  }
  requireSuccess(await runCommand(command), command)
}
