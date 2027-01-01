import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC_AT_THE_PRD = 'software-factory-ux'
const EPIC_WITH_PLANNING_COMPLETE = 'role-check-incremental-cache'

function openPage(address: string): LocalFactoryClient {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(<FactoryApp client={client} initialEntries={[address]} />)
  return client
}

async function reopenTheProblemDefinition(): Promise<void> {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Reopen this stage' }))
  await user.click(await screen.findByRole('button', { name: 'Reopen' }))
}

describe('approving a stage from the page', () => {
  it('shows the next stage of an epic that was opened at one of its stages', async () => {
    openPage(`/epics/${EPIC_WITH_PLANNING_COMPLETE}?stage=problem-definition`)
    await reopenTheProblemDefinition()

    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(
      await screen.findByRole('heading', { name: /^Solution Exploration:/ }),
    ).toBeInTheDocument()
  })
})

describe('reopening an earlier stage from the page', () => {
  it('takes the epic back to that stage', async () => {
    const client = openPage(`/epics/${EPIC_AT_THE_PRD}?stage=problem-definition`)

    await reopenTheProblemDefinition()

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

    await reopenTheProblemDefinition()

    expect(
      await screen.findByText('Cannot return a shipped epic to a planning stage.'),
    ).toBeInTheDocument()
  })
})

describe('marking an epic as shipped from the page', () => {
  it('stores the epic as shipped', async () => {
    const client = openPage(`/epics/${EPIC_WITH_PLANNING_COMPLETE}`)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Mark as shipped' })).toBeEnabled()
    })
    await userEvent.click(screen.getByRole('button', { name: 'Mark as shipped' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /^Mark as shipped/ }),
    )

    await waitFor(async () => {
      const { epic } = await client.getEpicWorkspace(EPIC_WITH_PLANNING_COMPLETE)
      expect(epic.archiveState).toBe('shipped')
    })
  })
})
