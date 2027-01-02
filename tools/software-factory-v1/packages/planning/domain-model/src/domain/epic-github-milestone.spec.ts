import { describe, expect, it } from 'vitest'
import { EpicGitHubMilestone } from '../index'

describe('EpicGitHubMilestone', () => {
  it('has the title of the milestone that the epic already has', () => {
    const milestone = EpicGitHubMilestone.fromEpic({
      slug: 'role-cache',
      githubMilestone: 'role-check-incremental-cache',
    })

    expect(milestone.title).toBe('role-check-incremental-cache')
  })

  it('has the slug of the epic as its title when the epic has no milestone', () => {
    expect(EpicGitHubMilestone.fromEpic({ slug: 'role-cache' }).title).toBe('role-cache')
  })
})
