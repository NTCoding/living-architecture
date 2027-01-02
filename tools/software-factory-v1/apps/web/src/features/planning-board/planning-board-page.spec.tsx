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

describe('PlanningBoardPage', () => {
  it('groups the planning stages under the column Discovery by default', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findByText('Discovery')).toBeInTheDocument()
  })

  it('shows a column for each stage when the reader presses ALL STAGES', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/planning']} />)
    await screen.findByText('Discovery')

    await user.click(screen.getByRole('button', { name: 'ALL STAGES' }))

    expect(await screen.findByText('03 PRD')).toBeInTheDocument()
    expect(screen.getByText('01 Problem')).toBeInTheDocument()
  })

  it('shows the board when the reader presses Retry after a load error', async () => {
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

  it('uses the singular on a card with 1 thread and 1 edit', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getPlanningBoard('5-grouped')
    vi.spyOn(client, 'getPlanningBoard').mockResolvedValue({
      ...board,
      columns: board.columns.map((column) => ({
        ...column,
        cards: column.cards.map((card) => ({
          ...card,
          openThreadCount: 1,
          unreadAgentEditCount: 1,
        })),
      })),
    })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findAllByText('1 thread')).not.toHaveLength(0)
    expect(screen.getAllByText('1 edit')).not.toHaveLength(0)
  })
})
