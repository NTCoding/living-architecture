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

describe('PlanningBoardPage', () => {
  it('switches from five grouped columns to all stage columns when ALL STAGES is clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findByText('Discovery')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ALL STAGES' }))

    expect(await screen.findByText('03 PRD')).toBeInTheDocument()
    expect(screen.getByText('01 Problem')).toBeInTheDocument()
  })

  it('recovers from a Planning Board load failure when Retry is clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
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
