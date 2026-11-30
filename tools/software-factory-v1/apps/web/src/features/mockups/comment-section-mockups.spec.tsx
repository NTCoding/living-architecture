import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommentSectionMockupsPage } from './comment-section-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Vellum' },
  { ordinal: '02', name: 'Floating' },
  { ordinal: '03', name: 'Connector' },
  { ordinal: '04', name: 'Marker' },
  { ordinal: '05', name: 'Spine' },
  { ordinal: '06', name: 'Drafting Layer' },
  { ordinal: '07', name: 'Slips' },
  { ordinal: '08', name: 'Log' },
]

const DOCUMENT_SECTIONS = [
  '1. Who has the problem',
  '2. What is the problem',
  '3. Where and when it happens',
]

const TEXT_SIZE_PATTERN = /text-\[(?<pixels>\d+(?:\.\d+)?)px\]/g

function declaredTextSizes(panel: HTMLElement): readonly number[] {
  return Array.from(panel.querySelectorAll('[class]')).flatMap((element) =>
    Array.from(element.getAttribute('class')?.matchAll(TEXT_SIZE_PATTERN) ?? []).map((match) =>
      Number(match.groups?.['pixels']),
    ),
  )
}

function optionPanel(ordinal: string, name: string): HTMLElement {
  return screen.getByRole('article', { name: `Option ${ordinal} ${name}` })
}

describe('comment section mockups', () => {
  it('shows eight numbered options, one per row', () => {
    render(<CommentSectionMockupsPage />)

    expect(screen.getByRole('region', { name: 'Comment section mockups' })).toBeInTheDocument()
    expect(screen.getAllByRole('article', { name: /^Option \d\d / })).toHaveLength(
      EXPECTED_OPTIONS.length,
    )

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getByText(option.ordinal)).toBeInTheDocument()
      expect(within(panel).getByRole('heading', { name: option.name })).toBeInTheDocument()
    }
  })

  it('sets every option against the same document', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      for (const section of DOCUMENT_SECTIONS) {
        expect(within(panel).getByText(section)).toBeInTheDocument()
      }
      expect(within(panel).getByText('Written from your 6 answers')).toBeInTheDocument()
    }
  })

  it('keeps the unread reply marker in every option', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getAllByText('1 new').length).toBeGreaterThan(0)
    }
  })

  it('keeps the passage each comment is about in every option', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getAllByText(/Nothing in the repository says which epic/).length).toBeGreaterThan(0)
    }
  })

  it('opens the whole thread from the comment in every option', async () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      await userEvent.click(within(panel).getByRole('button', { name: 'Open comment C-01' }))

      expect(screen.getByRole('dialog')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Close modal' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    }
  })

  it('opens the thread from the marker that sits on the passage', async () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('04', 'Marker')

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Open marker 1 comment C-01' }),
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('draws one connector line per comment from the page of drawn links', () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('03', 'Connector')

    expect(panel.querySelectorAll('.cad-margin-connector-line')).toHaveLength(2)
    expect(panel.querySelectorAll('.cad-margin-connector-node')).toHaveLength(4)
  })

  it('counts the comments on the spine and logs them on the machine log', () => {
    render(<CommentSectionMockupsPage />)

    expect(within(optionPanel('05', 'Spine')).getByText('Comments · 1 open')).toBeInTheDocument()
    expect(within(optionPanel('08', 'Log')).getByText('comments.log')).toBeInTheDocument()
  })

  it('keeps every option off the muted grey and above the 10.5px text floor', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.outerHTML).not.toContain('cad-ink-3')
      expect(Math.min(...declaredTextSizes(panel))).toBeGreaterThanOrEqual(10.5)
    }
  })
})
