import type { EpicSnapshot } from '@software-factory/planning-published-language'

/**
 * @riviere-role value-object
 * The GitHub milestone that has the issues of one epic. An epic without a milestone gets one with
 * the slug of the epic as its title.
 */
export class EpicGitHubMilestone {
  declare private readonly brand: 'EpicGitHubMilestone'

  private constructor(readonly title: string) {}

  static fromEpic(epic: Pick<EpicSnapshot, 'githubMilestone' | 'slug'>): EpicGitHubMilestone {
    return new EpicGitHubMilestone(epic.githubMilestone ?? epic.slug)
  }
}
