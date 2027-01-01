import type {
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { thread } from './__fixtures__/comment-thread-margin-fixtures'
import { renderPlanningDocEditor } from './__fixtures__/planning-doc-editor-fixtures'

const PASSAGE = 'every invoice of a month'
const ANCHOR: TextPassageAnchor = {
  quote: PASSAGE,
  prefix: 'The page exports ',
  suffix: '.',
  headingPath: 'Scope',
}

const PRD: PlanningDocumentSnapshot = {
  epicSlug: 'invoice-export',
  docType: 'prd',
  title: 'Product Requirements Document',
  markdown: `# Invoice Export\n\n## Scope\n\nThe page exports ${PASSAGE}.`,
  revision: 'revision-1',
  status: 'draft',
  updatedAt: '2026-12-04T09:00:00.000Z',
}

function commentOnPassage(status: CommentThreadSnapshot['status']): CommentThreadSnapshot {
  return thread({ epicSlug: 'invoice-export', anchor: ANCHOR, status })
}

describe('PlanningDocEditor highlighted passages', () => {
  it('highlights the passage of an open comment', async () => {
    renderPlanningDocEditor(PRD, { inlineThreads: [commentOnPassage('open')] })

    const passage = await screen.findByText(PASSAGE)
    expect(passage).toHaveClass('cad-inline-thread-highlight')
    expect(passage).not.toHaveClass('cad-inline-thread-highlight-resolved')
    expect(passage).not.toHaveClass('cad-inline-thread-highlight-active')
  })

  it('highlights the passage of a resolved comment in its own way', async () => {
    renderPlanningDocEditor(PRD, { inlineThreads: [commentOnPassage('resolved')] })

    expect(await screen.findByText(PASSAGE)).toHaveClass('cad-inline-thread-highlight-resolved')
  })

  it('puts the open comment of a passage before its resolved comment', async () => {
    renderPlanningDocEditor(PRD, {
      inlineThreads: [commentOnPassage('resolved'), { ...commentOnPassage('open'), id: 'T-02' }],
    })

    const passage = await screen.findByText(PASSAGE)
    expect(passage).toHaveAttribute('data-thread-ids', 'T-02 T-01')
    expect(passage).not.toHaveClass('cad-inline-thread-highlight-resolved')
  })

  it('marks the passage of the selected comment as active', async () => {
    renderPlanningDocEditor(PRD, {
      inlineThreads: [commentOnPassage('resolved')],
      selectedThreadId: 'T-01',
    })

    expect(await screen.findByText(PASSAGE)).toHaveClass('cad-inline-thread-highlight-active')
  })

  it('selects the comment of a passage that the person clicks', async () => {
    const onSelectThread = vi.fn()
    renderPlanningDocEditor(PRD, { inlineThreads: [commentOnPassage('open')], onSelectThread })

    await userEvent.click(await screen.findByText(PASSAGE))

    expect(onSelectThread).toHaveBeenCalledWith('T-01')
  })

  it('marks the passage of a new comment as active and selects nothing on a click', async () => {
    const onSelectThread = vi.fn()
    renderPlanningDocEditor(PRD, { draftAnchor: ANCHOR, onSelectThread })

    const passage = await screen.findByText(PASSAGE)
    await userEvent.click(passage)

    expect(passage).toHaveClass('cad-inline-thread-highlight-active')
    expect(onSelectThread).not.toHaveBeenCalled()
  })
})

describe('PlanningDocEditor title', () => {
  it('shows the title of the document', async () => {
    renderPlanningDocEditor(PRD, { stageLabel: 'PRD', epicTitle: 'Payment Reminders' })

    expect(await screen.findByRole('heading', { name: 'Invoice Export' })).toBeInTheDocument()
  })

  it('shows the stage when the title of the document only repeats the epic', async () => {
    renderPlanningDocEditor(PRD, { stageLabel: 'PRD', epicTitle: 'Invoice Export' })

    expect(await screen.findByRole('heading', { name: 'PRD' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invoice Export' })).not.toBeInTheDocument()
  })
})
