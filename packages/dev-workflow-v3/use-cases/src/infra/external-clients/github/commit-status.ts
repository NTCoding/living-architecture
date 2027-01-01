import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { ghOutput } from './github'

const COMMIT_STATUS_SCHEMA = z.object({
  statuses: z.array(
    z.object({ context: z.string(), state: z.string(), description: z.string().nullable() }),
  ),
})

/** @riviere-role external-client-model */
export interface GithubCommitStatus {
  /** The name of the service that gave the status. */
  readonly context: string
  readonly state: string
  readonly description: string | null
}

/**
 * The newest status that each service gave to a commit.
 *
 * @riviere-role external-client-service
 */
export async function readGithubCommitStatuses(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: { readonly workingDirectory: string; readonly commitSha: string },
): Promise<readonly GithubCommitStatus[]> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: ['api', `repos/{owner}/{repo}/commits/${request.commitSha}/status?per_page=100`],
  })
  return COMMIT_STATUS_SCHEMA.parse(JSON.parse(output)).statuses
}
