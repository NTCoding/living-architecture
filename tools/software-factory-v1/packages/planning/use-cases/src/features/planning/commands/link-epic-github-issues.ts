import type { EpicSnapshot } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface LinkEpicGithubIssuesInput {
  readonly epicSlug: string
  readonly githubMilestone: string
  readonly githubIssueNumbers: readonly number[]
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface LinkEpicGithubIssuesResult {
  readonly epic: EpicSnapshot
}

/** @riviere-role command-use-case */
export class LinkEpicGithubIssues {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: LinkEpicGithubIssuesInput): Promise<LinkEpicGithubIssuesResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const updated = epic.linkGithubIssues({
      githubMilestone: input.githubMilestone,
      githubIssueNumbers: input.githubIssueNumbers,
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    await this.epics.save(epic)
    return { epic: updated }
  }
}
