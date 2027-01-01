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

describe('InboxPage', () => {
  it('opens the run of a suspended ticket when the reader presses its item', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    await user.click(await screen.findByText(/#411 has a question for you/i))

    expect(
      await screen.findByRole('heading', { name: 'The factory has a question' }),
    ).toBeInTheDocument()
  })

  it('heads the page “Items Waiting on You”', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()
  })

  it('shows only the items of the type the reader filters by', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    await screen.findByText(/awaiting PRD sign-off/i)

    await user.selectOptions(screen.getByLabelText('Filter by type'), 'execution-suspended')

    expect(await screen.findByText(/#411 has a question for you/i)).toBeInTheDocument()
    expect(screen.queryByText(/awaiting PRD sign-off/i)).not.toBeInTheDocument()
  })

  it('shows the items of every type when the reader filters by all', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    await screen.findByText(/awaiting PRD sign-off/i)
    await user.selectOptions(screen.getByLabelText('Filter by type'), 'execution-suspended')
    await screen.findByText(/#411 has a question for you/i)

    await user.selectOptions(screen.getByLabelText('Filter by type'), 'all')

    expect(await screen.findByText(/awaiting PRD sign-off/i)).toBeInTheDocument()
  })

  it('shows the inbox when the reader presses Retry after a load error', async () => {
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

    expect(await screen.findByText(/#411 has a question for you/i)).toBeInTheDocument()
  })

  it('shows the items with a notice when GitHub gives no answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const inbox = await client.getInbox()
    vi.spyOn(client, 'getInbox').mockResolvedValue({
      ...inbox,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByText(/#411 has a question for you/i)).toBeInTheDocument()
    expect(screen.getByText('GitHub gives no answer')).toBeInTheDocument()
  })
})
