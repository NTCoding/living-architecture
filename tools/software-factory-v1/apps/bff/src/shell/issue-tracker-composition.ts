import {
  createCanonicalIssueFixtures,
  GitHubCliClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  StandInGhJsonFile,
} from '@software-factory/issue-tracking-use-cases/node'
import type { EpicsEntrypointInput } from '../features/epics/entrypoint/epics/entrypoint'

const GITHUB_CLI_CACHE_TTL_MILLISECONDS = 120_000

interface IssueTrackerSelection {
  readonly issueTracker: 'github' | 'fixture'
  readonly issuesFilePath?: string | undefined
}

interface ComposedIssueTracker {
  readonly issueTracker: GitHubCliIssueTrackerLoader
  readonly closeMilestone: EpicsEntrypointInput['closeMilestone']
  readonly assignIssueToMe: (issueNumber: number) => Promise<void>
  readonly githubCli: GitHubCliClient | undefined
}

async function closeMilestoneOn(
  githubCli: GitHubCliClient,
  title: string | undefined,
): ReturnType<EpicsEntrypointInput['closeMilestone']> {
  if (title === undefined) {
    return {}
  }
  try {
    await githubCli.closeMilestone(title)
    return {}
  } catch (error) {
    return {
      leftOpen: `Its GitHub milestone "${title}" is still open, so close it on GitHub. ${String(error)}`,
    }
  }
}

function composeGithubIssueTracker(): ComposedIssueTracker {
  const githubCli = new GitHubCliClient(createGhCommandRunner(), {
    cacheTtlMilliseconds: GITHUB_CLI_CACHE_TTL_MILLISECONDS,
  })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(githubCli),
    closeMilestone: (title) => closeMilestoneOn(githubCli, title),
    assignIssueToMe: (issueNumber) => githubCli.assignIssueToMe(issueNumber),
    githubCli,
  }
}

function standInGhOf(issuesFilePath: string | undefined): StandInGh {
  const issues = createCanonicalIssueFixtures()
  return issuesFilePath === undefined
    ? StandInGh.fromRecords(issues)
    : new StandInGh(new StandInGhJsonFile(issuesFilePath, issues))
}

/** @riviere-role main */
export function composeIssueTracker(options: IssueTrackerSelection): ComposedIssueTracker {
  if (options.issueTracker !== 'fixture') {
    return composeGithubIssueTracker()
  }
  const standIn = new GitHubCliClient(standInGhOf(options.issuesFilePath), {
    cacheTtlMilliseconds: 0,
  })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(standIn),
    closeMilestone: (title) => closeMilestoneOn(standIn, title),
    assignIssueToMe: (issueNumber) => standIn.assignIssueToMe(issueNumber),
    githubCli: undefined,
  }
}
