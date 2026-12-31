import path from 'node:path'
import { sandboxIssuesFileOf } from './issue-tracker-cli'

const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const ISSUE_TRACKER_FLAG = '--issue-tracker'
const ISSUES_FILE_FLAG = '--issues-file'
const VALUE_FLAGS: readonly string[] = [
  ARTIFACTS_DIRECTORY_FLAG,
  ISSUE_TRACKER_FLAG,
  ISSUES_FILE_FLAG,
]
const ARTIFACTS_DIRECTORY_VARIABLE = 'FACTORY_ARTIFACTS_DIR'

/** @riviere-role cli-error */
export class UnreadableAgentOption extends Error {
  constructor(detail: string) {
    super(
      `The agent takes "${ARTIFACTS_DIRECTORY_FLAG} <path>", "${ISSUE_TRACKER_FLAG} github" and "${ISSUE_TRACKER_FLAG} fixture ${ISSUES_FILE_FLAG} <path>", and this is none of them: ${detail}`,
    )
    this.name = 'UnreadableAgentOption'
  }
}

/** @riviere-role main */
export interface AgentOptions {
  readonly artifactsDirectory: string
  /** The JSON file a run keeps its issues in, or nothing when it opens them on GitHub. */
  readonly issuesFilePath: string | undefined
}

/**
 * The planning directory an agent works in and where it opens issues. The person names both, with the
 * same options the page runs with. An agent that is only given a planning directory opens its issues in
 * the sandbox the directory is in, and on GitHub when it is in none.
 * @riviere-role main
 */
export function agentOptionsOf(input: {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly defaultArtifactsDirectory: string
}): AgentOptions {
  refuseUnknownArguments(input.argv)
  const configured = input.environment[ARTIFACTS_DIRECTORY_VARIABLE]?.trim()
  const artifactsDirectory = path.resolve(
    valueOf(input.argv, ARTIFACTS_DIRECTORY_FLAG) ??
      (configured === undefined || configured === ''
        ? input.defaultArtifactsDirectory
        : configured),
  )
  return { artifactsDirectory, issuesFilePath: issuesFileOf(input.argv, artifactsDirectory) }
}

function issuesFileOf(argv: readonly string[], artifactsDirectory: string): string | undefined {
  const tracker = valueOf(argv, ISSUE_TRACKER_FLAG)
  const issuesFile = valueOf(argv, ISSUES_FILE_FLAG)
  if (tracker === undefined && issuesFile === undefined) {
    return sandboxIssuesFileOf(artifactsDirectory)
  }
  if (tracker === 'github' && issuesFile === undefined) {
    return undefined
  }
  if (tracker === 'fixture' && issuesFile !== undefined) {
    return path.resolve(issuesFile)
  }
  throw new UnreadableAgentOption(`"${argv.join(' ')}"`)
}

function valueOf(argv: readonly string[], flag: string): string | undefined {
  const index = argv.indexOf(flag)
  if (index === -1) {
    return undefined
  }
  const value = argv[index + 1]
  if (value === undefined || VALUE_FLAGS.includes(value)) {
    throw new UnreadableAgentOption(`"${flag}" without a value`)
  }
  return value
}

function refuseUnknownArguments(argv: readonly string[]): void {
  const unknown = argv.filter(
    (argument, index) =>
      !VALUE_FLAGS.includes(argument) && !VALUE_FLAGS.includes(String(argv[index - 1])),
  )
  if (unknown.length > 0) {
    throw new UnreadableAgentOption(`"${unknown.join(' ')}"`)
  }
}
