import type { CommandOutput, CommandRequest } from '../process/run-command'
import { requireSuccess } from '../process/run-command'

/** @riviere-role external-client-model */
export interface GithubRequest {
  readonly workingDirectory: string
  readonly arguments: readonly string[]
}

const UNKNOWN_NUMBER = /Could not resolve to (an? .+?) with the number of (\d+)/

/** @riviere-role external-client-error */
export class UnknownGithubNumber extends Error {
  constructor(what: string, number: string) {
    super(`This repository doesn't have ${what} with the number ${number}.`)
    this.name = 'UnknownGithubNumber'
  }
}

/** @riviere-role external-client-service */
export function toGithubCommand(request: GithubRequest): CommandRequest {
  return {
    command: 'gh',
    arguments: request.arguments,
    workingDirectory: request.workingDirectory,
  }
}

/** @riviere-role external-client-service */
export async function ghOutput(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: GithubRequest,
): Promise<string> {
  const command = toGithubCommand(request)
  const output = await runCommand(command)
  const [, what, number] = UNKNOWN_NUMBER.exec(output.stderr) ?? []
  if (what !== undefined && number !== undefined) {
    throw new UnknownGithubNumber(what.replace('PullRequest', 'pull request'), number)
  }
  return requireSuccess(output, command)
}
