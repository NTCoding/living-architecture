import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GitHubCliFilesClient } from '../../../../index'
import { PlanDirectory, PlanPullRequestStorage, PlanWithoutDocumentsError } from '../../../../node'
import { EPIC_SLUG, PlanCheckout, REPOSITORY_PATH_OF_PLAN } from './__fixtures__/plan-checkout'

const BRANCH = 'plan/invoice-export/20261231T101530000'
const held: { checkout: PlanCheckout | undefined } = { checkout: undefined }

function checkout(): PlanCheckout {
  held.checkout ??= new PlanCheckout()
  return held.checkout
}

describe('PlanPullRequestStorage', () => {
  beforeEach(() => {
    checkout().write('prd.md', '# Invoice export\n')
    checkout().write('questions/prd.yml', 'rounds: []\n')
  })

  afterEach(() => {
    checkout().remove()
    held.checkout = undefined
  })

  it('opens a pull request with every file of the plan', async () => {
    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().pullRequestTitles()).toStrictEqual([
      'docs(planning): put the plan of invoice-export on main',
    ])
    expect(checkout().filesOnBranch(BRANCH)).toStrictEqual([
      `${REPOSITORY_PATH_OF_PLAN}/prd.md`,
      `${REPOSITORY_PATH_OF_PLAN}/questions/prd.yml`,
    ])
  })

  it('has the ideas that the plan puts off for later, and no other ideas', async () => {
    checkout().write('prd.md', '- CSV files: `project-memory/ideas/csv-export/idea.md`.\n')
    checkout().writeIdea('csv-export', '# CSV export\n')
    checkout().writeIdea('dark-mode', '# Dark mode\n')

    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().filesOnBranch(BRANCH)).toStrictEqual([
      `${REPOSITORY_PATH_OF_PLAN}/prd.md`,
      `${REPOSITORY_PATH_OF_PLAN}/questions/prd.yml`,
      'project-memory/ideas/csv-export/idea.md',
    ])
  })

  it('leaves out an idea that nobody wrote down', async () => {
    checkout().write('prd.md', '- CSV files: `project-memory/ideas/csv-export/idea.md`.\n')

    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().filesOnBranch(BRANCH)).toHaveLength(2)
  })

  it("leaves out the files in which an agent keeps an answer that it didn't hand in", async () => {
    checkout().write('.agent-answer.md', 'unfinished')

    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().filesOnBranch(BRANCH)).toHaveLength(2)
  })

  it('puts a later version in the same pull request', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().write('delivery.md', '# Delivery plan\n')
    checkout().delete('questions/prd.yml')

    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().pullRequestTitles()).toHaveLength(1)
    expect(checkout().filesOnBranch(BRANCH)).toStrictEqual([
      `${REPOSITORY_PATH_OF_PLAN}/delivery.md`,
      `${REPOSITORY_PATH_OF_PLAN}/prd.md`,
    ])
  })

  it('opens one pull request when 2 requests store the same new plan at the same moment', async () => {
    const storage = checkout().storage()

    await Promise.all([storage.store(EPIC_SLUG), storage.store(EPIC_SLUG)])

    expect(checkout().pullRequestTitles()).toHaveLength(1)
  })

  it('stores a plan after an earlier request for the same plan failed', async () => {
    const storage = checkout().storage()
    checkout().delete('prd.md')
    await expect(storage.store(EPIC_SLUG)).rejects.toThrow(PlanWithoutDocumentsError)
    checkout().write('prd.md', '# Invoice export\n')

    await storage.store(EPIC_SLUG)

    expect(checkout().pullRequestTitles()).toHaveLength(1)
  })

  it('opens nothing when main already has the plan', async () => {
    await checkout().storage().store(EPIC_SLUG)
    checkout().mergePullRequest()

    await checkout().storage().store(EPIC_SLUG)

    expect(checkout().branchNames()).toStrictEqual(['main'])
  })

  it('reports why GitHub is not available', async () => {
    const plans = new PlanDirectory(checkout().plansDirectory())
    const github = new GitHubCliFilesClient({
      runGhCommand: () => Promise.resolve({ exitCode: 4, stdout: '', stderr: 'gh auth login' }),
    })

    await expect(
      new PlanPullRequestStorage(github, plans, () => new Date()).store(EPIC_SLUG),
    ).rejects.toThrow(IssueTrackerUnavailableError)
  })

  it('throws PlanWithoutDocumentsError for an epic without documents', async () => {
    await expect(checkout().storage().store('nothing-yet')).rejects.toThrow(
      'The epic "nothing-yet" has no documents to put on GitHub.',
    )
  })
})
