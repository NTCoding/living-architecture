import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { EpicCompletionSummary, type EpicCompletionSummaryProps } from './epic-completion-summary'

const PLAN_ON_MAIN: PlanOnGitHub = { status: 'on-main' }

function ticketsWith(
  mergedCount: number,
  totalCount: number,
  overrides: Partial<FactoryMilestoneTicketsData> = {},
): FactoryMilestoneTicketsData {
  return {
    epicSlug: 'invoice-export',
    deliveryPlan: 'present',
    availability: { status: 'available' },
    milestones: [{ code: 'M1', title: 'Foundation', mergedCount, totalCount, deliverables: [] }],
    unassignedTickets: [],
    changeRequests: [],
    ...overrides,
  }
}

function unassignedTicket(
  state: 'open' | 'closed',
): FactoryMilestoneTicketsData['unassignedTickets'][number] {
  return {
    number: 501,
    title: 'Ticket without a milestone',
    state,
    url: 'https://example.test/issues/501',
    labels: [],
    assignees: [],
    updatedAt: '2026-11-01T00:00:00.000Z',
  }
}

function Address() {
  const { pathname, search } = useLocation()
  return <output data-testid="address">{`${pathname}${search}`}</output>
}

function renderSummary(
  props: Partial<EpicCompletionSummaryProps> = {},
  plan: PlanOnGitHub = PLAN_ON_MAIN,
): void {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  vi.spyOn(client, 'getPlanOnGitHub').mockResolvedValue(plan)
  render(
    <MemoryRouter>
      <FactoryClientProvider client={client}>
        <EpicCompletionSummary
          epicSlug="invoice-export"
          openStageCount={0}
          tickets={ticketsWith(1, 3)}
          shipped={false}
          busy={false}
          onShip={vi.fn()}
          {...props}
        />
      </FactoryClientProvider>
      <Address />
    </MemoryRouter>,
  )
}

async function openShippingDialog(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: 'Mark as shipped' }))
  return screen.getByRole('dialog', { name: 'Mark this epic as shipped?' })
}

describe('EpicCompletionSummary', () => {
  it('lists what is left to do in the order of the work', async () => {
    renderSummary()
    await screen.findByText('The plan is on GitHub')

    const summary = within(screen.getByRole('region', { name: 'Planning is complete' }))
    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(
      summary.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toStrictEqual(['The plan is on GitHub', 'Implement the tickets', 'Mark the epic as shipped'])
  })

  it('opens the tickets of the epic when the person presses Open the tickets', async () => {
    renderSummary()

    await userEvent.click(screen.getByRole('button', { name: 'Open the tickets' }))

    expect(screen.getByTestId('address')).toHaveTextContent('/in-progress?epic=invoice-export')
  })

  it.each([
    { openStageCount: 1, sentence: /^1 stage is still open\./ },
    { openStageCount: 3, sentence: /^3 stages are still open\./ },
  ])(
    'offers no next step while planning has $openStageCount open',
    ({ openStageCount, sentence }) => {
      renderSummary({ openStageCount })

      expect(screen.getByText('Planning is not complete yet')).toBeInTheDocument()
      expect(screen.getByText(sentence)).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )

  it('offers no next step on a shipped epic', () => {
    renderSummary({ shipped: true })

    expect(screen.getByRole('heading', { name: 'This epic is shipped' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it.each([
    {
      moment: 'some tickets are open',
      tickets: ticketsWith(1, 3),
      sentence: '1 of 3 tickets merged. Do this when all of them are merged.',
    },
    {
      moment: 'every ticket is merged',
      tickets: ticketsWith(3, 3),
      sentence: 'Every ticket is merged.',
    },
    {
      moment: 'the only open ticket has no milestone',
      tickets: ticketsWith(0, 0, { milestones: [], unassignedTickets: [unassignedTicket('open')] }),
      sentence: '0 of 1 ticket merged. Do this when all of them are merged.',
    },
    {
      moment: 'a closed ticket has no milestone',
      tickets: ticketsWith(2, 2, { unassignedTickets: [unassignedTicket('closed')] }),
      sentence: 'Every ticket is merged.',
    },
    {
      moment: 'the epic has no tickets',
      tickets: ticketsWith(0, 0, { milestones: [] }),
      sentence: 'This epic has no tickets on GitHub.',
    },
    {
      moment: 'the factory can’t read GitHub',
      tickets: ticketsWith(0, 3, {
        availability: { status: 'unavailable', reason: 'gh auth required' },
      }),
      sentence: 'The factory can’t read GitHub, so check yourself that every ticket is merged.',
    },
  ])('explains when to ship the epic while $moment', ({ tickets, sentence }) => {
    renderSummary({ tickets })

    expect(screen.getByText(sentence)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark as shipped' })).toBeEnabled()
  })

  it('disables Mark as shipped until the factory has read the tickets', () => {
    renderSummary({ tickets: undefined })

    expect(screen.getByText('Checking which tickets are merged')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark as shipped' })).toBeDisabled()
  })

  it('disables Mark as shipped while another action of the epic runs', () => {
    renderSummary({ busy: true })

    expect(screen.getByRole('button', { name: 'Mark as shipped' })).toBeDisabled()
  })

  it('calls onShip once the person confirms that the epic is shipped', async () => {
    const onShip = vi.fn()
    renderSummary({ tickets: ticketsWith(3, 3), onShip })

    const dialog = await openShippingDialog()
    expect(dialog).toHaveTextContent(
      'The epic moves to the page Shipped, and its GitHub milestone is closed.',
    )
    expect(onShip).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as shipped' }))

    expect(onShip).toHaveBeenCalledTimes(1)
  })

  it.each([
    { moment: 'one ticket is open', tickets: ticketsWith(2, 3), warning: '1 ticket is not merged' },
    { moment: '2 tickets are open', tickets: ticketsWith(1, 3), warning: '2 tickets are not' },
    {
      moment: 'the only open ticket has no milestone',
      tickets: ticketsWith(0, 0, { milestones: [], unassignedTickets: [unassignedTicket('open')] }),
      warning: '1 ticket is not merged yet',
    },
  ])('warns before the epic is shipped while $moment', async ({ tickets, warning }) => {
    renderSummary({ tickets })

    const dialog = await openShippingDialog()

    expect(dialog).toHaveTextContent(warning)
    expect(
      within(dialog).getByRole('button', { name: 'Mark as shipped anyway' }),
    ).toBeInTheDocument()
  })

  it('warns that nobody checked the tickets when the factory can’t read GitHub', async () => {
    renderSummary({
      tickets: ticketsWith(0, 3, {
        availability: { status: 'unavailable', reason: 'gh auth required' },
      }),
    })

    expect(await openShippingDialog()).toHaveTextContent(
      'The factory can’t read GitHub, so check yourself that every ticket is merged.',
    )
  })

  it('offers nothing to edit', () => {
    renderSummary()

    expect([
      screen.queryByRole('textbox'),
      document.querySelector('[contenteditable]'),
    ]).toStrictEqual([null, null])
  })
})
