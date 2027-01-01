import { render, screen, within } from '@testing-library/react'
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

    expect(await screen.findByRole('button', { name: /Phase 12/ })).toBeInTheDocument()
  })

  it('opens the workspace of the epic whose row the person presses', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    await user.click(await screen.findByRole('button', { name: /Phase 12/ }))

    expect(await screen.findByText('This epic is shipped')).toBeInTheDocument()
  })

  it('says when an epic has no tickets', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const archive = await client.getShippedArchive()
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({
      epics: archive.epics.map((epic) => ({ ...epic, mergedTicketCount: 0, totalTicketCount: 0 })),
    })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    const table = await screen.findByRole('region', { name: '3 shipped epics' })
    expect(within(table).getAllByText('No tickets')).toHaveLength(archive.epics.length)
  })

  it('puts the epic that was finished last first, and sorts the same day by title', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const epic = { code: 'EP-11', summary: '', mergedTicketCount: 1, totalTicketCount: 1 }
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({
      epics: [
        { ...epic, slug: 'a', title: 'Phase 10', updatedAt: '2026-11-20T11:00:00.000Z' },
        { ...epic, slug: 'b', title: 'Phase 9', updatedAt: '2026-11-20T09:00:00.000Z' },
        { ...epic, slug: 'c', title: 'Phase 11', updatedAt: '2026-11-28T09:00:00.000Z' },
      ],
    })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    const table = await screen.findByRole('region', { name: '3 shipped epics' })
    expect(
      within(table)
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toStrictEqual(['Phase 11', 'Phase 9', 'Phase 10'])
  })

  it('says how an epic gets here when none is shipped', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({ epics: [] })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText('No shipped epics yet')).toBeVisible()
  })

  it('lists the shipped epics when the person presses Try again after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalShipped = client.getShippedArchive.bind(client)
    vi.spyOn(client, 'getShippedArchive')
      .mockRejectedValueOnce(new TestLoadError('Shipped offline'))
      .mockRejectedValueOnce(new TestLoadError('Shipped offline'))
      .mockImplementation(originalShipped)

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)
    expect(await screen.findByText('The shipped epics did not load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: /Phase 12/ })).toBeInTheDocument()
  })

  it('lists the epics with a notice when GitHub does not answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const archive = await client.getShippedArchive()
    vi.spyOn(client, 'getShippedArchive').mockResolvedValue({
      ...archive,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    const table = await screen.findByRole('region', { name: '3 shipped epics' })
    expect(screen.getByText('The factory can’t read GitHub')).toBeInTheDocument()
    expect(within(table).getAllByText('Unknown')).toHaveLength(archive.epics.length)
  })
})
