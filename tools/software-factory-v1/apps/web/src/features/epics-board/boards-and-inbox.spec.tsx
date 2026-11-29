import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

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

    expect(await screen.findByRole('heading', { name: 'Epic Workspace' })).toBeInTheDocument()
  })

  it('toggles Planning Board between 5 GROUPED and ALL 10 STAGES views', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findByText('Discovery')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ALL 10 STAGES' }))

    expect(await screen.findByText('04 PRD A')).toBeInTheDocument()
    expect(screen.getByText('01 Prob')).toBeInTheDocument()
  })

  it('renders Shipped Archive rows and navigates on click', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/shipped']} />)

    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()
    await user.click(screen.getByText(/Phase 12/))

    expect(await screen.findByRole('heading', { name: 'Epic Workspace' })).toBeInTheDocument()
  })

  it('renders Inbox attention items and follows deep links to workspace and execution', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()
    const suspendedItem = await screen.findByText(/#411 suspended/i)
    await user.click(suspendedItem)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'In Progress' })).toBeInTheDocument()
    })
  })
})
