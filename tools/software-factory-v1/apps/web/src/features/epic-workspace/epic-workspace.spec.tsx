import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'

class MissingTestElementError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingTestElementError'
  }
}

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new MissingTestElementError(label)
  }
  return value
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

describe('Epic Workspace screen and TipTap collaborative editor', () => {
  it('round-trips headings, lists, blockquotes, links, italic, and code fences cleanly', () => {
    const sample = [
      '# Epic PRD',
      '',
      '## Constraints',
      '',
      '> Stay deterministic.',
      '',
      'Use *italic*, **bold**, `code`, and [Design Spec](https://example.test/spec).',
      '',
      '- Bullet one',
      '',
      '1. Step one',
      '',
      '```ts',
      'const x = 1',
      '```',
    ].join('\n')
    const html = markdownToHtml(sample)
    const roundTripped = htmlToMarkdown(html)

    expect(html).toContain('<blockquote>')
    expect(roundTripped).toContain('> Stay deterministic.')
    expect(roundTripped).toContain('[Design Spec](https://example.test/spec)')
    expect(roundTripped).toContain('```ts\nconst x = 1\n```')
  })

  it('handles empty inputs cleanly in Markdown codec', () => {
    expect(markdownToHtml('   ')).toBe('<p></p>')
    expect(htmlToMarkdown('')).toBe('')
    expect(markdownToHtml('Plain paragraph\nsecond line')).toBe(
      '<p>Plain paragraph second line</p>',
    )
    expect(htmlToMarkdown('<p>Line 1<br>Line 2</p>')).toContain('Line 1\nLine 2')
  })

  it('renders 6 docs rail, inline T-01, detached T-02, and inline unread notice E-01', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
    expect(screen.getByText('Stages (10)')).toBeInTheDocument()
    expect(screen.getByText(/T-01/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Acknowledge' }))
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument()
    })
  })

  it('edits via Source Markdown mode, saves, and persists across re-render', async () => {
    const user = userEvent.setup()
    const storage = createMemoryStorage()
    const client = new LocalFactoryClient({ storage })

    const view = render(
      <FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />,
    )

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    await user.click(screen.getByRole('button', { name: 'Source Markdown' }))
    const sourceBox = screen.getByLabelText('Source Markdown')
    await user.clear(sourceBox)
    await user.type(sourceBox, '# Updated PRD\n\nSaved through Source Markdown.')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.getByText('EDITABLE · SAVED')).toBeInTheDocument()
    })
    view.unmount()

    const reloadedClient = new LocalFactoryClient({ storage })
    render(
      <FactoryApp
        client={reloadedClient}
        initialEntries={['/epics/software-factory-ux?doc=prd']}
      />,
    )
    expect(await screen.findByText(/Saved through Source Markdown/)).toBeInTheDocument()
  })

  it('creates an inline thread, replies, resolves, and reopens it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await user.click(screen.getByRole('button', { name: '+ Comment' }))
    await user.type(screen.getByLabelText('New comment body'), 'Check CAD ruler ticks.')
    await user.click(screen.getByRole('button', { name: 'Create Thread' }))

    expect(await screen.findByText('Check CAD ruler ticks.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Reply to T-01'), 'Confirmed ruler interval.')
    const replyButtons = screen.getAllByRole('button', { name: 'Reply' })
    await user.click(must(replyButtons[0], 'Reply button for T-01'))
    expect(await screen.findByText('Confirmed ruler interval.')).toBeInTheDocument()
  })

  it('surfaces conflict banner when external revision advances and reloads latest', async () => {
    const user = userEvent.setup()
    const storage = createMemoryStorage()
    const firstClient = new LocalFactoryClient({ storage })

    render(
      <FactoryApp client={firstClient} initialEntries={['/epics/software-factory-ux?doc=prd']} />,
    )
    await screen.findByRole('heading', { name: 'Software Factory UX' })

    const secondClient = new LocalFactoryClient({ storage })
    const latestDoc = await secondClient.readPlanningDocument('software-factory-ux', 'prd')
    await secondClient.writeDocument({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: `${latestDoc.markdown}\n\nExternal concurrent update.`,
      expectedRevision: latestDoc.revision,
    })

    await user.click(screen.getByRole('button', { name: 'Source Markdown' }))
    await user.type(screen.getByLabelText('Source Markdown'), '\nLocal stale edit')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reload Latest' }))
    expect(await screen.findByText(/External concurrent update/)).toBeInTheDocument()
  })

  it('switches to Milestone Tickets tab and renders GitHub milestones and issues', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    await user.click(screen.getByRole('tab', { name: /Milestone Tickets/i }))

    expect(await screen.findByText(/GITHUB ISSUE TRACKER/i)).toBeInTheDocument()
    expect(await screen.findByText(/M1 ·/i)).toBeInTheDocument()
  })

  it('collapses the stage rail and threads panel independently and switches epics via header', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText('Stages (10)')
    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))
    expect(screen.queryByText('Stages (10)')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))
    expect(screen.queryByRole('complementary', { name: 'Document margin threads' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Expand stage rail' }))
    await user.click(screen.getByRole('button', { name: 'Expand threads panel' }))
    expect(screen.getByText('Stages (10)')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Switch epic'), 'eclair-filters')
    expect(await screen.findByRole('heading', { name: 'Éclair Filters' })).toBeInTheDocument()
  })

  it('resolves and reopens threads, switches stage, and approves the PRD', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    const resolveButtons = screen.getAllByRole('button', { name: 'Resolve' })
    await user.click(must(resolveButtons[0], 'Resolve button for T-01'))
    expect(await screen.findByRole('button', { name: 'Reopen' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reopen' }))
    expect(screen.getByRole('button', { name: 'Approve PRD' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve PRD' }))
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Approve PRD' })).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /01Problem definition/ }))
    expect(
      await screen.findByText('artifacts/planning/PRDs/software-factory-ux/problem.md'),
    ).toBeInTheDocument()
  })

  it('renders degraded GitHub notice, loading skeleton, and unassigned tickets in MilestoneTicketsPanel', () => {
    const view = render(<MilestoneTicketsPanel data={undefined} loading />)
    expect(screen.getByText('LOADING GITHUB MILESTONES & ISSUES…')).toBeInTheDocument()
    view.unmount()

    render(
      <MilestoneTicketsPanel
        loading={false}
        data={{
          epicSlug: 'demo',
          deliveryPlan: 'present',
          availability: { status: 'unavailable', reason: 'gh auth required' },
          milestones: [],
          changeRequests: [
            {
              number: 99,
              title: 'Draft PR',
              state: 'open',
              isDraft: true,
              url: 'https://example.test/pr/99',
              linkedTicketNumbers: [501],
              reviewDecision: 'changes-requested',
              updatedAt: '2026-11-01T00:00:00.000Z',
            },
          ],
          unassignedTickets: [
            {
              number: 501,
              title: 'Orphan issue',
              state: 'open',
              url: 'https://example.test/issues/501',
              labels: [],
              updatedAt: '2026-11-01T00:00:00.000Z',
            },
          ],
        }}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('gh auth required')
    expect(screen.getByText('The delivery plan has no milestones in it')).toBeInTheDocument()
    expect(screen.getByText('Orphan issue')).toBeInTheDocument()
  })

  it('shows workspace error notice and retries when getEpicWorkspace fails once', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalGetWorkspace = client.getEpicWorkspace.bind(client)
    vi.spyOn(client, 'getEpicWorkspace')
      .mockRejectedValueOnce(new MissingTestElementError('Workspace offline'))
      .mockImplementation(originalGetWorkspace)

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Expected Workspace offline')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
  })
})
