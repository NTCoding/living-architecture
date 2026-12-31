import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { GitHubCliUnavailableError } from '../../../../infra/external-clients/github-cli/github-cli-error'

/**
 * @riviere-role data-access-storage
 * Runs work that needs GitHub, and reports a failure of gh in the words of issue tracking.
 */
export async function withIssueTracker<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof GitHubCliUnavailableError) {
      throw new IssueTrackerUnavailableError(error.reason)
    }
    throw error
  }
}
