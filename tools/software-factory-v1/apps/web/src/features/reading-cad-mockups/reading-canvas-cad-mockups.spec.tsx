import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ReadingCanvasCadMockupsPage } from './reading-canvas-cad-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Luminous Halo Vellum', surface: 'luminous-halo' },
  { ordinal: '02', name: 'Refractive Edge Aura', surface: 'chromatic-aura' },
  { ordinal: '03', name: 'Deep Navy Crown & Daylight Paper', surface: 'navy-crown' },
  { ordinal: '04', name: 'Suspended Liquid Glass Blocks', surface: 'liquid-blocks' },
  { ordinal: '05', name: 'Atmospheric Drafting Linen', surface: 'drafting-linen' },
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
  facet: 'atmosphere' | 'focus' | 'scale',
): readonly string[] {
  return Array.from(panel.querySelectorAll(`[data-reading-facet="${facet}"]`)).map((element) =>
    String(element.textContent),
  )
}

describe('ReadingCanvasCadMockupsPage', () => {
  it('renders five numbered reading-canvas options alongside the sync lifecycle strip', () => {
    render(<ReadingCanvasCadMockupsPage />)

    expect(
      screen.getByRole('region', { name: 'Centre reading and editing canvas mockups' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article', { name: /^Option \d\d / })).toHaveLength(
      EXPECTED_OPTIONS.length,
    )
    expect(screen.getByText('Sync UX lifecycle')).toBeInTheDocument()
  })

  it('renders agent questions, draft hierarchy, typography spec in every option', () => {
    render(<ReadingCanvasCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.querySelector(`[data-reading-surface="${option.surface}"]`)).not.toBeNull()
      expect(within(panel).getByRole('textbox', { name: 'Answer Q1' })).toBeInTheDocument()
      expect(within(panel).getByText('1. Who has the problem')).toBeInTheDocument()
      expect(
        panel.querySelector('dl[aria-label="Typography scale specification"]'),
      ).not.toBeNull()
    }
  })

  it('switches view filter between Agent questions only vs Draft file only', async () => {
    render(<ReadingCanvasCadMockupsPage />)

    await userEvent.click(screen.getByRole('button', { name: 'Agent questions' }))

    const firstPanel = optionPanel('01', 'Luminous Halo Vellum')
    expect(within(firstPanel).getByRole('textbox', { name: 'Answer Q1' })).toBeInTheDocument()
    expect(within(firstPanel).queryByText('1. Who has the problem')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Draft file' }))

    expect(within(firstPanel).queryByRole('textbox', { name: 'Answer Q1' })).not.toBeInTheDocument()
    expect(within(firstPanel).getByText('1. Who has the problem')).toBeInTheDocument()
  })

  it('moves sync control from synced to desynced on draft edit then to notified on click', async () => {
    render(<ReadingCanvasCadMockupsPage />)

    const panel = optionPanel('02', 'Refractive Edge Aura')
    expect(within(panel).getByRole('button', { name: 'Agent synced' })).toBeDisabled()

    await userEvent.click(within(panel).getByRole('button', { name: 'Edit draft' }))
    await userEvent.type(within(panel).getByRole('textbox', { name: 'Edit draft section two' }), '!')

    const desyncButton = within(panel).getByRole('button', { name: 'Desynced · Notify agent' })
    expect(desyncButton).toBeEnabled()

    await userEvent.click(desyncButton)

    expect(within(panel).getByRole('button', { name: 'Agent notified' })).toBeDisabled()
  })

  it('marks sync state notified when editing answers across all five options', async () => {
    render(<ReadingCanvasCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)
      const q2Input = within(panel).getByRole('textbox', { name: 'Answer Q2' })
      await userEvent.type(q2Input, 'Weekly')

      const syncButton = within(panel).getByRole('button', { name: 'Desynced · Notify agent' })
      expect(syncButton).toBeEnabled()

      await userEvent.click(syncButton)

      expect(within(panel).getByRole('button', { name: 'Agent notified' })).toBeDisabled()
    }
  })

  it('assigns five distinct atmospheres across options', () => {
    render(<ReadingCanvasCadMockupsPage />)

    const atmospheres = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'atmosphere'),
    )

    expect(new Set(atmospheres).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct focus treatments across options', () => {
    render(<ReadingCanvasCadMockupsPage />)

    const focuses = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'focus'),
    )

    expect(new Set(focuses).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct type scales across options', () => {
    render(<ReadingCanvasCadMockupsPage />)

    const scales = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'scale'),
    )

    expect(new Set(scales).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('keeps declared text sizes above 10.5px avoiding cad-ink-3 across options', () => {
    render(<ReadingCanvasCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.outerHTML).not.toContain('cad-ink-3')
      expect(Math.min(...declaredTextSizes(panel))).toBeGreaterThanOrEqual(10.5)
    }
  })
})
