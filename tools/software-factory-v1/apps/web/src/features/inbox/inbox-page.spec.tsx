import type { AttentionItem, InboxSnapshot } from '@software-factory/inbox-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { InboxPage } from './inbox-page'

class TestLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestLoadError'
  }
}

const QUESTION: AttentionItem = {
  id: 'execution-suspended:issue-411',
  kind: 'execution-suspended',
  urgencyRank: 1,
  title: 'The implementer agent needs an answer',
  subtitle: 'Persist serialized state',
  deepLink: { screen: 'execution', issueNumber: 411 },
  timestamp: '2026-11-29T10:00:00.000Z',
  runId: 'issue-411',
  issueNumber: 411,
}

const REPLIES: AttentionItem = {
  id: 'agent-work:invoice-export',
  kind: 'prd-agent-reply',
  urgencyRank: 2,
  title: 'The agent replied to 10 of your comments',
  subtitle: 'Invoice export',
  deepLink: {
    screen: 'planning-workspace',
    epicSlug: 'invoice-export',
    docType: 'prd',
    threadId: 'T-01',
  },
  epicSlug: 'invoice-export',
  timestamp: '2026-11-29T09:00:00.000Z',
}

const APPROVAL: AttentionItem = {
  id: 'stage-approval:invoice-export',
  kind: 'stage-approval-ready',
  urgencyRank: 3,
  title: 'The PRD is ready for your approval',
  subtitle: 'Invoice export',
  deepLink: { screen: 'planning-workspace', epicSlug: 'invoice-export' },
  epicSlug: 'invoice-export',
  timestamp: '2026-11-29T09:00:00.000Z',
  stage: 'prd',
}

const INBOX: InboxSnapshot = { unreadCount: 3, items: [QUESTION, REPLIES, APPROVAL] }

function OpenedPage() {
  const { pathname, search } = useLocation()
  return <output aria-label="Opened page">{`${pathname}${search}`}</output>
}

function clientWith(inbox: InboxSnapshot): LocalFactoryClient {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  vi.spyOn(client, 'getInbox').mockResolvedValue(inbox)
  return client
}

function openInbox(inbox: InboxSnapshot = INBOX, client = clientWith(inbox)): void {
  render(
    <FactoryClientProvider client={client}>
      <MemoryRouter initialEntries={['/inbox']}>
        <Routes>
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="*" element={<OpenedPage />} />
        </Routes>
      </MemoryRouter>
    </FactoryClientProvider>,
  )
}

function shownItems(): readonly (string | null)[] {
  return screen.queryAllByRole('button').map((item) => item.textContent)
}

describe('InboxPage', () => {
  it('heads the page “Inbox”', async () => {
    openInbox()

    expect(await screen.findByRole('heading', { name: 'Inbox' })).toBeInTheDocument()
  })

  it('shows the sentence of each item with the ticket or the epic below', async () => {
    openInbox()

    await screen.findByText('The implementer agent needs an answer')

    expect(shownItems()).toStrictEqual([
      'The implementer agent needs an answerPersist serialized state',
      'The agent replied to 10 of your commentsInvoice export',
      'The PRD is ready for your approvalInvoice export',
    ])
  })

  it.each<{ readonly item: AttentionItem; readonly page: string }>([
    { item: QUESTION, page: '/in-progress?issue=411' },
    {
      item: { ...QUESTION, deepLink: { screen: 'execution' } },
      page: '/in-progress',
    },
    { item: REPLIES, page: '/epics/invoice-export?doc=prd&thread=T-01' },
    { item: APPROVAL, page: '/epics/invoice-export' },
    { item: { ...APPROVAL, deepLink: { screen: 'planning-board' } }, page: '/planning' },
  ])('opens $page when the reader presses an item', async ({ item, page }) => {
    openInbox({ unreadCount: 1, items: [item] })

    await userEvent.click(
      await screen.findByRole('button', { name: (name) => name.includes(item.title) }),
    )

    expect(screen.getByLabelText('Opened page')).toHaveTextContent(page)
  })

  it('counts the items of each type in the filter', async () => {
    openInbox({
      unreadCount: 4,
      items: [QUESTION, { ...QUESTION, id: 'another' }, REPLIES, APPROVAL],
    })

    await screen.findByText('The PRD is ready for your approval')

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toStrictEqual([
      'All (4)',
      'QUESTIONS (2)',
      'REPLIES (1)',
      'APPROVALS (1)',
    ])
  })

  it('shows only the items of the type the reader filters by', async () => {
    openInbox()
    await screen.findByText('The PRD is ready for your approval')

    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'execution-suspended')

    expect(shownItems()).toStrictEqual([
      'The implementer agent needs an answerPersist serialized state',
    ])
  })

  it('shows the items of every type when the reader filters by all', async () => {
    openInbox()
    await screen.findByText('The PRD is ready for your approval')
    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'execution-suspended')

    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'all')

    expect(shownItems()).toHaveLength(3)
  })

  it('says that the inbox is clear when nothing waits', async () => {
    openInbox({ unreadCount: 0, items: [] })

    expect(await screen.findByText('Inbox is clear')).toBeInTheDocument()
  })

  it('shows the inbox when the reader presses Retry after a load error', async () => {
    const client = clientWith(INBOX)
    vi.spyOn(client, 'getInbox').mockRejectedValueOnce(new TestLoadError('Inbox offline'))
    openInbox(INBOX, client)
    await screen.findByText('The inbox failed to load')

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('The PRD is ready for your approval')).toBeInTheDocument()
  })

  it('shows the items with a notice when Can’t connect to GitHub', async () => {
    openInbox({
      ...INBOX,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    expect(await screen.findByText('Can’t connect to GitHub')).toBeInTheDocument()
    expect(screen.getByText('The implementer agent needs an answer')).toBeInTheDocument()
  })
})
