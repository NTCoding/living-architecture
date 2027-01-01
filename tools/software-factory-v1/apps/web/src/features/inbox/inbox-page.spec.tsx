import type { AttentionItem } from '@software-factory/inbox-published-language'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { heldEventStream } from '../../shell/__fixtures__/held-event-stream'
import { subscribedFactoryClient } from '../../shell/__fixtures__/subscribed-factory-client'
import { FactoryApp } from '../../shell/app'
import { InboxPage } from './inbox-page'

class TestLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestLoadError'
  }
}

const AGENT_REPLY: AttentionItem = {
  id: 'reply-1',
  kind: 'prd-agent-reply',
  urgencyRank: 3,
  title: 'The agent replied to your comment on the PRD',
  subtitle: 'The PRD now names the goal.',
  deepLink: { screen: 'planning-workspace' },
  epicSlug: 'software-factory-ux',
  epicTitle: 'Software Factory UX',
  timestamp: '2026-11-29T09:00:00.000Z',
  unread: true,
  docType: 'prd',
}

function ShownAddress(): ReactElement {
  const { pathname, search } = useLocation()
  return <output aria-label="Address">{`${pathname}${search}`}</output>
}

describe('InboxPage', () => {
  it('opens the ticket that has a question when the person presses its item', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    await user.click(await screen.findByText(/^#411 /))

    expect(
      await screen.findByRole('heading', { name: 'The agents have a question for you' }),
    ).toBeInTheDocument()
  })

  it('lists the items that wait for the person', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByRole('list', { name: 'Items that wait for you' })).toBeVisible()
  })

  it('shows only the kind of item that the person chooses', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    await screen.findByText('The PRD is ready for your review')

    await user.selectOptions(screen.getByLabelText('Kind of item'), 'Waiting for you')

    expect(await screen.findByText(/^#411 /)).toBeInTheDocument()
    expect(screen.queryByText('The PRD is ready for your review')).not.toBeInTheDocument()
  })

  it('shows every item again when the person chooses Everything', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    await screen.findByText('The PRD is ready for your review')
    await user.selectOptions(screen.getByLabelText('Kind of item'), 'Waiting for you')
    await screen.findByText(/^#411 /)

    await user.selectOptions(screen.getByLabelText('Kind of item'), '')

    expect(await screen.findByText('The PRD is ready for your review')).toBeInTheDocument()
  })

  it('shows the inbox when the person presses Try again after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalInbox = client.getInbox.bind(client)
    vi.spyOn(client, 'getInbox')
      .mockRejectedValueOnce(new TestLoadError('Inbox offline'))
      .mockRejectedValueOnce(new TestLoadError('Inbox offline'))
      .mockImplementation(originalInbox)

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    expect(await screen.findByText('The inbox did not load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText(/^#411 /)).toBeInTheDocument()
  })

  it('shows the items with a notice when GitHub does not answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const inbox = await client.getInbox()
    vi.spyOn(client, 'getInbox').mockResolvedValue({
      ...inbox,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByText(/^#411 /)).toBeInTheDocument()
    expect(screen.getByText('The factory can’t read GitHub')).toBeInTheDocument()
  })

  it('says that nothing waits for the person when the inbox is empty', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getInbox').mockResolvedValue({ items: [], unreadCount: 0 })

    render(<FactoryApp client={client} initialEntries={['/inbox']} />)

    expect(await screen.findByText('Nothing waits for you')).toBeVisible()
  })

  it('offers to show everything when the last item of the chosen kind is gone', async () => {
    const user = userEvent.setup()
    const inner = new LocalFactoryClient({ storage: createMemoryStorage() })
    const events = heldEventStream()
    const client = subscribedFactoryClient(inner, events.subscribe)
    const inbox = await inner.getInbox()
    render(<FactoryApp client={client} initialEntries={['/inbox']} />)
    await screen.findByText(/^#411 /)
    await user.selectOptions(screen.getByLabelText('Kind of item'), 'Waiting for you')
    vi.spyOn(inner, 'getInbox').mockResolvedValue({
      ...inbox,
      items: inbox.items.filter((item) => item.kind !== 'execution-suspended'),
    })

    act(() => {
      events.emit('planning-changed')
    })

    expect(await screen.findByText('Nothing of this kind')).toBeVisible()
    expect(screen.getByText('Choose “Everything” to see the 7 other items.')).toBeVisible()
  })

  it.each([
    {
      place: 'the comment on the document',
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: 'eclair-filters',
        docType: 'prd',
        threadId: 'thread-1',
      },
      address: '/epics/eclair-filters?doc=prd&thread=thread-1',
    },
    {
      place: 'the epic',
      deepLink: { screen: 'planning-workspace', epicSlug: 'eclair-filters' },
      address: '/epics/eclair-filters',
    },
    {
      place: 'the epic of the item',
      deepLink: { screen: 'planning-workspace' },
      address: '/epics/software-factory-ux',
    },
    {
      place: 'the ticket',
      deepLink: { screen: 'execution', issueNumber: 411 },
      address: '/in-progress?issue=411',
    },
    { place: 'the tickets', deepLink: { screen: 'execution' }, address: '/in-progress' },
    {
      place: 'the epics that are planned',
      deepLink: { screen: 'planning-board' },
      address: '/planning',
    },
  ] as const)('leads from an item to $place', async ({ deepLink, address }) => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getInbox').mockResolvedValue({
      items: [{ ...AGENT_REPLY, deepLink }],
      unreadCount: 1,
    })
    render(
      <FactoryClientProvider client={client}>
        <MemoryRouter initialEntries={['/inbox']}>
          <Routes>
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="*" element={<ShownAddress />} />
          </Routes>
        </MemoryRouter>
      </FactoryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: /The agent replied/ }))

    expect(await screen.findByLabelText('Address')).toHaveTextContent(address)
  })
})
