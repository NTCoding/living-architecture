import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC = 'role-check-incremental-cache'

class GitHubRefusal extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'GitHubRefusal'
  }
}

function inPullRequest(hasNewerChanges: boolean): PlanOnGitHub {
  return {
    status: 'in-pull-request',
    pullRequest: { number: 610, url: 'https://github.com/NTCoding/living-architecture/pull/610' },
    hasNewerChanges,
  }
}

async function openEpicWith(plan: PlanOnGitHub) {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  const readPlan = vi.spyOn(client, 'getPlanOnGitHub').mockResolvedValue(plan)
  const putPlan = vi.spyOn(client, 'putPlanOnGitHub').mockResolvedValue()
  render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC}`]} />)
  const summary = within(await screen.findByRole('region', { name: 'Planning completion summary' }))
  return { summary, readPlan, putPlan }
}

describe('PlanOnGitHubOption', () => {
  it('opens a pull request with a plan that is not on GitHub', async () => {
    const { summary, readPlan, putPlan } = await openEpicWith({ status: 'missing' })
    const button = await summary.findByRole('button', { name: 'Open a pull request with the plan' })
    readPlan.mockResolvedValue(inPullRequest(false))

    await userEvent.click(button)

    expect(putPlan).toHaveBeenCalledWith(EPIC)
    expect(await summary.findByRole('link', { name: 'pull request #610' })).toHaveAttribute(
      'href',
      'https://github.com/NTCoding/living-architecture/pull/610',
    )
  })

  it('says that the agents can’t read a plan that is not on GitHub', async () => {
    const { summary } = await openEpicWith({ status: 'missing' })

    expect(
      await summary.findByText(
        'The agents read the plan of an epic from the main branch. This plan isn’t there yet.',
      ),
    ).toBeInTheDocument()
  })

  it.each<{ plan: PlanOnGitHub; sentence: RegExp; button: string }>([
    {
      plan: { status: 'outdated' },
      sentence: /The main branch has an older version of this plan/,
      button: 'Open a pull request with the new version',
    },
    {
      plan: inPullRequest(true),
      sentence: /Your latest changes aren’t in it yet/,
      button: 'Add my latest changes to the pull request',
    },
  ])('offers “$button” for a plan with later changes', async ({ plan, sentence, button }) => {
    const { summary } = await openEpicWith(plan)

    expect(await summary.findByText(sentence)).toBeInTheDocument()
    expect(summary.getByRole('button', { name: button })).toBeEnabled()
  })

  it.each<{ plan: PlanOnGitHub; sentence: RegExp }>([
    {
      plan: { status: 'on-main' },
      sentence: /The plan is on the main branch, so the agents can read it/,
    },
    { plan: inPullRequest(false), sentence: /so that the agents can read the plan/ },
  ])('offers no pull request for a plan that is $plan.status', async ({ plan, sentence }) => {
    const { summary } = await openEpicWith(plan)

    await summary.findByText(sentence)

    expect(summary.queryByRole('button', { name: /pull request/ })).not.toBeInTheDocument()
  })

  it('shows why GitHub refused the plan', async () => {
    const { summary, putPlan } = await openEpicWith({ status: 'missing' })
    putPlan.mockRejectedValue(new GitHubRefusal('gh auth login'))

    await userEvent.click(
      await summary.findByRole('button', { name: 'Open a pull request with the plan' }),
    )

    expect(await summary.findByRole('alert')).toHaveTextContent('gh auth login')
    expect(summary.getByRole('button', { name: 'Open a pull request with the plan' })).toBeEnabled()
  })

  it('shows why the plan could not be read from GitHub', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getPlanOnGitHub').mockRejectedValue(new GitHubRefusal('gh is not installed'))
    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC}`]} />)

    expect(await screen.findByText('gh is not installed')).toBeInTheDocument()
  })
})
