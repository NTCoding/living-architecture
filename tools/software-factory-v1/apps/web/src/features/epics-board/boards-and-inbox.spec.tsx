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

describe('All Epics, Planning Board, Shipped Archive, and Inbox screens', () => {
  it('renders All Epics three columns and creates a new epic via modal', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.getByText('01 · Planning')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Epic' }))
    await user.type(screen.getByLabelText('Title'), 'Telemetry Inspector')
    await user.type(screen.getByLabelText('Summary'), 'Inspect SQLite spans.')
    await user.click(screen.getByRole('button', { name: 'Create Epic' }))

    expect(await screen.findByRole('heading', { name: 'Telemetry Inspector' })).toBeInTheDocument()
  })

  it('toggles Planning Board between 5 GROUPED and ALL 10 STAGES views', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findByText('Discovery')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ALL 10 STAGES' }))

    expect(await screen.findByText('04 PRD Approval')).toBeInTheDocument()
    expect(screen.getByText('01 Problem')).toBeInTheDocument()
  })

  it('renders Shipped Archive rows and navigates on click', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
    await user.click(screen.getByText(/Phase 12/))

    expect(await screen.findByText('Stages (10)')).toBeInTheDocument()
  })

  it('renders Inbox attention items and follows deep links to workspace and execution', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()
    const suspendedItem = await screen.findByText(/#411 suspended/i)
    await user.click(suspendedItem)

    expect(await screen.findByText(/Run waiting for input/i)).toBeInTheDocument()
  })

  it('filters the Inbox by item type and reports an empty type', async () => {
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

  it('surfaces error and recovers on Retry for Inbox', async () => {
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

  it('surfaces error and recovers on Retry for Shipped Archive', async () => {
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

  it('surfaces error and recovers on Retry for All Epics and Planning Board', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalAllEpics = client.getAllEpicsBoard.bind(client)
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockImplementation(originalAllEpics)

    const epicsView = render(<FactoryApp client={client} initialEntries={['/']} />)
    expect(await screen.findByText('All Epics board failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    epicsView.unmount()

    const originalPlanning = client.getPlanningBoard.bind(client)
    vi.spyOn(client, 'getPlanningBoard')
      .mockRejectedValueOnce(new TestLoadError('Planning offline'))
      .mockImplementation(originalPlanning)

    render(<FactoryApp client={client} initialEntries={['/planning']} />)
    expect(await screen.findByText('Planning board failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Discovery')).toBeInTheDocument()
  })
})
