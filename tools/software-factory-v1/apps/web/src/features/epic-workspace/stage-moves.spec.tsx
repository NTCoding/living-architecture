import {
  createCanonicalIssueFixtures,
  type StandInGhRecords,
} from '@software-factory/issue-tracking-use-cases'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC_AT_THE_PRD = 'software-factory-ux'
const EPIC_WITH_PLANNING_COMPLETE = 'role-check-incremental-cache'

function gitHubWithEveryIssueClosed(): StandInGhRecords {
  const records = createCanonicalIssueFixtures()
  return {
    ...records,
    issues: records.issues.map((issue) => ({ ...issue, state: 'CLOSED' })),
  }
}

function openPage(address: string, issueSeed?: StandInGhRecords): LocalFactoryClient {
  const client = new LocalFactoryClient({ storage: createMemoryStorage(), issueSeed })
  render(<FactoryApp client={client} initialEntries={[address]} />)
  return client
}

async function returnToTheProblemDefinition(): Promise<void> {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Return to this stage' }))
  await user.click(await screen.findByRole('button', { name: 'Return' }))
}

describe('approving a stage from the page', () => {
  it('shows the next stage of an epic that was opened at one of its stages', async () => {
    openPage(`/epics/${EPIC_WITH_PLANNING_COMPLETE}?stage=problem-definition`)
    await returnToTheProblemDefinition()

    await userEvent.click(await screen.findByRole('button', { name: 'APPROVE' }))

    expect((await screen.findAllByText(/STAGE 2 OF 8/))[0]).toBeInTheDocument()
  })
})

describe('returning to an earlier stage from the page', () => {
  it('takes the epic back to that stage', async () => {
    const client = openPage(`/epics/${EPIC_AT_THE_PRD}?stage=problem-definition`)

    await returnToTheProblemDefinition()

    await waitFor(async () => {
      const { epic } = await client.getEpicWorkspace(EPIC_AT_THE_PRD)
      expect(epic.stage).toBe('problem-definition')
    })
  })

  it('shows why the factory refused', async () => {
    const client = openPage(`/epics/${EPIC_AT_THE_PRD}?stage=problem-definition`)
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(
      new RangeError('Cannot return a shipped epic to a planning stage.'),
    )

    await returnToTheProblemDefinition()

    expect(
      await screen.findByText('Cannot return a shipped epic to a planning stage.'),
    ).toBeInTheDocument()
  })
})

describe('marking an epic as shipped from the page', () => {
  it('stores the epic as shipped', async () => {
    const client = openPage(`/epics/${EPIC_WITH_PLANNING_COMPLETE}`, gitHubWithEveryIssueClosed())

    await userEvent.click(await screen.findByRole('button', { name: 'Mark this epic as shipped' }))

    await waitFor(async () => {
      const { epic } = await client.getEpicWorkspace(EPIC_WITH_PLANNING_COMPLETE)
      expect(epic.archiveState).toBe('shipped')
    })
  })
})
