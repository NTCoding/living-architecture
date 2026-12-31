import type {
  GitHubBranchPullRequest,
  GitHubCliFilesClient,
} from '../../../../infra/external-clients/github-cli/github-cli-files-client'

/** @riviere-role data-access-storage */
export function planBranchPrefixOf(epicSlug: string): string {
  return `plan/${epicSlug}/`
}

/**
 * @riviere-role data-access-storage
 * The open pull request that the factory made for the plan of an epic.
 */
export function findPlanPullRequest(
  github: GitHubCliFilesClient,
  epicSlug: string,
): Promise<GitHubBranchPullRequest | undefined> {
  return github.findOpenPullRequest(planBranchPrefixOf(epicSlug))
}
