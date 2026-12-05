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

describe('ShippedArchivePage', () => {
  it('renders shipped epics navigating to workspace on row click', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
    await user.click(screen.getByText(/Phase 12/))

    expect(await screen.findByText('Stages (8)')).toBeInTheDocument()
  })

  it('recovers from a Shipped Archive load error when Retry is clicked', async () => {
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
})
