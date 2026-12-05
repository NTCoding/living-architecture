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

describe('EpicsBoardPage', () => {
  it('renders three status columns for active epics', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.getByText('01 · Planning')).toBeInTheDocument()
  })

  it('creates a new epic via the new epic modal', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Software Factory UX')

    await user.click(screen.getByRole('button', { name: '+ New Epic' }))
    await user.type(screen.getByLabelText('Title'), 'Telemetry Inspector')
    await user.type(screen.getByLabelText('Summary'), 'Inspect SQLite spans.')
    await user.click(screen.getByRole('button', { name: 'Create Epic' }))

    expect(await screen.findByRole('heading', { name: 'Telemetry Inspector' })).toBeInTheDocument()
  })

  it('displays an error notice when getAllEpicsBoard fails', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('All Epics board failed to load')).toBeInTheDocument()
  })

  it('recovers from an All Epics load error when Retry is clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalAllEpics = client.getAllEpicsBoard.bind(client)
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockImplementation(originalAllEpics)

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('All Epics board failed to load')
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
  })
})
