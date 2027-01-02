/** @riviere-role published-language-enumeration */
export const GITHUB_CHECKS_STATUSES = ['waiting', 'passed', 'failed', 'left-out'] as const

/** @riviere-role published-language-enumeration-type */
export type GithubChecksStatus = (typeof GITHUB_CHECKS_STATUSES)[number]

/**
 * What the factory saw of the checks that GitHub runs on the pull request. A person can leave them
 * out, which means that the run went on without them.
 * @riviere-role published-language-data-structure
 */
export interface GithubChecks {
  readonly status: GithubChecksStatus
  readonly failed: readonly { readonly name: string; readonly url: string }[]
}
