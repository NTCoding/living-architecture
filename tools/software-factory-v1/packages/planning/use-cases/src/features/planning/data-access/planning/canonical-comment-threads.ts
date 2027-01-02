import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'

const EPIC = { epicSlug: 'software-factory-ux' } as const

const INBOX_LIMIT: CommentThreadSnapshot = {
  ...EPIC,
  id: 'T-01',
  docType: 'prd',
  anchor: {
    quote: 'A question from an agent is in the inbox within 10 seconds.',
    prefix: '',
    suffix: '',
    headingPath: '5. Product requirements > Agents',
  },
  anchorState: 'attached',
  status: 'open',
  messages: [
    {
      id: 'm-01',
      author: 'human',
      body: 'Is 10 seconds realistic? The app only reads GitHub every few minutes.',
      createdAt: '2026-11-28T10:05:00.000Z',
    },
    {
      id: 'm-02',
      author: 'agent',
      body: "Yes. An agent's question is saved on this computer, not on GitHub. The app checks that file every 2 seconds.",
      createdAt: '2026-11-28T10:12:00.000Z',
    },
  ],
  createdAt: '2026-11-28T10:05:00.000Z',
  updatedAt: '2026-11-28T10:12:00.000Z',
}

const NO_EMAILS: CommentThreadSnapshot = {
  ...EPIC,
  id: 'T-02',
  docType: 'prd',
  anchor: {
    quote: 'The app also sends an email for every question.',
    prefix: 'within 10 seconds. ',
    suffix: '',
    headingPath: '5. Product requirements > Agents',
  },
  anchorState: 'detached',
  status: 'open',
  messages: [
    {
      id: 'm-03',
      author: 'human',
      body: "I don't want any emails. The inbox is enough.",
      createdAt: '2026-11-28T09:30:00.000Z',
    },
  ],
  createdAt: '2026-11-28T09:30:00.000Z',
  updatedAt: '2026-11-28T09:40:00.000Z',
}

const TICKET_TITLES: CommentThreadSnapshot = {
  ...EPIC,
  id: 'T-03',
  docType: 'prd',
  anchor: {
    quote: 'Editing issues. GitHub already does that.',
    prefix: '',
    suffix: '',
    headingPath: '6. Non-goals',
  },
  anchorState: 'attached',
  status: 'resolved',
  messages: [
    {
      id: 'm-04',
      author: 'human',
      body: 'But I want to change the title of a ticket while I plan.',
      createdAt: '2026-11-28T09:20:00.000Z',
    },
    {
      id: 'm-05',
      author: 'agent',
      body: 'You can. You change it in the delivery plan. The issue on GitHub is only created after you approve that plan.',
      createdAt: '2026-11-28T09:24:00.000Z',
    },
  ],
  lastReadMessageId: 'm-05',
  createdAt: '2026-11-28T09:20:00.000Z',
  updatedAt: '2026-11-28T09:26:00.000Z',
}

const WEEKENDS: CommentThreadSnapshot = {
  ...EPIC,
  id: 'T-04',
  docType: 'prd',
  anchor: {
    quote: 'No question from an agent stays open for more than a day.',
    prefix: '',
    suffix: '',
    headingPath: '7. Success criteria',
  },
  anchorState: 'attached',
  status: 'open',
  messages: [
    {
      id: 'm-06',
      author: 'human',
      body: 'What about weekends?',
      createdAt: '2026-11-28T09:45:00.000Z',
    },
    {
      id: 'm-07',
      author: 'agent',
      body: 'I can write "for more than one working day". Should I change it?',
      createdAt: '2026-11-28T09:48:00.000Z',
    },
  ],
  lastReadMessageId: 'm-07',
  createdAt: '2026-11-28T09:45:00.000Z',
  updatedAt: '2026-11-28T09:48:00.000Z',
}

/**
 * What the person and the agent said about the documents of the test epics.
 * @riviere-role data-access-storage
 */
export function canonicalCommentThreads(): readonly CommentThreadSnapshot[] {
  return [INBOX_LIMIT, NO_EMAILS, TICKET_TITLES, WEEKENDS]
}
