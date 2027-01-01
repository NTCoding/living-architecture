import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { subscribedFactoryClient } from '../../shell/__fixtures__/subscribed-factory-client'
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

  it('shows a column for each stage when the person chooses All stages', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/planning']} />)
    await screen.findByText('Discovery')

    await user.click(screen.getByRole('button', { name: 'All stages' }))

    expect(await screen.findByRole('region', { name: '1. Problem definition' })).toBeVisible()
    expect(screen.queryByText('Discovery')).not.toBeInTheDocument()
  })

  it('shows the board when the person presses Try again after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalPlanning = client.getPlanningBoard.bind(client)
    vi.spyOn(client, 'getPlanningBoard')
      .mockRejectedValueOnce(new TestLoadError('Planning offline'))
      .mockImplementation(originalPlanning)

    render(<FactoryApp client={client} initialEntries={['/planning']} />)
    expect(await screen.findByText('The planning board did not load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Discovery')).toBeInTheDocument()
  })

  it('opens the epic whose card the person presses', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    await user.click(await screen.findByRole('button', { name: /Éclair Filters/ }))

    expect(await screen.findByRole('heading', { name: 'Éclair Filters', level: 1 })).toBeVisible()
  })

  it('shows what each epic needs from the person, and what is new in it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getPlanningBoard('5-grouped')
    vi.spyOn(client, 'getPlanningBoard').mockResolvedValue({
      ...board,
      columns: board.columns.map((column) => ({
        ...column,
        cards: column.cards.map((card) => ({
          ...card,
          unreadAgentEditCount: card.stage === 'prd' ? 2 : 0,
          openThreadCount: card.stage === 'architecture' ? 1 : 3,
        })),
      })),
    })

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(
      await screen.findByRole('button', { name: /Software Factory UX.*changes/ }),
    ).toHaveTextContent(/Ready for your review.*2 changes by the agent/)
    expect(screen.getByRole('button', { name: /Éclair Filters.*comment/ })).toHaveTextContent(
      '1 open comment',
    )
    expect(screen.getByRole('button', { name: /Cross-Repo.*comments/ })).toHaveTextContent(
      /Questions for you.*3 open comments/,
    )
  })

  it('shows that an epic waits for an agent when no agent is connected', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(await screen.findByText('Waiting for an agent')).toBeVisible()
    expect(
      screen.getByRole('button', { name: /Éclair Filters.*Waiting for an agent/ }),
    ).toBeVisible()
  })
})
