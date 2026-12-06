import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommentSectionMockupsPage } from './comment-section-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Side card', surface: 'card', surfaces: 2 },
  { ordinal: '02', name: 'Under the passage', surface: 'footnote', surfaces: 2 },
  { ordinal: '03', name: 'Popover', surface: 'bubble', surfaces: 1 },
  { ordinal: '04', name: 'Drawer', surface: 'drawer', surfaces: 2 },
  { ordinal: '05', name: 'Split', surface: 'pane', surfaces: 1 },
  { ordinal: '06', name: 'Passage tab', surface: 'tab', surfaces: 2 },
  { ordinal: '07', name: 'Bottom stack', surface: 'strip', surfaces: 2 },
  { ordinal: '08', name: 'Inset panel', surface: 'inset', surfaces: 2 },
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

function facetValues(panel: HTMLElement, facet: 'position' | 'opens' | 'shape'): readonly string[] {
  return Array.from(panel.querySelectorAll(`[data-surface-facet="${facet}"]`)).map((element) =>
    String(element.textContent),
  )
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

  it('gives every comment its own surface, in the shape the option names', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.querySelectorAll(`[data-comment-surface="${option.surface}"]`)).toHaveLength(
        option.surfaces,
      )
    }
  })

  it('anchors every comment surface to a passage marked in the same document', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)
      const surfaces = Array.from(panel.querySelectorAll('[data-comment-surface]'))

      expect(surfaces.length).toBeGreaterThan(0)
      for (const surface of surfaces) {
        const anchor = surface.getAttribute('data-comment-anchor')
        expect(panel.querySelector(`[data-passage-anchor="${String(anchor)}"]`)).not.toBeNull()
      }
    }
  })

  it('sets every comment message smaller than the document body it sits beside', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)
      const messages = Array.from(panel.querySelectorAll('[data-comment-message]'))

      expect(messages.length).toBeGreaterThan(0)
      for (const message of messages) {
        expect(message.getAttribute('class')).toContain('text-[13px]')
        expect(message.getAttribute('class')).toContain('text-[var(--cad-ink)]')
      }
      expect(panel.querySelector('p.text-\\[15px\\]')).not.toBeNull()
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

  it('opens the comment on a passage in a bubble', async () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('03', 'Popover')
    const passageOne = within(panel).getByRole('button', {
      name: 'Show the comment on passage 1',
    })

    expect(passageOne).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(passageOne)

    expect(passageOne).toHaveAttribute('aria-expanded', 'true')
    expect(within(panel).getByText('Name the person, not the role.')).toBeInTheDocument()
  })

  it('closes the bubble when its marker is pressed again', async () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('03', 'Popover')
    const passageOne = within(panel).getByRole('button', {
      name: 'Show the comment on passage 1',
    })

    await userEvent.click(passageOne)
    await userEvent.click(passageOne)

    expect(panel.querySelectorAll('[data-comment-surface="bubble"]')).toHaveLength(0)
    expect(within(panel).queryByText('Name the person, not the role.')).not.toBeInTheDocument()
  })

  it('swaps the comment shown in the split view when its row is chosen', async () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('05', 'Split')

    expect(
      within(panel).getByText(
        'That sentence is a claim about the product. Say what I cannot do instead.',
      ),
    ).toBeInTheDocument()

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Show the comment on passage 1' }),
    )

    expect(within(panel).getByText('Name the person, not the role.')).toBeInTheDocument()
  })

  it('shows only the focused comment in the Split pane removing unselected ones', async () => {
    render(<CommentSectionMockupsPage />)

    const panel = optionPanel('05', 'Split')

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Show the comment on passage 1' }),
    )

    expect(panel.querySelector('[data-comment-surface="pane"]')).toHaveAttribute(
      'data-comment-anchor',
      'C-02',
    )
    expect(
      within(panel).queryByText(
        'That sentence is a claim about the product. Say what I cannot do instead.',
      ),
    ).not.toBeInTheDocument()
  })

  it('assigns eight distinct positions across options', () => {
    render(<CommentSectionMockupsPage />)

    const positions = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'position'),
    )

    expect(new Set(positions).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns eight distinct opening triggers across options', () => {
    render(<CommentSectionMockupsPage />)

    const openings = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'opens'),
    )

    expect(new Set(openings).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns eight distinct surface shapes across options', () => {
    render(<CommentSectionMockupsPage />)

    const shapes = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'shape'),
    )

    expect(new Set(shapes).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('keeps declared font sizes above 10.5px avoiding cad-ink-3 across options', () => {
    render(<CommentSectionMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.outerHTML).not.toContain('cad-ink-3')
      expect(Math.min(...declaredTextSizes(panel))).toBeGreaterThanOrEqual(10.5)
    }
  })
})
