import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommentSectionCadMockupsPage } from './comment-section-cad-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Liquid Glass Prism', surface: 'prism', surfaces: 2 },
  { ordinal: '02', name: 'Navy Telemetry Slate', surface: 'navy-slate', surfaces: 2 },
  { ordinal: '03', name: 'CAD Callout Plate', surface: 'callout-plate', surfaces: 2 },
  { ordinal: '04', name: 'Tinted Liquid Glass Dock', surface: 'liquid-dock', surfaces: 2 },
  { ordinal: '05', name: 'Layered Acetate Deck', surface: 'acetate-deck', surfaces: 1 },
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

function facetValues(
  panel: HTMLElement,
  facet: 'material' | 'elevation' | 'connection',
): readonly string[] {
  return Array.from(panel.querySelectorAll(`[data-surface-facet="${facet}"]`)).map((element) =>
    String(element.textContent),
  )
}

describe('CommentSectionCadMockupsPage', () => {
  it('shows five numbered options, one per row', () => {
    render(<CommentSectionCadMockupsPage />)

    expect(
      screen.getByRole('region', { name: 'Living CAD comment section mockups' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article', { name: /^Option \d\d / })).toHaveLength(
      EXPECTED_OPTIONS.length,
    )

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getByText(option.ordinal)).toBeInTheDocument()
      expect(within(panel).getByRole('heading', { name: option.name })).toBeInTheDocument()
    }
  })

  it('gives every comment its own surface, in the style the option names', () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.querySelectorAll(`[data-comment-surface="${option.surface}"]`)).toHaveLength(
        option.surfaces,
      )
    }
  })

  it('anchors every comment surface to a passage marked in the same document', () => {
    render(<CommentSectionCadMockupsPage />)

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
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)
      const messages = Array.from(panel.querySelectorAll('[data-comment-message]'))

      expect(messages.length).toBeGreaterThan(0)
      for (const message of messages) {
        expect(message.getAttribute('class')).toContain('text-[13px]')
      }
      expect(panel.querySelector('p.text-\\[15px\\]')).not.toBeNull()
    }
  })

  it('sets every option against the same document', () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      for (const section of DOCUMENT_SECTIONS) {
        expect(within(panel).getByText(section)).toBeInTheDocument()
      }
      expect(within(panel).getByText('Written from your 6 answers')).toBeInTheDocument()
    }
  })

  it('keeps the unread reply marker in every option', () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getAllByText('1 new').length).toBeGreaterThan(0)
    }
  })

  it('opens the whole thread from the comment in every option', async () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      await userEvent.click(within(panel).getByRole('button', { name: 'Open comment C-01' }))

      expect(screen.getByRole('dialog')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Close modal' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    }
  })

  it('shifts active focus when another comment is clicked in multi-card options', async () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS.slice(0, 4)) {
      const panel = optionPanel(option.ordinal, option.name)
      const passageOneButton = within(panel).getByRole('button', {
        name: 'Focus comment on passage 1',
      })

      expect(passageOneButton).toHaveAttribute('aria-pressed', 'false')

      await userEvent.click(passageOneButton)

      expect(passageOneButton).toHaveAttribute('aria-pressed', 'true')
      expect(
        panel.querySelector('[data-comment-anchor="C-02"][data-comment-active="true"]'),
      ).not.toBeNull()
    }
  })

  it('switches the active folio in the layered acetate deck when another layer is selected', async () => {
    render(<CommentSectionCadMockupsPage />)

    const panel = optionPanel('05', 'Layered Acetate Deck')

    expect(
      within(panel).getByText(
        'That sentence is a claim about the product. Say what I cannot do instead.',
      ),
    ).toBeInTheDocument()

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Show the comment on passage 1' }),
    )

    expect(within(panel).getByText('Name the person, not the role.')).toBeInTheDocument()
    expect(panel.querySelector('[data-comment-surface="acetate-deck"]')).toHaveAttribute(
      'data-comment-anchor',
      'C-02',
    )
  })

  it('assigns five distinct materials across options', () => {
    render(<CommentSectionCadMockupsPage />)

    const materials = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'material'),
    )

    expect(new Set(materials).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct elevations across options', () => {
    render(<CommentSectionCadMockupsPage />)

    const elevations = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'elevation'),
    )

    expect(new Set(elevations).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct connections across options', () => {
    render(<CommentSectionCadMockupsPage />)

    const connections = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'connection'),
    )

    expect(new Set(connections).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('keeps declared text sizes above 10.5px avoiding muted cad-ink-3 across options', () => {
    render(<CommentSectionCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.outerHTML).not.toContain('cad-ink-3')
      expect(Math.min(...declaredTextSizes(panel))).toBeGreaterThanOrEqual(10.5)
    }
  })
})
