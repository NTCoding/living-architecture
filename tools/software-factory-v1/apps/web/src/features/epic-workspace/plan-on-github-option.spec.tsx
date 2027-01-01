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
  const summary = within(await screen.findByRole('region', { name: 'Planning is complete' }))
  return { summary, readPlan, putPlan }
}

describe('PlanOnGitHubOption', () => {
  it('opens a pull request with a plan that is not on GitHub', async () => {
    const { summary, readPlan, putPlan } = await openEpicWith({ status: 'missing' })
    const button = await summary.findByRole('button', { name: 'Open a pull request' })
    readPlan.mockResolvedValue(inPullRequest(false))

    await userEvent.click(button)

    expect(putPlan).toHaveBeenCalledWith(EPIC)
    expect(await summary.findByRole('link', { name: 'pull request #610' })).toHaveAttribute(
      'href',
      'https://github.com/NTCoding/living-architecture/pull/610',
    )
  })

  it.each<{ plan: PlanOnGitHub; sentence: RegExp; button: string }>([
    {
      plan: { status: 'outdated' },
      sentence: /GitHub has an older plan/,
      button: 'Open a pull request',
    },
    {
      plan: inPullRequest(true),
      sentence: /It doesn’t have your latest changes yet/,
      button: 'Update the pull request',
    },
  ])('offers “$button” for a plan with later changes', async ({ plan, sentence, button }) => {
    const { summary } = await openEpicWith(plan)

    expect(await summary.findByText(sentence)).toBeInTheDocument()
    expect(summary.getByRole('button', { name: button })).toBeEnabled()
  })

  it.each<{ plan: PlanOnGitHub; sentence: RegExp }>([
    { plan: { status: 'on-main' }, sentence: /The plan is on the main branch/ },
    { plan: inPullRequest(false), sentence: /with the plan, so that the agents can read it/ },
  ])('offers no pull request for a plan that is $plan.status', async ({ plan, sentence }) => {
    const { summary } = await openEpicWith(plan)

    await summary.findByText(sentence)

    expect(summary.queryByRole('button', { name: /pull request/ })).not.toBeInTheDocument()
  })

  it('links to the pull request that waits for the person', async () => {
    const { summary } = await openEpicWith(inPullRequest(false))

    expect(await summary.findByRole('link', { name: 'Open the pull request' })).toHaveAttribute(
      'href',
      'https://github.com/NTCoding/living-architecture/pull/610',
    )
  })

  it('shows that the factory checks GitHub until it knows where the plan is', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getPlanOnGitHub').mockReturnValue(new Promise(() => undefined))
    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC}`]} />)

    expect(await screen.findByText('Checking whether the plan is on GitHub')).toBeInTheDocument()
  })

  it('shows why GitHub refused the plan', async () => {
    const { summary, putPlan } = await openEpicWith({ status: 'missing' })
    putPlan.mockRejectedValue(new GitHubRefusal('gh auth login'))

    await userEvent.click(await summary.findByRole('button', { name: 'Open a pull request' }))

    expect(await summary.findByRole('alert')).toHaveTextContent('gh auth login')
    expect(summary.getByRole('button', { name: 'Open a pull request' })).toBeEnabled()
  })

  it('shows why the plan could not be read from GitHub', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getPlanOnGitHub').mockRejectedValue(new GitHubRefusal('gh is not installed'))
    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC}`]} />)

    expect(await screen.findByText('gh is not installed')).toBeInTheDocument()
  })
})
