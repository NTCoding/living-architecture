import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_ISSUES_PATH } from './seed-sandbox'

const ISSUE_TRACKER_SOURCES = ['github', 'fixture'] as const
const VALUE_FLAGS = ['--artifacts-dir', '--issue-tracker', '--issues-file'] as const

type IssueTrackerSource = (typeof ISSUE_TRACKER_SOURCES)[number]

export type MockAgentOptions =
  | {
      readonly issueTracker: 'fixture'
      readonly artifactsDirectory: string
      readonly issuesFilePath: string
    }
  | { readonly issueTracker: 'github'; readonly artifactsDirectory: string }

export class InvalidMockAgentOptionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidMockAgentOptionError'
  }
}

function flagValue(
  argv: readonly string[],
  flag: (typeof VALUE_FLAGS)[number],
): string | undefined {
  const index = argv.findIndex((argument) => argument === flag)
  if (index === -1) {
    return undefined
  }
  const value = argv[index + 1]
  if (value === undefined || VALUE_FLAGS.some((known) => known === value)) {
    throw new InvalidMockAgentOptionError(`${flag} needs a value.`)
  }
  return value
}

function issueTrackerSource(argv: readonly string[]): IssueTrackerSource {
  const source = flagValue(argv, '--issue-tracker')
  if (source === undefined) {
    return 'github'
  }
  const matched = ISSUE_TRACKER_SOURCES.find((known) => known === source)
  if (matched === undefined) {
    throw new InvalidMockAgentOptionError(
      `--issue-tracker must be one of ${ISSUE_TRACKER_SOURCES.join(', ')}.`,
    )
  }
  return matched
}

/**
 * The agent reads the same tracker flags as the BFF so a sandbox run opens the fixture issues file
 * and a live run opens real GitHub issues.
 */
export function parseMockAgentOptions(argv: readonly string[]): MockAgentOptions {
  const artifactsDirectory = flagValue(argv, '--artifacts-dir') ?? SANDBOX_ARTIFACTS_DIRECTORY
  if (issueTrackerSource(argv) === 'fixture') {
    return {
      issueTracker: 'fixture',
      artifactsDirectory,
      issuesFilePath: flagValue(argv, '--issues-file') ?? SANDBOX_ISSUES_PATH,
    }
  }
  return { issueTracker: 'github', artifactsDirectory }
}
