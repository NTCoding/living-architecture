import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class TestLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestLoadError'
  }
}

describe('ShippedArchivePage', () => {
  it('lists an epic that has shipped', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
  })

  it('opens the workspace of the epic whose row the reader presses', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    await user.click(await screen.findByText(/Phase 12/))

    expect(await screen.findByText('Stages (8)')).toBeInTheDocument()
  })

  it('leaves out the ticket count of an epic that has no tickets', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const archive = await client.getShippedArchive()
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({
      epics: archive.epics.map((epic) => ({ ...epic, mergedTicketCount: 0, totalTicketCount: 0 })),
    })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
    expect(screen.queryByText(/tickets merged/)).not.toBeInTheDocument()
  })

  it('lists the shipped epics when the reader presses Retry after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalShipped = client.getShippedArchive.bind(client)
    vi.spyOn(client, 'getShippedArchive')
      .mockRejectedValueOnce(new TestLoadError('Shipped offline'))
      .mockRejectedValueOnce(new TestLoadError('Shipped offline'))
      .mockImplementation(originalShipped)

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)
    expect(await screen.findByText('Shipped archive failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
  })

  it('lists the epics with a notice when Can’t connect to GitHub', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const archive = await client.getShippedArchive()
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({
      ...archive,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
    expect(screen.getByText('Can’t connect to GitHub')).toBeInTheDocument()
    expect(screen.queryByText(/tickets merged/)).not.toBeInTheDocument()
  })
})
