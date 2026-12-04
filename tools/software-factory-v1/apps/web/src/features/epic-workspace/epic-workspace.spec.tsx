import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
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

class RefusedAcknowledgeError extends Error {
  constructor() {
    super('Acknowledge bookkeeping failed.')
    this.name = 'RefusedAcknowledgeError'
  }
}

class RefusedStageTransitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RefusedStageTransitionError'
  }
}

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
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

// The first passage of the seeded PRD, under the "1. Overview" heading.
const SELECTED_PASSAGE = 'The Software Factory uni'
const NEW_THREAD_BODY = 'Check CAD ruler ticks.'

function proseEditorHost(): HTMLElement {
  const host = document.querySelector('.ProseMirror')
  if (host instanceof HTMLElement) {
    return host
  }
  throw new MissingTestElementError('the prose editor host')
}

function selectFirstParagraphRange(start: number, end: number): void {
  const host = proseEditorHost()
  host.focus()
  const textNode = host.querySelector('p')?.firstChild
  if (!(textNode instanceof Text)) {
    throw new MissingTestElementError('the first paragraph text of the document')
  }
  const range = document.createRange()
  range.setStart(textNode, start)
  range.setEnd(textNode, end)
  const selection = window.getSelection()
  if (selection === null) {
    throw new MissingTestElementError('a document selection')
  }
  selection.removeAllRanges()
  selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
}

function selectPassage(quote: string): void {
  selectFirstParagraphRange(0, quote.length)
}

async function startThreadFromSelectedPassage(user: UserEvent): Promise<void> {
  selectPassage(SELECTED_PASSAGE)
  await user.click(await screen.findByRole('button', { name: 'Comment' }))
  await user.type(screen.getByLabelText('New comment body'), NEW_THREAD_BODY)
  await user.click(screen.getByRole('button', { name: 'Post the comment' }))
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

  it('renders the 6 docs rail and keeps the document open inline T-01', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
    expect(screen.getByText('Stages (8)')).toBeInTheDocument()
    expect(screen.getByText(/T-01/)).toBeInTheDocument()
  })

  it('lets the document card fill the centre column and keeps the prose at its measure', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText('Stages (8)')
    const card = must(document.querySelector('.cad-read-crown-sheet'), 'the document card')
    // The card lines up with the stage strip above it, so the measure belongs to the prose.
    expect(card).not.toHaveClass('cad-prose-measure')
    expect(must(document.querySelector('.cad-tiptap-editor'), 'the prose editor')).toHaveClass(
      'cad-prose-measure',
    )

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))
    expect(
      must(document.querySelector('.cad-tiptap-editor'), 'the prose editor'),
    ).not.toHaveClass('cad-prose-measure')
  })

  it('acknowledges the unread agent edit E-01 by opening the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi.spyOn(client, 'acknowledgeAgentEdit')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledWith({ epicSlug: 'software-factory-ux', noticeId: 'E-01' })
    })
    expect(acknowledge).toHaveBeenCalledTimes(1)
  })

  it('leaves the notice unread and quiet when acknowledging it fails', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi
      .spyOn(client, 'acknowledgeAgentEdit')
      .mockRejectedValue(new RefusedAcknowledgeError())
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledTimes(1)
    })

    proseEditorHost().focus()
    await user.keyboard('{Enter}')
    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    expect(acknowledge).toHaveBeenCalledTimes(1)
  })

  it('shows no agent edit banner and no acknowledge button in the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Agent edit (applied|proposed)/i)).not.toBeInTheDocument()
  })

  it('shows no toolbar row above the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText(/EDITABLE/)).not.toBeInTheDocument()
    expect(screen.queryByText(/artifacts\/planning/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rich' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Comment' })).not.toBeInTheDocument()
  })

  it('shows no comment chip for a selection that holds no words', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    selectFirstParagraphRange(3, 4)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
    })
  })

  it('keeps no save control at the foot of the document and autosaves the draft', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText('saved')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    await waitFor(() => {
      expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
    })
  })

  it('keeps a save word out of the page even while the draft waits for autosave', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('button', { name: 'Desynced · Notify agent' })).toBeEnabled()
    expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
    expect(screen.queryByText('saving')).not.toBeInTheDocument()

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
  })

  it('sends the draft from the crown sync control instead of waiting for autosave', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.getByRole('button', { name: 'Agent synced' })).toBeDisabled()

    proseEditorHost().focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Desynced · Notify agent' })).toBeEnabled()

    const notify = screen.getByRole('button', { name: 'Desynced · Notify agent' })

    await user.click(notify)

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Agent notified' })).toBeDisabled()
    })
  })

  it('shows the comment chip only while a passage is selected', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()

    selectPassage(SELECTED_PASSAGE)
    await user.click(await screen.findByRole('button', { name: 'Comment' }))

    expect(screen.getByText('NEW THREAD · § 1. Overview')).toBeInTheDocument()
    expect(screen.getByText(`“${SELECTED_PASSAGE}”`)).toBeInTheDocument()
  })

  it('starts the thread with the passage the reader selected as its anchor', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await startThreadFromSelectedPassage(user)

    const workspace = await client.getEpicWorkspace('software-factory-ux')
    const createdThread = must(
      workspace.threads.find((thread) =>
        thread.messages.some((message) => message.body === NEW_THREAD_BODY),
      ),
      'the thread created from the selected passage',
    )
    expect(createdThread.anchor.quote).toBe(SELECTED_PASSAGE)
    expect(createdThread.anchor.headingPath).toBe('1. Overview')
  })

  it('selects and expands the thread of a highlighted passage when the reader clicks the passage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    const highlight = must(
      proseEditorHost().querySelector('[data-thread-ids]'),
      'a highlighted passage in the document',
    )
    expect(highlight).not.toHaveClass('cad-inline-thread-highlight-active')

    fireEvent.click(highlight)

    await waitFor(() => {
      expect(proseEditorHost().querySelector('[data-thread-ids]')).toHaveClass(
        'cad-inline-thread-highlight-active',
      )
    })
    expect(screen.getByLabelText('Reply to T-01')).toBeInTheDocument()
  })

  it('adds the new thread to the margin as a callout plate and replies to T-01', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await startThreadFromSelectedPassage(user)

    expect(await screen.findByText(NEW_THREAD_BODY)).toBeInTheDocument()
    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(3)
    const newThreadPlate = must(
      screen
        .getAllByTestId(/^thread-card-/)
        .find((plate) => within(plate).queryByText(NEW_THREAD_BODY) !== null),
      'callout plate for the new thread',
    )
    expect(newThreadPlate).toHaveAttribute('data-comment-surface', 'callout-plate-thread')

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))
    await user.type(screen.getByLabelText('Reply to T-01'), 'Confirmed ruler interval.')
    await user.click(
      within(screen.getByTestId('thread-card-T-01')).getByRole('button', { name: 'Reply' }),
    )
    expect(await screen.findByText('Confirmed ruler interval.')).toBeInTheDocument()
  })

  it('surfaces conflict notice when external revision advances and reloads latest', async () => {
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

    const writeDocument = vi.spyOn(firstClient, 'writeDocument')

    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('Revision conflict detected')
    expect(screen.queryByText('conflict')).not.toBeInTheDocument()

    // The draft cannot be sent while the revisions disagree, so the sync control holds it back.
    await user.click(screen.getByRole('button', { name: 'Desynced · Notify agent' }))
    expect(writeDocument).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Copy Your Draft' }))
    await user.click(screen.getByRole('button', { name: 'Reload Latest' }))
    expect(await screen.findByText(/External concurrent update/)).toBeInTheDocument()
  })

  it('shows no comment margin on the last step and the margin on every document step', async () => {
    const lastStep = new LocalFactoryClient({ storage: createMemoryStorage() })
    const view = render(
      <FactoryApp client={lastStep} initialEntries={['/epics/role-check-incremental-cache']} />,
    )

    expect(
      await screen.findByRole('heading', { name: 'Planning is complete' }),
    ).toBeInTheDocument()
    expect([
      screen.queryByRole('complementary', { name: 'Document margin threads' }),
      screen.queryByLabelText('Collapse threads panel'),
      screen.queryByLabelText('Expand threads panel'),
    ]).toStrictEqual([null, null, null])
    // The step has nothing to comment on, so the margin's column holds its width with no chrome at
    // all: no panel, no header, no leader line and no control for a panel that is not there.
    const marginSlot = must(document.querySelector('[data-workspace-row]'), 'the workspace row')
      .children[2]
    expect({
      tag: marginSlot?.tagName,
      text: marginSlot?.textContent,
      chrome: marginSlot?.querySelectorAll('aside, button, svg, header, hr').length,
    }).toStrictEqual({ tag: 'DIV', text: '', chrome: 0 })
    view.unmount()

    const documentStep = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={documentStep} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect({
      margin: await screen.findByRole('complementary', { name: 'Document margin threads' }),
      collapseControl: screen.getByLabelText('Collapse threads panel'),
    }).toStrictEqual({ margin: expect.anything(), collapseControl: expect.anything() })
  })

  it('turns the stage 8 body into the confirmation page', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/riviere-extraction-workflows-v1']} />)

    expect(
      await screen.findByRole('heading', { name: 'Planning is complete' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/GITHUB ISSUE TRACKER/i)).not.toBeInTheDocument()
  })

  it('hides the milestone tickets and the tab strip, and keeps the code badge as the epic selector', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText(/GITHUB ISSUE TRACKER/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Switch epic')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EP-15' })).toHaveAttribute('aria-haspopup', 'menu')
  })

  it('switches to another epic from the code badge', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(
      await screen.findByRole('heading', { name: 'Cross-Repo Graph Linking' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EP-16' })).toBeInTheDocument()
  })

  it('collapses the stage rail and threads panel independently', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText('Stages (8)')
    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))
    expect(screen.queryByText('Stages (8)')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))
    expect(screen.queryByRole('complementary', { name: 'Document margin threads' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Expand stage rail' }))
    await user.click(screen.getByRole('button', { name: 'Expand threads panel' }))
    expect(screen.getByText('Stages (8)')).toBeInTheDocument()
  })

  it('refuses to approve the PRD while a comment is open, then approves once they are resolved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    const blockedApprove = screen.getByRole('button', { name: 'APPROVE' })

    expect(blockedApprove).toBeDisabled()
    expect(blockedApprove).toHaveAttribute(
      'title',
      expect.stringMatching(/open comments? must be resolved before this draft can be approved/),
    )

    for (const disclosure of screen.getAllByRole('button', { name: /^Show thread / })) {
      await user.click(disclosure)
    }

    await user.click(must(screen.getAllByRole('button', { name: 'Resolve' })[0], 'Resolve button'))
    await user.click(await screen.findByRole('button', { name: 'Resolve' }))
    await waitFor(() => {
      expect(screen.queryAllByRole('button', { name: 'Resolve' })).toHaveLength(0)
    })

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
    })
  })

  it('shows a refused approval in the bar and clears it once an approval succeeds', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const workspace = await client.getEpicWorkspace('software-factory-ux')

    for (const thread of workspace.threads) {
      if (thread.status === 'open') {
        await client.resolveCommentThread({
          epicSlug: workspace.epic.slug,
          threadId: thread.id,
        })
      }
    }
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(
      new RefusedStageTransitionError('The PRD approval checks failed.'),
    )

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await user.click(await screen.findByRole('button', { name: 'APPROVE' }))
    expect(await screen.findByText('The PRD approval checks failed.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))
    await waitFor(() => {
      expect(screen.queryByText('The PRD approval checks failed.')).not.toBeInTheDocument()
    })
  })

  it('crystallises the questions in the document column while the agent prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')

    expect(within(sheet).getByRole('heading', { name: 'Architecture' })).toBeInTheDocument()
    expect(within(sheet).getByText('Composing your questions')).toBeInTheDocument()
    expect(
      within(sheet).getByText(
        'The agent is composing your questions. You can leave this page; they will be here when you come back.',
      ),
    ).toBeInTheDocument()
  })

  it('says PREPARING in the strip, the rail and the card while the agent prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
    expect(within(sheet).getByText('PREPARING')).toBeInTheDocument()
    expect(within(sheet).queryByText('AI drafting')).not.toBeInTheDocument()
  })

  it('leaves the one working signal in the card and claims none in the strip', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')

    expect(within(sheet).getByText('Composing your questions')).toBeInTheDocument()
    expect(screen.getByText('architecture.md')).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(document.querySelector('.cad-work-cube-body')).toBeNull()
  })

  it('claims no work on a planning-complete epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    expect(await screen.findByText('STAGE 8 OF 8 · PLANNING COMPLETE')).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('claims no agent work while the questionnaire asks you for answers', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    expect(
      await screen.findByText('STAGE 1 OF 8 · PROBLEM DEFINITION · PREPARING'),
    ).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Send the answers' })).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows no crystallising sheet while the epic waits for approval', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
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
