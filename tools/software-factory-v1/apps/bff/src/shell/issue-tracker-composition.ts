import {
  createCanonicalIssueFixtures,
  GitHubCliClient,
  GitHubCliFilesClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
  type GitHubCommandRunner,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  GetPlanOnGitHub,
  PlanDirectory,
  PlanOnGitHubLoader,
  PlanPullRequestStorage,
  StandInGhJsonFile,
} from '@software-factory/issue-tracking-use-cases/node'
import type { EpicsEntrypointInput } from '../features/epics/entrypoint/epics/entrypoint'
import type { PlanOnGitHubEntrypointInput } from '../features/plan-on-github/entrypoint/plan-on-github/entrypoint'

const GITHUB_CLI_CACHE_TTL_MILLISECONDS = 120_000

interface IssueTrackerSelection {
  readonly issueTracker: 'github' | 'fixture'
  readonly issuesFilePath?: string | undefined
  readonly artifactsDirectory: string
}

type PlansOnGitHub = Pick<PlanOnGitHubEntrypointInput, 'getPlanOnGitHub' | 'storePlan'>

interface ComposedIssueTracker {
  readonly issueTracker: GitHubCliIssueTrackerLoader
  readonly closeMilestone: EpicsEntrypointInput['closeMilestone']
  readonly assignIssueToMe: (issueNumber: number) => Promise<void>
  readonly plansOnGitHub: PlansOnGitHub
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

function composePlansOnGitHub(gh: GitHubCommandRunner, artifactsDirectory: string): PlansOnGitHub {
  const github = new GitHubCliFilesClient(gh)
  const plans = new PlanDirectory(artifactsDirectory)
  const pullRequests = new PlanPullRequestStorage(github, plans, () => new Date())
  return {
    getPlanOnGitHub: new GetPlanOnGitHub(new PlanOnGitHubLoader(github, plans)),
    storePlan: (epicSlug) => pullRequests.store(epicSlug),
  }
}

function composeGithubIssueTracker(artifactsDirectory: string): ComposedIssueTracker {
  const gh = createGhCommandRunner()
  const githubCli = new GitHubCliClient(gh, {
    cacheTtlMilliseconds: GITHUB_CLI_CACHE_TTL_MILLISECONDS,
  })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(githubCli),
    closeMilestone: (title) => closeMilestoneOn(githubCli, title),
    assignIssueToMe: (issueNumber) => githubCli.assignIssueToMe(issueNumber),
    plansOnGitHub: composePlansOnGitHub(gh, artifactsDirectory),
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
    return composeGithubIssueTracker(options.artifactsDirectory)
  }
  const gh = standInGhOf(options.issuesFilePath)
  const standIn = new GitHubCliClient(gh, { cacheTtlMilliseconds: 0 })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(standIn),
    closeMilestone: (title) => closeMilestoneOn(standIn, title),
    assignIssueToMe: (issueNumber) => standIn.assignIssueToMe(issueNumber),
    plansOnGitHub: composePlansOnGitHub(gh, options.artifactsDirectory),
    githubCli: undefined,
  }
}
