import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class TestLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestLoadError'
  }
}

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

describe('InboxPage', () => {
  it('opens the linked execution run when clicking an execution attention item', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()
    const suspendedItem = await screen.findByText(/#411 suspended/i)
    await user.click(suspendedItem)

    expect(await screen.findByText(/Run waiting for input/i)).toBeInTheDocument()
  })

  it('filters Inbox items by selected item type restoring all items on all selection', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    await screen.findByRole('heading', { name: 'Items Waiting on You' })
    await user.selectOptions(screen.getByLabelText('Filter by type'), 'execution-suspended')

    expect(await screen.findByText(/#411 suspended/i)).toBeInTheDocument()
    expect(screen.queryByText(/awaiting PRD sign-off/i)).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Filter by type'), 'all')

    expect(await screen.findByText(/awaiting PRD sign-off/i)).toBeInTheDocument()
  })

  it('recovers from an Inbox load error when Retry is clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalInbox = client.getInbox.bind(client)
    vi.spyOn(client, 'getInbox')
      .mockRejectedValueOnce(new TestLoadError('Inbox offline'))
      .mockRejectedValueOnce(new TestLoadError('Inbox offline'))
      .mockImplementation(originalInbox)

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    expect(await screen.findByText('Director inbox failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText(/#411 suspended/i)).toBeInTheDocument()
  })
})
